const crypto = require("node:crypto");
const { getDb } = require("../db/connection");
const { AppError } = require("../utils/AppError");

function toTag(row) {
  return {
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
    ...(row.post_count !== undefined ? { postCount: Number(row.post_count) } : {}),
  };
}

function listTags(requester = null) {
  const db = getDb();

  if (!requester) {
    // Public viewers only see tags attached to at least one published post,
    // preventing private draft-only tag names from leaking.
    const rows = db
      .prepare(
        `SELECT
           t.id,
           t.name,
           t.created_at,
           COUNT(CASE WHEN p.status = 'published' THEN p.id END) AS post_count
         FROM tags t
         LEFT JOIN post_tags pt ON pt.tag_id = t.id
         LEFT JOIN posts p ON p.id = pt.post_id
         GROUP BY t.id
         HAVING post_count > 0
         ORDER BY t.name ASC`
      )
      .all();
    return rows.map(toTag);
  }

  // Authenticated authors see published tags, tags on their own drafts, and
  // currently unattached tags — but never another author's private draft-only tags.
  const rows = db
    .prepare(
      `SELECT
         t.id,
         t.name,
         t.created_at,
         COUNT(CASE WHEN p.status = 'published' THEN p.id END) AS post_count
       FROM tags t
       LEFT JOIN post_tags pt ON pt.tag_id = t.id
       LEFT JOIN posts p ON p.id = pt.post_id
       GROUP BY t.id
       HAVING
         post_count > 0
         OR COUNT(pt.post_id) = 0
         OR SUM(CASE WHEN p.user_id = ? THEN 1 ELSE 0 END) > 0
       ORDER BY t.name ASC`
    )
    .all(requester.id);

  return rows.map(toTag);
}

function createTag(name) {
  const db = getDb();
  const normalized = name.trim().toLowerCase();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  // Atomic insert avoids SELECT-then-INSERT race conditions.
  const result = db
    .prepare(
      `INSERT INTO tags (id, name, created_at)
       VALUES (?, ?, ?)
       ON CONFLICT(name) DO NOTHING`
    )
    .run(id, normalized, now);

  const row = db
    .prepare(
      `SELECT
         t.id,
         t.name,
         t.created_at,
         COUNT(CASE WHEN p.status = 'published' THEN p.id END) AS post_count
       FROM tags t
       LEFT JOIN post_tags pt ON pt.tag_id = t.id
       LEFT JOIN posts p ON p.id = pt.post_id
       WHERE t.name = ?
       GROUP BY t.id`
    )
    .get(normalized);

  return {
    tag: toTag(row),
    created: Number(result.changes) > 0,
  };
}

function updateTag(id, name) {
  const db = getDb();
  const normalized = name.trim().toLowerCase();

  const existing = db
    .prepare("SELECT id, name, created_at FROM tags WHERE id = ?")
    .get(id);
  if (!existing) {
    throw new AppError(404, "TAG_NOT_FOUND", "Tag not found");
  }

  const duplicate = db
    .prepare("SELECT id FROM tags WHERE name = ? AND id != ?")
    .get(normalized, id);
  if (duplicate) {
    throw new AppError(409, "TAG_EXISTS", `Tag "${normalized}" already exists`);
  }

  db.prepare("UPDATE tags SET name = ? WHERE id = ?").run(normalized, id);

  return { id: existing.id, name: normalized, createdAt: existing.created_at };
}

function deleteTag(id) {
  const db = getDb();
  const existing = db.prepare("SELECT id FROM tags WHERE id = ?").get(id);
  if (!existing) {
    throw new AppError(404, "TAG_NOT_FOUND", "Tag not found");
  }

  try {
    // post_tags.tag_id enforces ON DELETE RESTRICT at the database level.
    db.prepare("DELETE FROM tags WHERE id = ?").run(id);
  } catch (error) {
    if (
      error &&
      typeof error.message === "string" &&
      error.message.includes("FOREIGN KEY constraint failed")
    ) {
      throw new AppError(
        409,
        "TAG_IN_USE",
        "Cannot delete a tag that is currently attached to one or more posts"
      );
    }
    throw error;
  }
}

function validateTagIdsExist(db, tagIds) {
  if (!tagIds || tagIds.length === 0) return;
  const placeholders = tagIds.map(() => "?").join(", ");
  const rows = db
    .prepare(`SELECT id FROM tags WHERE id IN (${placeholders})`)
    .all(...tagIds);
  if (rows.length !== tagIds.length) {
    throw new AppError(
      400,
      "INVALID_TAG_ID",
      "One or more selected tags do not exist"
    );
  }
}

function syncPostTags(db, postId, tagIds) {
  validateTagIdsExist(db, tagIds);
  db.prepare("DELETE FROM post_tags WHERE post_id = ?").run(postId);
  if (tagIds && tagIds.length > 0) {
    const insert = db.prepare(
      "INSERT OR IGNORE INTO post_tags (post_id, tag_id) VALUES (?, ?)"
    );
    for (const tagId of tagIds) {
      insert.run(postId, tagId);
    }
  }
}

function getTagsByPostIds(db, postIds) {
  const map = new Map();
  if (!postIds || postIds.length === 0) return map;

  const placeholders = postIds.map(() => "?").join(", ");
  const rows = db
    .prepare(
      `SELECT pt.post_id, t.id, t.name
       FROM post_tags pt
       INNER JOIN tags t ON t.id = pt.tag_id
       WHERE pt.post_id IN (${placeholders})
       ORDER BY t.name ASC`
    )
    .all(...postIds);

  for (const row of rows) {
    if (!map.has(row.post_id)) {
      map.set(row.post_id, []);
    }
    map.get(row.post_id).push({ id: row.id, name: row.name });
  }
  return map;
}

module.exports = {
  listTags,
  createTag,
  updateTag,
  deleteTag,
  syncPostTags,
  getTagsByPostIds,
};
