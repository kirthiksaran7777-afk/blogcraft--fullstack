const fs = require("node:fs");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");

const SERVER_ROOT = path.resolve(__dirname, "../..");

let activeDb = null;

function resolveDbPath(dbPath) {
  if (!dbPath || dbPath === ":memory:") {
    return ":memory:";
  }
  return path.isAbsolute(dbPath) ? dbPath : path.resolve(SERVER_ROOT, dbPath);
}

function initDb(dbPath = process.env.DB_PATH || "./data/blogcraft.db") {
  if (activeDb) {
    return activeDb;
  }

  const resolved = resolveDbPath(dbPath);
  if (resolved !== ":memory:") {
    fs.mkdirSync(path.dirname(resolved), { recursive: true });
  }

  const db = new DatabaseSync(resolved);
  db.exec("PRAGMA foreign_keys = ON;");
  if (resolved !== ":memory:") {
    db.exec("PRAGMA journal_mode = WAL;");
    db.exec("PRAGMA busy_timeout = 5000;");
  }

  activeDb = db;
  return activeDb;
}

function getDb() {
  if (!activeDb) {
    throw new Error("Database not initialized. Call initDb() first.");
  }
  return activeDb;
}

function closeDb() {
  if (activeDb) {
    activeDb.close();
    activeDb = null;
  }
}

function withTransaction(fn) {
  const db = getDb();
  db.exec("BEGIN IMMEDIATE;");
  try {
    const result = fn(db);
    db.exec("COMMIT;");
    return result;
  } catch (error) {
    db.exec("ROLLBACK;");
    throw error;
  }
}

module.exports = {
  initDb,
  getDb,
  closeDb,
  withTransaction,
  resolveDbPath,
};
