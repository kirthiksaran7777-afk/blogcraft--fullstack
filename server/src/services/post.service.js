const crypto = require("node:crypto");
const { getDb, withTransaction } = require("../db/connection");
const { AppError } = require("../utils/AppError");
const { createExcerpt } = require("../utils/excerpt");
const { publishablePostSchema } = require("../schemas/post.schema");
const { syncPostTags, getTagsByPostIds } = require("./tag.service");

function toPostDto(row, tags = [], { includeContent = true } = {}) {
  const dto = {
    id: row.id,
    title: row.title,
    excerpt: row.excerpt,
    imageUrl: row.image_url || null,
    status: row.status,
    publishedAt: row.published_at || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    author: {
      id: row.author_id,
      name: row.author_name,
    },
    tags,
  };
  if (includeContent) {
    dto.content = row.content;
  }
  return dto;
}

function hydratePosts(db, rows, options) {
  if (rows.length === 0) return [];
  const tagsMap = getTagsByPostIds(
    db,
    rows.map((r) => r.id)
  );
  return rows.map((row) => toPostDto(row, tagsMap.get(row.id) || [], options));
}

function assertPublishable({ title, content }) {
  const parsed = publishablePostSchema.safeParse({ title, content });
  if (!parsed.success) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Post must have a valid title and non-empty content before publishing",
      parsed.error.issues.map((issue) => ({
        field: issue.path.join(".") || "post",
        message: issue.message,
      }))
    );
  }
}

function assertCanMutate(existing, requesterId, actionLabel) {
  if (!existing) {
    throw new AppError(404, "POST_NOT_FOUND", "Post not found");
  }
  if (existing.user_id !== requesterId) {
    // Return 404 for another user's private draft so its existence is not leaked.
    if (existing.status === "draft") {
      throw new AppError(404, "POST_NOT_FOUND", "Post not found");
    }
    throw new AppError(
      403,
      "FORBIDDEN",
      `You can only ${actionLabel} your own blog posts`
    );
  }
}

function listPublishedPosts({ search, tag, page = 1, limit = 12 }) {
  const db = getDb();
  const conditions = ["p.status = 'published'"];
  const params = [];

  if (search) {
    conditions.push("(LOWER(p.title) LIKE ? OR LOWER(p.content) LIKE ?)");
    const pattern = `%${search.toLowerCase()}%`;
    params.push(pattern, pattern);
  }

  if (tag) {
    conditions.push(
      `EXISTS (
         SELECT 1 FROM post_tags pt
         INNER JOIN tags t ON t.id = pt.tag_id
         WHERE pt.post_id = p.id AND t.name = ?
       )`
    );
    params.push(tag.toLowerCase());
  }

  const whereClause = conditions.join(" AND ");
  const totalRow = db
    .prepare(`SELECT COUNT(*) AS count FROM posts p WHERE ${whereClause}`)
    .get(...params);
  const total = Number(totalRow.count);
  const offset = (page - 1) * limit;

  const rows = db
    .prepare(
      `SELECT
         p.id, p.title, p.excerpt, p.content, p.image_url, p.status,
         p.published_at, p.created_at, p.updated_at,
         u.id AS author_id, u.name AS author_name
       FROM posts p
       INNER JOIN users u ON u.id = p.user_id
       WHERE ${whereClause}
       ORDER BY COALESCE(p.published_at, p.created_at) DESC
       LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset);

  return {
    posts: hydratePosts(db, rows, { includeContent: false }),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

function listMyPosts(userId, { status } = {}) {
  const db = getDb();
  const conditions = ["p.user_id = ?"];
  const params = [userId];

  if (status) {
    conditions.push("p.status = ?");
    params.push(status);
  }

  const rows = db
    .prepare(
      `SELECT
         p.id, p.title, p.excerpt, p.content, p.image_url, p.status,
         p.published_at, p.created_at, p.updated_at,
         u.id AS author_id, u.name AS author_name
       FROM posts p
       INNER JOIN users u ON u.id = p.user_id
       WHERE ${conditions.join(" AND ")}
       ORDER BY p.updated_at DESC`
    )
    .all(...params);

  return hydratePosts(db, rows, { includeContent: false });
}

function getRawPostWithAuthor(db, postId) {
  return db
    .prepare(
      `SELECT
         p.id, p.user_id, p.title, p.excerpt, p.content, p.image_url, p.status,
         p.published_at, p.created_at, p.updated_at,
         u.id AS author_id, u.name AS author_name
       FROM posts p
       INNER JOIN users u ON u.id = p.user_id
       WHERE p.id = ?`
    )
    .get(postId);
}

function getPostById(postId, requester = null) {
  const db = getDb();
  const row = getRawPostWithAuthor(db, postId);
  if (!row) {
    throw new AppError(404, "POST_NOT_FOUND", "Post not found");
  }

  if (row.status === "draft") {
    const isAuthor = requester && requester.id === row.user_id;
    if (!isAuthor) {
      throw new AppError(404, "POST_NOT_FOUND", "Post not found");
    }
  }

  const [post] = hydratePosts(db, [row], { includeContent: true });
  return post;
}

function createPost(userId, payload) {
  return withTransaction((db) => {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const content = payload.content || "";
    const excerpt =
      payload.excerpt && payload.excerpt.trim().length > 0
        ? payload.excerpt.trim()
        : createExcerpt(content);

    // Every new post starts as a private draft; publishing happens exclusively
    // through PATCH /api/posts/:id/publish.
    db.prepare(
      `INSERT INTO posts
         (id, user_id, title, excerpt, content, image_url, status, published_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'draft', NULL, ?, ?)`
    ).run(
      id,
      userId,
      payload.title,
      excerpt,
      content,
      payload.imageUrl ?? null,
      now,
      now
    );

    if (payload.tagIds && payload.tagIds.length > 0) {
      syncPostTags(db, id, payload.tagIds);
    }

    const row = getRawPostWithAuthor(db, id);
    return hydratePosts(db, [row], { includeContent: true })[0];
  });
}

function updatePost(postId, requesterId, payload) {
  return withTransaction((db) => {
    const existing = getRawPostWithAuthor(db, postId);
    assertCanMutate(existing, requesterId, "edit");

    const nextTitle = payload.title ?? existing.title;
    const nextContent = payload.content ?? existing.content;

    // Published posts must remain valid (cannot blank out title or content).
    if (existing.status === "published") {
      assertPublishable({ title: nextTitle, content: nextContent });
    }

    const nextImageUrl =
      payload.imageUrl !== undefined ? payload.imageUrl : existing.image_url;
    const now = new Date().toISOString();
    const nextExcerpt =
      payload.excerpt !== undefined && payload.excerpt.trim().length > 0
        ? payload.excerpt.trim()
        : payload.content !== undefined
          ? createExcerpt(nextContent)
          : existing.excerpt;

    db.prepare(
      `UPDATE posts
       SET title = ?, excerpt = ?, content = ?, image_url = ?, updated_at = ?
       WHERE id = ? AND user_id = ?`
    ).run(
      nextTitle,
      nextExcerpt,
      nextContent,
      nextImageUrl,
      now,
      postId,
      requesterId
    );

    if (payload.tagIds !== undefined) {
      syncPostTags(db, postId, payload.tagIds);
    }

    const updated = getRawPostWithAuthor(db, postId);
    return hydratePosts(db, [updated], { includeContent: true })[0];
  });
}

function publishPost(postId, requesterId) {
  return withTransaction((db) => {
    const existing = getRawPostWithAuthor(db, postId);
    assertCanMutate(existing, requesterId, "publish");

    if (existing.status !== "published") {
      assertPublishable({ title: existing.title, content: existing.content });
      const now = new Date().toISOString();
      db.prepare(
        `UPDATE posts
         SET status = 'published', published_at = ?, updated_at = ?
         WHERE id = ? AND user_id = ?`
      ).run(existing.published_at || now, now, postId, requesterId);
    }

    const updated = getRawPostWithAuthor(db, postId);
    return hydratePosts(db, [updated], { includeContent: true })[0];
  });
}

function deletePost(postId, requesterId) {
  withTransaction((db) => {
    const existing = db
      .prepare("SELECT id, user_id, status FROM posts WHERE id = ?")
      .get(postId);
    assertCanMutate(existing, requesterId, "delete");
    db.prepare("DELETE FROM posts WHERE id = ? AND user_id = ?").run(
      postId,
      requesterId
    );
  });
}

module.exports = {
  listPublishedPosts,
  listMyPosts,
  getPostById,
  createPost,
  updatePost,
  publishPost,
  deletePost,
};
