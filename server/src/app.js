const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const { createAuthMiddleware } = require("./middleware/auth");
const {
  notFoundHandler,
  createErrorHandler,
} = require("./middleware/errorHandler");
const { createAuthRouter } = require("./routes/auth.routes");
const { createTagRouter } = require("./routes/tag.routes");
const { createPostRouter } = require("./routes/post.routes");

function createApp(env) {
  const app = express();

  app.use(
    cors({
      origin: env.CLIENT_ORIGIN,
      credentials: true,
    })
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  const { requireAuth, optionalAuth } = createAuthMiddleware(env);

  app.use("/api/auth", createAuthRouter({ env, requireAuth }));
  app.use("/api/tags", createTagRouter({ requireAuth, optionalAuth }));
  app.use("/api/posts", createPostRouter({ requireAuth, optionalAuth }));

  app.use(notFoundHandler);
  app.use(createErrorHandler({ isProduction: env.NODE_ENV === "production" }));

  return app;
}

module.exports = { createApp };
