const crypto = require("node:crypto");
const path = require("node:path");
const bcrypt = require("bcryptjs");
const { initDb, closeDb, withTransaction } = require("./connection");
const { runMigrations } = require("./migrate");
const { createExcerpt } = require("../utils/excerpt");

function seedDatabase(db) {
  const now = new Date().toISOString();

  withTransaction(() => {
    const upsertUser = (name, email, plainPassword, role) => {
      const existing = db
        .prepare("SELECT id FROM users WHERE email = ?")
        .get(email.toLowerCase());
      if (existing) return existing.id;

      const id = crypto.randomUUID();
      const hash = bcrypt.hashSync(plainPassword, 10);
      db.prepare(
        `INSERT INTO users (id, name, email, password_hash, role, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(id, name, email.toLowerCase(), hash, role, now, now);
      return id;
    };

    const authorId = upsertUser(
      "Alex Rivera",
      "author@blogcraft.dev",
      "AuthorPass123!",
      "user"
    );
    const adminId = upsertUser(
      "Sam Chen",
      "admin@blogcraft.dev",
      "AdminPass123!",
      "admin"
    );

    const upsertTag = (rawName) => {
      const name = rawName.trim().toLowerCase();
      const existing = db
        .prepare("SELECT id FROM tags WHERE name = ?")
        .get(name);
      if (existing) return existing.id;

      const id = crypto.randomUUID();
      db.prepare(
        "INSERT INTO tags (id, name, created_at) VALUES (?, ?, ?)"
      ).run(id, name, now);
      return id;
    };

    const tagIds = {
      technology: upsertTag("technology"),
      learning: upsertTag("learning"),
      ai: upsertTag("ai"),
      javascript: upsertTag("javascript"),
      "web-dev": upsertTag("web-dev"),
    };

    const seedPosts = [
      {
        userId: authorId,
        title: "Technology Trends",
        status: "published",
        publishedAt: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(),
        tags: ["technology", "web-dev"],
        content: `## Latest Technology Updates

Modern web engineering continues to shift toward **simpler architectures**, faster runtimes, and better developer ergonomics.

### Key Highlights
- **Built-in platform APIs** reduce external dependency sprawl.
- **Type-safe validation** at API boundaries prevents subtle bugs early.
- **Edge-ready deployments** bring content closer to readers worldwide.

> Great software is built through small, deliberate iterations rather than sprawling rewrites.

Stay curious and keep experimenting with the fundamentals that outlast every framework cycle.`,
      },
      {
        userId: adminId,
        title: "Importance of Learning",
        status: "published",
        publishedAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
        tags: ["learning", "javascript"],
        content: `## Keep Learning Every Day

Consistent, small daily practice compounds faster than occasional marathon study sessions.

### Three Habits That Stick
1. **Build real projects** — turn concepts into working code right away.
2. **Write down what you learn** — explaining an idea exposes every hidden gap.
3. **Read production code** — learn naming, error handling, and trade-offs from real repositories.

\`\`\`js
const progress = (days) => Array.from({ length: days }).reduce((acc) => acc * 1.01, 1);
console.log(progress(365).toFixed(2));
\`\`\`

Learning is not a sprint — it is how you stay adaptable over a career.`,
      },
      {
        userId: authorId,
        title: "Future of AI",
        status: "published",
        publishedAt: new Date(Date.now() - 1000 * 60 * 60 * 6).toISOString(),
        tags: ["ai", "technology"],
        content: `## Exploring Artificial Intelligence

Practical AI applications are moving beyond chat interfaces into everyday creative and engineering workflows.

### Where AI Adds Real Value
- Summarizing complex technical documentation quickly.
- Assisting with **code reviews**, test generation, and refactoring.
- Helping writers draft outlines while keeping *human judgment* at the center.

The most resilient builders pair strong core engineering skills with clear evaluation habits.`,
      },
      {
        userId: authorId,
        title: "Draft: My Next BlogCraft Feature Notes",
        status: "draft",
        publishedAt: null,
        tags: ["web-dev"],
        content: `## Work in Progress

This draft is private to its author and should **never** appear on the public Home feed.

- Polish responsive spacing
- Add post image uploads in v2
- Explore tag analytics`,
      },
    ];

    for (const post of seedPosts) {
      const existing = db
        .prepare("SELECT id FROM posts WHERE title = ? AND user_id = ?")
        .get(post.title, post.userId);
      if (existing) continue;

      const id = crypto.randomUUID();
      const excerpt = createExcerpt(post.content);
      db.prepare(
        `INSERT INTO posts
          (id, user_id, title, excerpt, content, image_url, status, published_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        post.userId,
        post.title,
        excerpt,
        post.content,
        null,
        post.status,
        post.publishedAt,
        now,
        now
      );

      const linkTag = db.prepare(
        "INSERT OR IGNORE INTO post_tags (post_id, tag_id) VALUES (?, ?)"
      );
      for (const tagKey of post.tags) {
        if (tagIds[tagKey]) {
          linkTag.run(id, tagIds[tagKey]);
        }
      }
    }
  });
}

if (require.main === module) {
  require("dotenv").config({
    path: path.resolve(__dirname, "../../.env"),
  });
  const db = initDb();
  runMigrations(db);
  seedDatabase(db);
  console.log("Database seeded successfully.");
  console.log("Demo author: author@blogcraft.dev / AuthorPass123!");
  console.log("Demo admin:  admin@blogcraft.dev / AdminPass123!");
  closeDb();
}

module.exports = { seedDatabase };
