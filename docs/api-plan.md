# BlogCraft - API Planning

## 1. Introduction

The REST API allows the React frontend to communicate with the Node.js and Express 5 backend using JSON over HTTP. Authentication uses a JWT stored in an `HttpOnly`, `SameSite=Lax` cookie (`Secure` in production). All request bodies, route parameters, and query strings are validated with **Zod** (using `.strict()` on write payloads to reject unexpected fields).

---

## 2. Authentication APIs

| Method | Endpoint | Auth | Purpose | Status Codes |
|---|---|---|---|---|
| POST | `/api/auth/register` | Public | Register a new user (`name`, `email`, `password`, `confirmPassword`); sets auth cookie | `201`, `400`, `409` |
| POST | `/api/auth/login` | Public | Log in with `email` and `password`; generic error message; sets auth cookie | `200`, `400`, `401` |
| POST | `/api/auth/logout` | Public | Clear authentication cookie | `200` |
| GET | `/api/auth/me` | Required | Restore current authenticated user session | `200`, `401` |

*Health check:* `GET /api/health` → `200 { ok: true }`

---

## 3. Blog Post APIs

> Route order note: `/api/posts/me` is registered **before** `/api/posts/:id`.

| Method | Endpoint | Auth | Purpose | Status Codes |
|---|---|---|---|---|
| GET | `/api/posts` | Public | List **published** posts (`?search=`, `?tag=`, `?page=`, `?limit=`) | `200`, `400` |
| GET | `/api/posts/me` | Required | List logged-in user's own posts (`?status=draft\|published`); ignores any spoofed user ID params | `200`, `400`, `401` |
| GET | `/api/posts/:id` | Optional | View a published post (everyone) or a private draft (**author only**; `404` otherwise) | `200`, `400`, `404` |
| POST | `/api/posts` | Required | Create a new **draft** post (`title`, optional `content`, `excerpt`, `imageUrl`, `tagIds`). Rejects `status` | `201`, `400`, `401` |
| PATCH | `/api/posts/:id` | Author only | Partially update post fields (`title`, `content`, `excerpt`, `imageUrl`, `tagIds`). Rejects `status`, `user_id`, `published_at`. Published posts must remain valid | `200`, `400`, `401`, `403`*, `404`* |
| PATCH | `/api/posts/:id/publish` | Author only | **Only** endpoint that transitions `draft → published`. Enforces publish validation (`title` ≥ 3, non-empty `content`). Idempotent (`200`, preserves `publishedAt` & `updatedAt`) | `200`, `400`, `401`, `403`*, `404`* |
| DELETE | `/api/posts/:id` | Author only | Hard-delete a post (cascades `post_tags`, preserves `tags`) | `204`, `400`, `401`, `403`*, `404`* |

*\* Returns `404 Not Found` if the post is another user's private **draft** (prevents existence leaks), and `403 Forbidden` if it is another user's **published** post.*

---

## 4. Tag APIs

| Method | Endpoint | Auth | Purpose | Status Codes |
|---|---|---|---|---|
| GET | `/api/tags` | Optional | Public callers receive only tags used on ≥1 published post. Authenticated authors also see unused tags and tags on their own drafts (never another author's private draft-only tags) | `200` |
| POST | `/api/tags` | Required | Atomically create a normalized tag (`INSERT ... ON CONFLICT DO NOTHING`). Returns `201` if created or `200` with the existing tag if it already exists | `201`, `200`, `400`, `401` |
| PUT | `/api/tags/:id` | Admin only | Rename a tag (`409` if target normalized name already exists — never silently merges) | `200`, `400`, `401`, `403`, `404`, `409` |
| DELETE | `/api/tags/:id` | Admin only | Delete an unused tag. Blocked by `ON DELETE RESTRICT` with `409 TAG_IN_USE` if attached to any post (including drafts) | `200`, `400`, `401`, `403`, `404`, `409` |

---

## 5. API Permissions Matrix

| Action | Permission |
|---|---|
| View published posts | Everyone |
| View draft posts | Post author only (`404` for guests and other users) |
| List own drafts & published posts | Logged-in user (scoped strictly to `req.user.id`) |
| Create posts (always as `draft`) | Logged-in users |
| Edit / delete published posts | Post author only (`403` for other users) |
| Edit / publish / delete draft posts | Post author only (`404` for other users) |
| View tags | Public (published tags only); authenticated (published + own draft + unused) |
| Create / attach tags | Logged-in users |
| Rename / delete global tags | Admin users only (`role = 'admin'`) |

---

## 6. Error Response Format

All error responses use a consistent JSON envelope:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request input",
    "details": [{ "field": "title", "message": "Title must be at least 3 characters to publish" }]
  }
}
```

---

## 7. Security & Business Rules

1. Never trust client-supplied `user_id`, `role`, `status`, or `published_at` values.
2. Hash passwords with `bcryptjs` (unique salt per user); never return `password_hash` or author `email` in public post responses.
3. Return generic `"Invalid email or password"` on failed logins to avoid login enumeration.
4. Check live user existence and role from SQLite on every authenticated request (demotions and deletions apply immediately).
5. Enforce all ownership checks, uniqueness rules, and foreign keys in the backend and database — never rely only on React button visibility.
6. Drafts allow incomplete content; publishing and updating already-published posts require a valid title (≥ 3 chars) and non-empty content.
7. Duplicate tags are prevented atomically via `UNIQUE COLLATE NOCASE` and `INSERT ... ON CONFLICT DO NOTHING`.
8. Tag updates on posts validate all tag IDs before deleting old links, inside a single SQLite transaction.
9. `post_tags.post_id` uses `ON DELETE CASCADE`; `post_tags.tag_id` uses `ON DELETE RESTRICT`.
10. **Future / Stretch enhancements:** Server-side session revocation / `token_version`, CSRF tokens / `Origin` check middleware, login rate limiting, email verification, `name` + `slug` split on tags, unpublish (`published → draft`), Forgot Password, About page, soft delete (`deleted_at`), admin moderation permissions, and image file uploads.

---

## 8. Technology Used

- Frontend: React 19 + Vite 8 + React Router + `react-markdown` + `rehype-sanitize`
- Backend: Node.js + Express 5 (CommonJS) + Zod + `bcryptjs` + `jsonwebtoken` + `cookie-parser`
- Database: SQLite (`node:sqlite` with `PRAGMA foreign_keys = ON`)
- API Style: REST API (JSON over HTTP)
