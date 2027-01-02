const express = require("express");
const { validate } = require("../middleware/validate");
const {
  postIdParamSchema,
  createPostSchema,
  updatePostSchema,
  listPostsQuerySchema,
  listMyPostsQuerySchema,
} = require("../schemas/post.schema");
const controller = require("../controllers/post.controller");

function createPostRouter({ requireAuth, optionalAuth }) {
  const router = express.Router();

  router.get(
    "/",
    validate({ query: listPostsQuerySchema }),
    controller.listPublished
  );
  // Register /me before /:id so "me" is never matched as a post ID
  router.get(
    "/me",
    requireAuth,
    validate({ query: listMyPostsQuerySchema }),
    controller.listMine
  );
  router.get(
    "/:id",
    optionalAuth,
    validate({ params: postIdParamSchema }),
    controller.getById
  );
  router.post(
    "/",
    requireAuth,
    validate({ body: createPostSchema }),
    controller.create
  );
  router.patch(
    "/:id",
    requireAuth,
    validate({ params: postIdParamSchema, body: updatePostSchema }),
    controller.update
  );
  router.patch(
    "/:id/publish",
    requireAuth,
    validate({ params: postIdParamSchema }),
    controller.publish
  );
  router.delete(
    "/:id",
    requireAuth,
    validate({ params: postIdParamSchema }),
    controller.remove
  );

  return router;
}

module.exports = { createPostRouter };
