const test = require("node:test");
const assert = require("node:assert/strict");
const { createExcerpt, stripMarkdown } = require("../src/utils/excerpt");
const { registerSchema } = require("../src/schemas/auth.schema");
const {
  createPostSchema,
  updatePostSchema,
  publishablePostSchema,
  listPostsQuerySchema,
} = require("../src/schemas/post.schema");
const { createTagSchema } = require("../src/schemas/tag.schema");

test("stripMarkdown and createExcerpt remove formatting and truncate cleanly", () => {
  const md =
    "## Heading\n\nThis is **bold** and *italic* with a [link](https://example.com).";
  const plain = stripMarkdown(md);
  assert.equal(plain, "Heading This is bold and italic with a link.");

  const longText = "word ".repeat(60);
  const excerpt = createExcerpt(longText, 120);
  assert.ok(excerpt.endsWith("..."));
  assert.ok(excerpt.length <= 123);
});

test("registerSchema rejects mismatched passwords, unknown fields, and normalizes email", () => {
  const bad = registerSchema.safeParse({
    name: "Jane",
    email: "Jane@Example.COM",
    password: "Password123!",
    confirmPassword: "DifferentPassword!",
  });
  assert.equal(bad.success, false);

  const extra = registerSchema.safeParse({
    name: "Jane Doe",
    email: "jane@example.com",
    password: "Password123!",
    confirmPassword: "Password123!",
    role: "admin",
  });
  assert.equal(extra.success, false);

  const ok = registerSchema.safeParse({
    name: "  Jane Doe  ",
    email: "Jane@Example.COM",
    password: "Password123!",
    confirmPassword: "Password123!",
  });
  assert.equal(ok.success, true);
  assert.equal(ok.data.email, "jane@example.com");
  assert.equal(ok.data.name, "Jane Doe");
});

test("createPostSchema allows incomplete drafts, blocks unsafe URLs and forbidden fields", () => {
  const incompleteDraft = createPostSchema.safeParse({
    title: "Hi",
    content: "",
  });
  assert.equal(incompleteDraft.success, true);
  assert.equal(incompleteDraft.data.content, "");
  assert.deepEqual(incompleteDraft.data.tagIds, []);

  // Must fail publishablePostSchema
  assert.equal(
    publishablePostSchema.safeParse({ title: "Hi", content: "" }).success,
    false
  );

  // Reject unsafe image URL
  assert.equal(
    createPostSchema.safeParse({
      title: "Unsafe image",
      content: "Hello world",
      imageUrl: "javascript:alert(1)",
    }).success,
    false
  );

  // Reject status / user_id / published_at via .strict()
  assert.equal(
    createPostSchema.safeParse({
      title: "Bypass",
      content: "Hello",
      status: "published",
    }).success,
    false
  );
  assert.equal(
    updatePostSchema.safeParse({
      title: "Bypass",
      user_id: "spoofed",
    }).success,
    false
  );
  assert.equal(
    updatePostSchema.safeParse({
      title: "Bypass",
      published_at: "1999-01-01",
    }).success,
    false
  );
  assert.equal(
    updatePostSchema.safeParse({
      status: "published",
    }).success,
    false
  );
});

test("createTagSchema normalizes spaces and casing and rejects extra fields", () => {
  const ok = createTagSchema.safeParse({ name: "  Web   Dev  " });
  assert.equal(ok.success, true);
  assert.equal(ok.data.name, "web-dev");

  assert.equal(createTagSchema.safeParse({ name: "bad@tag!" }).success, false);
  assert.equal(
    createTagSchema.safeParse({ name: "react", extra: true }).success,
    false
  );
});

test("listPostsQuerySchema coerces page and limit defaults", () => {
  const ok = listPostsQuerySchema.safeParse({ page: "2", limit: "5" });
  assert.equal(ok.success, true);
  assert.equal(ok.data.page, 2);
  assert.equal(ok.data.limit, 5);
});
