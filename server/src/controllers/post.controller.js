const postService = require("../services/post.service");

function listPublished(req, res) {
  const result = postService.listPublishedPosts(req.validated.query);
  return res.status(200).json(result);
}

function listMine(req, res) {
  const posts = postService.listMyPosts(req.user.id, req.validated.query);
  return res.status(200).json({ posts });
}

function getById(req, res) {
  const post = postService.getPostById(req.validated.params.id, req.user);
  return res.status(200).json({ post });
}

function create(req, res) {
  const post = postService.createPost(req.user.id, req.validated.body);
  return res.status(201).json({ post });
}

function update(req, res) {
  const post = postService.updatePost(
    req.validated.params.id,
    req.user.id,
    req.validated.body
  );
  return res.status(200).json({ post });
}

function publish(req, res) {
  const post = postService.publishPost(req.validated.params.id, req.user.id);
  return res.status(200).json({ post });
}

function remove(req, res) {
  postService.deletePost(req.validated.params.id, req.user.id);
  return res.status(204).send();
}

module.exports = {
  listPublished,
  listMine,
  getById,
  create,
  update,
  publish,
  remove,
};
