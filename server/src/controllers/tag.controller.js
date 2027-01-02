const tagService = require("../services/tag.service");

function list(req, res) {
  const tags = tagService.listTags(req.user || null);
  return res.status(200).json({ tags });
}

function create(req, res) {
  const { tag, created } = tagService.createTag(req.validated.body.name);
  return res.status(created ? 201 : 200).json({ tag });
}

function update(req, res) {
  const tag = tagService.updateTag(
    req.validated.params.id,
    req.validated.body.name
  );
  return res.status(200).json({ tag });
}

function remove(req, res) {
  tagService.deleteTag(req.validated.params.id);
  return res.status(200).json({ ok: true });
}

module.exports = { list, create, update, remove };
