const express = require("express");
const { validate } = require("../middleware/validate");
const { requireRole } = require("../middleware/auth");
const {
  tagIdParamSchema,
  createTagSchema,
  updateTagSchema,
} = require("../schemas/tag.schema");
const controller = require("../controllers/tag.controller");

function createTagRouter({ requireAuth, optionalAuth }) {
  const router = express.Router();

  router.get("/", optionalAuth, controller.list);
  router.post(
    "/",
    requireAuth,
    validate({ body: createTagSchema }),
    controller.create
  );
  router.put(
    "/:id",
    requireAuth,
    requireRole("admin"),
    validate({ params: tagIdParamSchema, body: updateTagSchema }),
    controller.update
  );
  router.delete(
    "/:id",
    requireAuth,
    requireRole("admin"),
    validate({ params: tagIdParamSchema }),
    controller.remove
  );

  return router;
}

module.exports = { createTagRouter };
