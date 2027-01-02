const { initDb, closeDb } = require("./connection");

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS posts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  excerpt TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL,
  image_url TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  published_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS tags (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS post_tags (
  post_id TEXT NOT NULL,
  tag_id TEXT NOT NULL,
  PRIMARY KEY (post_id, tag_id),
  FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
  FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_posts_status_published_at
  ON posts(status, published_at DESC);

CREATE INDEX IF NOT EXISTS idx_posts_user_id_updated_at
  ON posts(user_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_post_tags_tag_id
  ON post_tags(tag_id);
`;

function upgradePostTagsForeignKey(db) {
  const fks = db.prepare("PRAGMA foreign_key_list(post_tags)").all();
  const tagFk = fks.find((fk) => fk.from === "tag_id");
  if (!tagFk || tagFk.on_delete.toUpperCase() === "RESTRICT") {
    return;
  }

  db.exec("PRAGMA foreign_keys = OFF;");
  try {
    db.exec(`
      BEGIN IMMEDIATE;
      CREATE TABLE post_tags_new (
        post_id TEXT NOT NULL,
        tag_id TEXT NOT NULL,
        PRIMARY KEY (post_id, tag_id),
        FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
        FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE RESTRICT
      );
      INSERT OR IGNORE INTO post_tags_new (post_id, tag_id)
        SELECT post_id, tag_id FROM post_tags;
      DROP TABLE post_tags;
      ALTER TABLE post_tags_new RENAME TO post_tags;
      CREATE INDEX IF NOT EXISTS idx_post_tags_tag_id
        ON post_tags(tag_id);
      COMMIT;
    `);
  } catch (error) {
    db.exec("ROLLBACK;");
    throw error;
  } finally {
    db.exec("PRAGMA foreign_keys = ON;");
  }
}

function runMigrations(db) {
  db.exec(SCHEMA_SQL);
  upgradePostTagsForeignKey(db);
}

if (require.main === module) {
  require("dotenv").config({
    path: require("node:path").resolve(__dirname, "../../.env"),
  });
  const db = initDb();
  runMigrations(db);
  console.log("Database migrations completed successfully.");
  closeDb();
}

module.exports = { runMigrations };
