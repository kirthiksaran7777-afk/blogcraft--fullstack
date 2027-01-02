const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const bcrypt = require("bcryptjs");
const crypto = require("node:crypto");
const { initDb, closeDb } = require("../src/db/connection");
const { runMigrations } = require("../src/db/migrate");
const { createApp } = require("../src/app");

const TEST_ENV = {
  PORT: 0,
  NODE_ENV: "test",
  DB_PATH: ":memory:",
  JWT_SECRET: "test-secret-that-is-plenty-long-for-jwt-signing",
  JWT_EXPIRES_IN: "1h",
  CLIENT_ORIGIN: "http://localhost:5173",
  COOKIE_NAME: "blogcraft_token",
};

function setupTestApp() {
  closeDb();
  const db = initDb(":memory:");
  runMigrations(db);
  const app = createApp(TEST_ENV);
  return { db, app };
}

test("full BlogCraft API integration flow with hardened security rules", async (t) => {
  const { db, app } = setupTestApp();
  t.after(() => closeDb());

  const authorAgent = request.agent(app);
  const otherAgent = request.agent(app);
  const adminAgent = request.agent(app);

  // Health check
  const health = await request(app).get("/api/health");
  assert.equal(health.status, 200);
  assert.deepEqual(health.body, { ok: true });

  // Unauthenticated guards
  assert.equal((await request(app).get("/api/auth/me")).status, 401);
  assert.equal(
    (await request(app).post("/api/posts").send({ title: "No", content: "No" }))
      .status,
    401
  );

  // Register validation failure
  const badReg = await authorAgent.post("/api/auth/register").send({
    name: "Alice",
    email: "alice@test.dev",
    password: "Password123!",
    confirmPassword: "Wrong!",
  });
  assert.equal(badReg.status, 400);
  assert.equal(badReg.body.error.code, "VALIDATION_ERROR");

  // Register Alice (HttpOnly + SameSite=Lax cookie)
  const regAlice = await authorAgent.post("/api/auth/register").send({
    name: "Alice",
    email: "alice@test.dev",
    password: "Password123!",
    confirmPassword: "Password123!",
  });
  assert.equal(regAlice.status, 201);
  assert.equal(regAlice.body.user.email, "alice@test.dev");
  assert.equal(regAlice.body.user.password_hash, undefined);
  const setCookie = regAlice.headers["set-cookie"]?.[0] || "";
  assert.match(setCookie, /blogcraft_token=/);
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=Lax/i);

  // Duplicate email rejected
  assert.equal(
    (
      await request(app).post("/api/auth/register").send({
        name: "Alice 2",
        email: "ALICE@test.dev",
        password: "Password123!",
        confirmPassword: "Password123!",
      })
    ).status,
    409
  );

  // /me and login checks
  assert.equal((await authorAgent.get("/api/auth/me")).status, 200);
  assert.equal(
    (
      await otherAgent.post("/api/auth/login").send({
        email: "alice@test.dev",
        password: "WrongPassword!",
      })
    ).status,
    401
  );

  // Register Bob
  assert.equal(
    (
      await otherAgent.post("/api/auth/register").send({
        name: "Bob",
        email: "bob@test.dev",
        password: "Password123!",
        confirmPassword: "Password123!",
      })
    ).status,
    201
  );

  // Seed admin user and login
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO users (id, name, email, password_hash, role, created_at, updated_at)
     VALUES (?, 'Admin', 'admin@test.dev', ?, 'admin', ?, ?)`
  ).run(crypto.randomUUID(), bcrypt.hashSync("AdminPass123!", 10), now, now);
  assert.equal(
    (
      await adminAgent.post("/api/auth/login").send({
        email: "admin@test.dev",
        password: "AdminPass123!",
      })
    ).status,
    200
  );

  // Idempotent tag creation: 201 on create, 200 returning existing on duplicate
  const createTag = await authorAgent.post("/api/tags").send({ name: "React JS" });
  assert.equal(createTag.status, 201);
  assert.equal(createTag.body.tag.name, "react-js");
  const tagId = createTag.body.tag.id;

  const dupTag = await authorAgent.post("/api/tags").send({ name: "  react js  " });
  assert.equal(dupTag.status, 200);
  assert.equal(dupTag.body.tag.id, tagId);

  // Another tag for rename-conflict test
  const secondTag = await authorAgent.post("/api/tags").send({ name: "nodejs" });
  assert.equal(secondTag.status, 201);

  // Admin rename collision returns 409 (never silently merges)
  assert.equal(
    (
      await adminAgent
        .put(`/api/tags/${secondTag.body.tag.id}`)
        .send({ name: "react-js" })
    ).status,
    409
  );

  // Non-admin cannot rename or delete global tags
  assert.equal(
    (await authorAgent.put(`/api/tags/${tagId}`).send({ name: "renamed" })).status,
    403
  );
  assert.equal((await authorAgent.delete(`/api/tags/${tagId}`)).status, 403);

  // Reject direct status="published" bypass on POST /api/posts
  assert.equal(
    (
      await authorAgent.post("/api/posts").send({
        title: "Bypass Attempt",
        content: "Trying to skip publish endpoint",
        status: "published",
      })
    ).status,
    400
  );

  // Alice can save an incomplete draft, but cannot publish it yet
  const incompleteDraft = await authorAgent.post("/api/posts").send({
    title: "Hi",
    content: "",
    tagIds: [tagId],
  });
  assert.equal(incompleteDraft.status, 201);
  assert.equal(incompleteDraft.body.post.status, "draft");
  assert.equal(incompleteDraft.body.post.publishedAt, null);
  assert.equal(incompleteDraft.body.post.author.email, undefined);
  const draftId = incompleteDraft.body.post.id;

  assert.equal(
    (await authorAgent.patch(`/api/posts/${draftId}/publish`)).status,
    400
  );

  // Draft-only tag must NOT leak to anonymous visitors or Bob
  const publicTagsWhileDraft = await request(app).get("/api/tags");
  assert.equal(publicTagsWhileDraft.status, 200);
  assert.equal(
    publicTagsWhileDraft.body.tags.some((t) => t.id === tagId),
    false
  );
  const bobTagsWhileDraft = await otherAgent.get("/api/tags");
  assert.equal(
    bobTagsWhileDraft.body.tags.some((t) => t.id === tagId),
    false
  );
  const aliceTagsWhileDraft = await authorAgent.get("/api/tags");
  assert.equal(
    aliceTagsWhileDraft.body.tags.some((t) => t.id === tagId),
    true
  );

  // Draft does NOT appear on public list
  assert.equal((await request(app).get("/api/posts")).body.posts.length, 0);

  // Draft returns 404 (not 403!) to guests and Bob on read AND mutations
  assert.equal((await request(app).get(`/api/posts/${draftId}`)).status, 404);
  assert.equal((await otherAgent.get(`/api/posts/${draftId}`)).status, 404);
  assert.equal(
    (await otherAgent.patch(`/api/posts/${draftId}`).send({ title: "Hacked" }))
      .status,
    404
  );
  assert.equal(
    (await otherAgent.patch(`/api/posts/${draftId}/publish`)).status,
    404
  );
  assert.equal((await otherAgent.delete(`/api/posts/${draftId}`)).status, 404);

  // Draft IS visible to Alice and in /api/posts/me
  assert.equal((await authorAgent.get(`/api/posts/${draftId}`)).status, 200);
  assert.equal((await authorAgent.get("/api/posts/me")).body.posts.length, 1);

  // Deleting an in-use tag is blocked with 409 TAG_IN_USE (ON DELETE RESTRICT)
  const delTagInUse = await adminAgent.delete(`/api/tags/${tagId}`);
  assert.equal(delTagInUse.status, 409);
  assert.equal(delTagInUse.body.error.code, "TAG_IN_USE");

  // Unknown fields rejected on PATCH /api/posts/:id
  assert.equal(
    (
      await authorAgent
        .patch(`/api/posts/${draftId}`)
        .send({ title: "Valid", user_id: "spoofed" })
    ).status,
    400
  );
  assert.equal(
    (
      await authorAgent
        .patch(`/api/posts/${draftId}`)
        .send({ status: "published" })
    ).status,
    400
  );

  // Alice fills out draft and publishes via dedicated endpoint
  const editDraft = await authorAgent.patch(`/api/posts/${draftId}`).send({
    title: "Alice Published Guide",
    content: "## Ready!\nLearn **React** step by step.",
  });
  assert.equal(editDraft.status, 200);

  const pub = await authorAgent.patch(`/api/posts/${draftId}/publish`);
  assert.equal(pub.status, 200);
  assert.equal(pub.body.post.status, "published");
  assert.ok(pub.body.post.publishedAt);

  // Re-publishing is idempotent and preserves publishedAt + updatedAt
  const repub = await authorAgent.patch(`/api/posts/${draftId}/publish`);
  assert.equal(repub.status, 200);
  assert.equal(repub.body.post.publishedAt, pub.body.post.publishedAt);
  assert.equal(repub.body.post.updatedAt, pub.body.post.updatedAt);

  // Cannot blank out content of an already-published post
  assert.equal(
    (
      await authorAgent
        .patch(`/api/posts/${draftId}`)
        .send({ content: "" })
    ).status,
    400
  );

  // Bob gets 403 (not 404) when attempting to edit/publish/delete Alice's PUBLISHED post
  assert.equal(
    (await otherAgent.patch(`/api/posts/${draftId}`).send({ title: "Hacked" }))
      .status,
    403
  );
  assert.equal(
    (await otherAgent.patch(`/api/posts/${draftId}/publish`)).status,
    403
  );
  assert.equal((await otherAgent.delete(`/api/posts/${draftId}`)).status, 403);

  // Tag is now visible publicly since it belongs to a published post
  const publicTagsAfterPub = await request(app).get("/api/tags");
  assert.equal(
    publicTagsAfterPub.body.tags.some((t) => t.id === tagId && t.postCount === 1),
    true
  );

  // Published post appears in public search & tag filter
  const pubSearch = await request(app).get("/api/posts?search=React&tag=react-js");
  assert.equal(pubSearch.status, 200);
  assert.equal(pubSearch.body.posts.length, 1);

  // Delete returns 204 No Content; repeated delete returns 404
  const delPost = await authorAgent.delete(`/api/posts/${draftId}`);
  assert.equal(delPost.status, 204);
  assert.equal((await authorAgent.delete(`/api/posts/${draftId}`)).status, 404);
  assert.equal((await request(app).get(`/api/posts/${draftId}`)).status, 404);

  // Now that no posts use tagId, admin can delete it cleanly
  assert.equal((await adminAgent.delete(`/api/tags/${tagId}`)).status, 200);

  // Invalid UUID returns 400
  assert.equal((await request(app).get("/api/posts/not-a-uuid")).status, 400);

  // Logout clears cookie
  assert.equal((await authorAgent.post("/api/auth/logout")).status, 200);
  assert.equal((await authorAgent.get("/api/auth/me")).status, 401);
});

test("migration upgrades legacy post_tags CASCADE FK to RESTRICT without data loss", (t) => {
  closeDb();
  const db = initDb(":memory:");
  t.after(() => closeDb());

  const now = new Date().toISOString();
  db.exec(`
    CREATE TABLE users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE posts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      excerpt TEXT NOT NULL DEFAULT '',
      content TEXT NOT NULL,
      image_url TEXT,
      status TEXT NOT NULL DEFAULT 'draft',
      published_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE TABLE tags (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE COLLATE NOCASE,
      created_at TEXT NOT NULL
    );
    CREATE TABLE post_tags (
      post_id TEXT NOT NULL,
      tag_id TEXT NOT NULL,
      PRIMARY KEY (post_id, tag_id),
      FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
      FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE
    );
  `);

  db.prepare(
    "INSERT INTO users VALUES ('u1','A','a@t.dev','hash','user',?,?)"
  ).run(now, now);
  db.prepare(
    "INSERT INTO posts VALUES ('p1','u1','T','','C',NULL,'published',?,?,?)"
  ).run(now, now, now);
  db.prepare("INSERT INTO tags VALUES ('t1','tech',?)").run(now);
  db.prepare("INSERT INTO post_tags VALUES ('p1','t1')").run();

  runMigrations(db);

  const fks = db.prepare("PRAGMA foreign_key_list(post_tags)").all();
  const tagFk = fks.find((fk) => fk.from === "tag_id");
  assert.equal(tagFk.on_delete.toUpperCase(), "RESTRICT");
  assert.equal(
    db.prepare("SELECT COUNT(*) AS c FROM post_tags").get().c,
    1
  );
  assert.throws(() => db.prepare("DELETE FROM tags WHERE id = 't1'").run());
});
