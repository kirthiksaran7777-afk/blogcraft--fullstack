const { loadEnv } = require("./config/env");
const { initDb, closeDb } = require("./db/connection");
const { runMigrations } = require("./db/migrate");
const { createApp } = require("./app");

const env = loadEnv();
const db = initDb(env.DB_PATH);
runMigrations(db);

const app = createApp(env);

const server = app.listen(env.PORT, () => {
  console.log(`BlogCraft API server running on http://localhost:${env.PORT}`);
});

function shutdown() {
  server.close(() => {
    closeDb();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
