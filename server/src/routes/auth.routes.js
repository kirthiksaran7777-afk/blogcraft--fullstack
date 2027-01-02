const express = require("express");
const { validate } = require("../middleware/validate");
const { registerSchema, loginSchema } = require("../schemas/auth.schema");
const { createAuthController } = require("../controllers/auth.controller");

function createAuthRouter({ env, requireAuth }) {
  const router = express.Router();
  const controller = createAuthController(env);

  router.post(
    "/register",
    validate({ body: registerSchema }),
    controller.register
  );
  router.post("/login", validate({ body: loginSchema }), controller.login);
  router.post("/logout", controller.logout);
  router.get("/me", requireAuth, controller.me);

  return router;
}

module.exports = { createAuthRouter };
