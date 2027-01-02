# BlogCraft — Full-Stack Implementation Plan

> **Status:** MVP Implemented & Hardened (aligned with 8-question design & security review).
> **Workspace:** `blogcraft-fullstack`
> **Stack:** React 19 + Vite 8 (Frontend) · Node.js + Express 5 (Backend) · SQLite (`node:sqlite`) · REST/JSON API · Zod validation

---

## 1. Goal Description

Build **BlogCraft**, a full-stack blogging platform where visitors can browse, search, and read published blog posts, and authenticated authors can register, log in, create/edit/delete posts, save drafts, publish posts, and organize content with tags.

This plan consolidates the existing Week 2 planning documentation, wireframe images, ERD diagram, workspace rules (`.agent/rules.md`), and current repository scaffold into an ordered, dependency-aware implementation roadmap distinguishing **MVP** and **Stretch** scope.

---

## 2. Current State Analysis

### 2.1 Existing Project Structure

```text
blogcraft-fullstack/
├── .agent/rules.md                   # Coding, REST, Zod, security, and prompting rules
├── .env.example                      # Currently only: PORT=5000
├── .gitignore                        # Ignores node_modules, .env, .env.local, dist, build, .DS_Stores
├── docs/
│   ├── api-plan.md                   # REST endpoints, permissions matrix, business rules
│   ├── plan.md                       # Empty placeholder (this document)
│   ├── week2-pages.md                # Application pages list & contents
│   ├── blogcraft-erd/erd.png         # Mermaid ERD image (USER, POST, TAG, POST_TAG)
│   └── wireframes/
│       ├── home.png                  # Home page wireframe
│       ├── editor.png                # Duplicate of Home wireframe (see 2.2)
│       └── post details.png          # Duplicate of Home wireframe (see 2.2)
├── client/                           # React 19.3.1 + Vite 8.4.5 + ESLint 10 (ESM)
│   ├── index.html                    # Title still set to "client"
│   ├── package.json                  # Scripts: dev, build, lint, preview
│   ├── vite.config.js                # Proxies /api → http://localhost:5000
│   └── src/
│       ├── main.jsx                  # Entry point
│       ├── index.css                 # Default Vite starter CSS
│       ├── App.jsx                   # Placeholder welcome page + Navbar
│       └── components/Navbar.jsx     # Minimal header with /api/health status badge
└── server/                           # Express 5.3.0 + cors + dotenv (CommonJS)
    ├── .env                          # Local env file (gitignored)
    ├── package.json                  # main: "index.js", no start/dev/test scripts
    └── src/index.js                  # Express app with GET /api/health → { ok: true }
```

### 2.2 Documentation & Codebase Audit Findings

Reviewing every file and image revealed the following discrepancies and gaps that must be addressed before or during implementation:

| # | Area | Finding | Impact / Action Needed |
|---|---|---|---|
| 1 | Docs filename | Prompt refers to `week2-planning.md`, but the actual file in `docs/` is [`week2-pages.md`](./week2-pages.md). | Referenced consistently as `week2-pages.md`. |
| 2 | Wireframe images | Previously `editor.png` and `post details.png` duplicated `home.png`, and **My Posts** / **Auth** wireframes were missing. | **Resolved:** Generated distinct wireframes for `home.png`, `post details.png`, `editor.png`, `my-posts.png`, and `auth.png`. |
| 3 | Missing wireframes | No wireframes existed for **My Posts Page** or **Login / Register Page**. | **Resolved:** Added `my-posts.png` and `auth.png` matching the BlogCraft blue palette. |
| 4 | Navigation mismatch | Original wireframe header included an **About** link not listed in `week2-pages.md`. | Deferred **About** page as a future/Stretch enhancement; nav shows `Home`, `My Posts`, `Write`. |
| 5 | ERD vs. Schema | Original `erd.png` omitted `image_url`, `excerpt`, `published_at`, `role`, `UNIQUE` constraints, composite PK on `POST_TAG`, and cascade/restrict rules. | **Resolved:** Updated [`erd.png`](./blogcraft-erd/erd.png) and added editable [`erd.mmd`](./blogcraft-erd/erd.mmd). |
| 6 | API endpoints | Original `api-plan.md` omitted `/api/auth/me`, `/api/posts/me`, query filters, partial update verb, and tag delete rules. | **Resolved:** Updated [`api-plan.md`](./api-plan.md) with `PATCH /api/posts/:id`, single publish path, `204` delete, `200`/`201` idempotent tag create, and `409 TAG_IN_USE`. |
| 7 | Ambiguous tag permissions | `api-plan.md` lists `DELETE /api/tags/:id` in Section 4, omits it from Section 5 (Permissions), and says `"Authorized users"` for `PUT /api/tags/:id` without defining roles. | Clarify who can edit/delete tags (see Open Questions). |
| 8 | Missing DB choice | None of the docs specify the database engine (SQLite, PostgreSQL, MySQL, MongoDB). | Choose DB before starting Phase 1 (SQLite recommended for MVP). |
| 9 | Server config mismatch | `server/package.json` has `"main": "index.js"` instead of `"src/index.js"`, and lacks `start`, `dev`, and `test` scripts. | Fix entry point and add scripts in Phase 1. |
| 10 | Express 5 & React 19 | Backend uses **Express `^5.3.0`** (CommonJS) and frontend uses **React `^19.3.1`** + **Vite `^8.4.5`** (ESM). | Express 5 forwards rejected async errors natively; avoid Express 4-only wildcard syntax (`*` → use named middleware/routes). |
| 11 | Client proxy & env | `client/vite.config.js` already proxies `/api` → `http://localhost:5000`. `.env.example` only has `PORT=5000`. `client/index.html` title is `client`. | Expand `.env.example`; update page title and meta tags. |
| 12 | `.gitignore` | Typo `.DS_Stores` (should be `.DS_Store`); does not ignore local database files (`*.db`, `*.sqlite*`) or future `uploads/`. | Fix `.gitignore` before adding DB files. |
| 13 | Windows / Node environment | Node `v26.15.1` is installed; PowerShell script execution policy blocks `npm.ps1`. | Run commands with `npm.cmd` in Windows PowerShell (or run in a shell allowing npm scripts). |
| 14 | Git working tree | `project-brief.md` shows as deleted (`D`) locally; `docs/api-plan.md`, `docs/blogcraft-erd/`, and `docs/plan.md` are untracked. | No action taken in this plan; user should verify `project-brief.md` deletion was intentional. |

### 2.3 Workspace Rules Alignment (`.agent/rules.md`)

All implementation tasks must adhere to:
- **Small, focused steps** — no unrelated file edits.
- **REST conventions** — `GET` read, `POST` create, `PUT`/`PATCH` update, `DELETE` remove.
- **Zod validation** — validate `req.body`, `req.params`, and `req.query` with clear structured error responses.
- **Security** — store secrets in `.env` (never commit secrets), hash passwords, keep `.env` gitignored.
- **Code quality** — clear naming, strict `client/` vs `server/` separation, reusable components, consistent API error handling.

---

## 3. Finalized Architecture & Security Decisions

Confirmed decisions (including outcomes from the 8-question design & security review):

1. **Database Engine:** **SQLite** via Node built-in `node:sqlite` (`PRAGMA foreign_keys = ON`, WAL mode on file DB).
2. **Authentication:** JWT stored in an **`HttpOnly`, `SameSite=Lax` cookie** (`Secure` in production). Live user existence and role are queried on every protected request so demotions/deletions take effect immediately.
3. **Draft Visibility & Mutations:** Drafts are strictly author-only. Guests and other users receive **`404 Not Found`** on read **and** mutation attempts (`PATCH`, `PATCH /publish`, `DELETE`) to prevent existence leaks. Other users receive **`403 Forbidden`** when attempting to mutate a **published** post.
4. **Partial Updates & Strict Validation:** **`PATCH /api/posts/:id`** handles partial updates. All write Zod schemas use `.strict()` to explicitly reject unexpected fields (`user_id`, `role`, `published_at`, `status`).
5. **Single Publish Path:** All posts are created as **`draft`** via `POST /api/posts`. Publishing happens **only** via `PATCH /api/posts/:id/publish`. Drafts allow incomplete content; publishing and editing already-published posts require `title` ≥ 3 chars and non-empty `content`. Re-publishing is idempotent (`200 OK`, preserves `published_at` and `updated_at`).
6. **Editor & Media:** **Markdown** textarea with formatting toolbar, sanitized live preview (`react-markdown` + `rehype-sanitize`), and validated `http`/`https` featured image URL. Unsaved edits save before publishing; new-post publish saves a draft first and moves to edit mode if step 2 fails.
7. **Duplicate Tags & Tag Deletion:** `POST /api/tags` uses atomic **`INSERT ... ON CONFLICT(name) DO NOTHING`**, returning `201` on creation or `200` with the existing tag. Public `GET /api/tags` hides draft-only tags; authenticated authors see published, own-draft, and unattached tags. Renaming to an existing tag (`PUT /api/tags/:id`) returns `409`. **`post_tags.tag_id` enforces `ON DELETE RESTRICT`**, returning **`409 TAG_IN_USE`** if attached to any post (including drafts).
8. **Post Deletion:** Hard delete returning **`204 No Content`** (cascades `post_tags`, preserves `tags`). Repeated deletes return `404`. Editor shows a *"Save as new draft"* recovery option if a post was deleted in another tab.
9. **Unauthorized Edit UI:** Opening `/posts/:id/edit` for another user's post renders a dedicated Unauthorized / Not Found card without the editor form.
10. **Future / Stretch Scope:** About page, Forgot Password, unpublish (`published → draft`), server-side session revocation / `token_version`, CSRF token / `Origin` check middleware, login rate limiting, email verification, `name` + `slug` tag split, soft delete (`deleted_at`), admin moderation permissions, and image file uploads.

---

## 4. MVP vs. Stretch Features

| Category | MVP (Required for v1 Launch) | Stretch (Post-MVP Enhancements) |
|---|---|---|
| **Authentication** | Register (name, email, password, confirm password), Login, Logout, `GET /api/auth/me` session restore, hashed passwords, protected routes & ownership checks | Forgot Password / email reset flow, refresh tokens, email verification, user profile page (bio, avatar), OAuth login |
| **Home Page** | Published post list cards (image or fallback, title, author name, short excerpt, tags, Read More), search bar (title/content), tag filter pills, empty/loading/error states | Pagination or infinite scroll, sort options (newest, oldest, popular), featured hero post, About page |
| **Post Detail Page** | Title, featured image, author name, published date, tags, rendered full content, Back to Home button, Edit button (if logged-in author), 404/403 handling | Reading time estimate, related posts by tag, comments, likes/bookmarks, social share buttons |
| **Editor Page** | Create & Edit post, Title field, Markdown textarea + basic formatting toolbar (bold, italic, heading, list, link, code), live Preview toggle/panel, featured image URL input, tag selector/creator, Save Draft button, Publish button | WYSIWYG rich-text editor, drag-and-drop image upload (local or cloud storage), autosave drafts, unsaved changes warning, post slug generation, SEO meta description |
| **My Posts Page** | Tabbed or grouped view of **Published** & **Draft** posts owned by logged-in user, View, Edit, Delete (with confirmation), quick Publish button on drafts | Revert Published → Draft (unpublish button), bulk actions, search/filter within My Posts, post stats (views/count) |
| **Tag Management** | List tags (`GET /api/tags`), create tag without duplicates (`POST /api/tags`), attach/detach tags on posts, filter Home posts by tag, admin/authorized update & delete APIs | Dedicated Tag Management Admin UI page, tag color/description, tag usage counts, autocomplete suggestions, tag merge |
| **API & Data** | Express 5 REST API, Zod validation on body/params/query, centralized error handler, relational DB schema with FKs & unique constraints, seed script | Rate limiting (`express-rate-limit`), Helmet security headers, request logging (`pino`/`morgan`), OpenAPI/Swagger docs, Docker Compose setup |
| **Testing** | Unit tests (validation, auth helpers, slug/excerpt utils), API integration tests (auth, posts CRUD, draft privacy, ownership, tags), manual E2E QA pass, lint & production build checks | React Testing Library component tests, Playwright E2E browser automation, GitHub Actions CI pipeline |

---

## 5. Database Design & Implementation Plan

### 5.1 Recommended Schema (Extending `docs/blogcraft-erd/erd.png`)

Changes from the original ERD are marked `[added]` or `[changed]` for traceability.

```mermaid
erDiagram
    USERS ||--o{ POSTS : "writes"
    POSTS ||--o{ POST_TAGS : "has"
    TAGS ||--o{ POST_TAGS : "applied_to"

    USERS {
        string id PK "UUID"
        string name "NOT NULL"
        string email UK "NOT NULL, lowercase unique"
        string password_hash "NOT NULL [changed from password]"
        string role "NOT NULL default 'user' [added]"
        string created_at "NOT NULL ISO timestamp [added]"
        string updated_at "NOT NULL ISO timestamp [added]"
    }

    POSTS {
        string id PK "UUID"
        string user_id FK "NOT NULL -> USERS.id ON DELETE CASCADE"
        string title "NOT NULL"
        string excerpt "NOT NULL default '' [added]"
        string content "NOT NULL"
        string image_url "NULLABLE [added]"
        string status "NOT NULL CHECK IN ('draft','published')"
        string published_at "NULLABLE ISO timestamp [added]"
        string created_at "NOT NULL ISO timestamp"
        string updated_at "NOT NULL ISO timestamp"
    }

    TAGS {
        string id PK "UUID"
        string name UK "NOT NULL, trimmed lowercase unique"
        string created_at "NOT NULL ISO timestamp [added]"
    }

    POST_TAGS {
        string post_id PK,FK "NOT NULL -> POSTS.id ON DELETE CASCADE"
        string tag_id PK,FK "NOT NULL -> TAGS.id ON DELETE RESTRICT"
    }
```

### 5.2 Constraints, Indexes & Integrity Rules

- **Primary Keys:** UUID strings generated server-side (`crypto.randomUUID()`), matching `string id` in the ERD.
- **Unique Constraints:**
  - `users.email` (store trimmed + lowercased so `User@Mail.com` and `user@mail.com` collide cleanly).
  - `tags.name` (store trimmed + lowercased / normalized to strictly enforce Rule #6: *"Duplicate tags should not be created"*).
  - `post_tags(post_id, tag_id)` composite PK.
- **Foreign Keys:** Enable `PRAGMA foreign_keys = ON;` on SQLite connections. `ON DELETE CASCADE` on `posts.user_id` and `post_tags.post_id`; **`ON DELETE RESTRICT`** on `post_tags.tag_id` (blocks deleting tags in use with `409 TAG_IN_USE`).
- **Indexes:**
  - `idx_posts_status_published_at ON posts(status, published_at DESC)` — speeds up Home page feed.
  - `idx_posts_user_id_updated_at ON posts(user_id, updated_at DESC)` — speeds up My Posts.
  - `idx_post_tags_tag_id ON post_tags(tag_id)` — speeds up tag filtering.
- **Status & Timestamps:**
  - `status` defaults to `'draft'`.
  - When transitioning `draft → published`, set `published_at` to current ISO timestamp (and update `updated_at`).
  - When editing an already-published post, preserve original `published_at` and update `updated_at`.
- **Seed Data (Dev only):** 2 sample users (1 regular user, 1 admin), 4–5 tags, 3 published posts (matching the wireframe titles: *Technology Trends*, *Importance of Learning*, *Future of AI*), and 1 draft post.

---

## 6. Architecture Overview

### 6.1 Planned Server Structure (`server/src/`)

```text
server/src/
├── index.js                  # Bootstraps config, DB init, app.listen()
├── app.js                    # Express app factory (exported for integration tests!)
├── config/
│   └── env.js                # Zod-validated environment variables
├── db/
│   ├── connection.js         # DB connection singleton + FK pragmas
│   ├── migrate.js            # Idempotent schema creation script
│   └── seed.js               # Dev sample data script
├── middleware/
│   ├── auth.js               # requireAuth & optionalAuth (reads cookie/token)
│   ├── requireRole.js        # Role guard (e.g. admin for global tag edit/delete)
│   ├── validate.js           # Generic Zod validator for body/params/query
│   └── errorHandler.js       # 404 handler + centralized JSON error formatter
├── schemas/
│   ├── auth.schema.js        # register, login schemas
│   ├── post.schema.js        # create, update, idParam, listQuery schemas
│   └── tag.schema.js         # create, update, idParam schemas
├── routes/
│   ├── auth.routes.js        # /api/auth/*
│   ├── post.routes.js        # /api/posts/*
│   └── tag.routes.js         # /api/tags/*
├── controllers/
│   ├── auth.controller.js
│   ├── post.controller.js
│   └── tag.controller.js
├── services/
│   ├── auth.service.js       # Password hashing, JWT signing, user creation
│   ├── post.service.js       # CRUD, publish transition, ownership, tag sync
│   └── tag.service.js        # Normalized tag creation, uniqueness checks
└── utils/
    ├── AppError.js           # Custom HTTP status + error code class
    └── excerpt.js            # Generates short description from content if omitted
```

### 6.2 Planned Client Structure (`client/src/`)

```text
client/src/
├── main.jsx                  # BrowserRouter + AuthProvider mount
├── App.jsx                   # Route definitions + Layout shell
├── index.css                 # Theme variables, typography, responsive layout
├── api/
│   ├── client.js             # fetch wrapper (JSON, credentials:'include', error parsing)
│   ├── auth.api.js           # register, login, logout, getMe
│   ├── posts.api.js          # list, getById, getMine, create, update, remove, publish
│   └── tags.api.js           # list, create, update, remove
├── context/
│   └── AuthContext.jsx       # user, loading, login, register, logout state
├── components/
│   ├── Navbar.jsx            # Brand, Home, My Posts, Write, Auth buttons (+ optional health badge)
│   ├── ProtectedRoute.jsx    # Redirects unauthenticated users to /auth
│   ├── PostCard.jsx          # Reusable card (image, title, author, excerpt, tags, Read More)
│   ├── SearchBar.jsx         # Controlled search input with clear/debounce
│   ├── TagFilterBar.jsx      # Clickable tag pills for Home page filtering
│   ├── TagSelector.jsx       # Multi-select + inline create tag input for Editor
│   ├── MarkdownToolbar.jsx   # Formatting buttons inserting Markdown syntax
│   ├── MarkdownPreview.jsx   # Safe Markdown renderer (no raw HTML XSS!)
│   ├── ConfirmModal.jsx      # Delete confirmation dialog
│   └── StatusBadge.jsx       # Draft / Published pill + API error/empty state banners
├── pages/
│   ├── HomePage.jsx          # Route: /
│   ├── PostDetailPage.jsx    # Route: /posts/:id
│   ├── EditorPage.jsx        # Routes: /write and /posts/:id/edit (protected)
│   ├── MyPostsPage.jsx       # Route: /my-posts (protected)
│   ├── AuthPage.jsx          # Route: /auth (Login & Register tabs; also alias /login, /register)
│   └── NotFoundPage.jsx      # Route: *
└── utils/
    ├── formatDate.js         # Locale date formatting
    └── validateForm.js       # Client-side field checks mirroring Zod rules
```

### 6.3 End-to-End Request Flow

```mermaid
flowchart LR
    UI["React SPA (Vite :5173)"] -->|"fetch /api/* (credentials: include)"| Proxy["Vite Dev Proxy"]
    Proxy -->|"http://localhost:5000/api/*"| App["Express 5 App"]
    App --> AuthMW["auth middleware (optionalAuth / requireAuth)"]
    AuthMW --> ValMW["Zod validate middleware (body / params / query)"]
    ValMW --> Ctrl["Controller"]
    Ctrl --> Svc["Service (business rules & ownership)"]
    Svc --> DB[("SQLite / PostgreSQL")]
    Ctrl -->|"JSON { data } or { error }"| ErrMW["Centralized Error Handler"]
    ErrMW --> UI
```

---

## 7. Feature Traceability Matrix

| Page (`week2-pages.md`) | User Action | API Endpoint(s) | Auth / Permission | DB Tables |
|---|---|---|---|---|
| **Home Page** (`/`) | View published posts, search, filter by tag | `GET /api/posts?search=&tag=`, `GET /api/tags` | Public | `POSTS`, `USERS`, `POST_TAGS`, `TAGS` |
| **Post Detail** (`/posts/:id`) | Read published post (or own draft) | `GET /api/posts/:id` | Public if `published`; author only if `draft` | `POSTS`, `USERS`, `POST_TAGS`, `TAGS` |
| **Editor** (`/write`, `/posts/:id/edit`) | Save draft, publish, edit, assign/create tags | `POST /api/posts`, `PUT /api/posts/:id`, `PATCH /api/posts/:id/publish`, `GET /api/tags`, `POST /api/tags` | Logged-in (create); author only (edit/publish) | `POSTS`, `TAGS`, `POST_TAGS` |
| **My Posts** (`/my-posts`) | List own published & draft posts, view, edit, publish, delete | `GET /api/posts/me`, `PATCH /api/posts/:id/publish`, `DELETE /api/posts/:id` | Logged-in; author only | `POSTS`, `POST_TAGS`, `TAGS` |
| **Login / Register** (`/auth`) | Register, login, logout, restore session | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` | Public (register/login); auth (me/logout) | `USERS` |
| **Tag Admin** *(API now, UI Stretch)* | Rename or delete global tag | `PUT /api/tags/:id`, `DELETE /api/tags/:id` | Authorized role (e.g., admin) | `TAGS`, `POST_TAGS` |

---

## 8. Detailed Implementation Tasks by Area

### Area 1 — Project Setup & Documentation Cleanup (Phase 0–1)
- **T0.1** Confirm open questions in Section 3 (DB engine, auth cookie vs bearer, tag edit/delete permissions, Markdown vs WYSIWYG, About/Forgot Password scope).
- **T0.2** *(Optional doc cleanup)* Replace duplicate wireframes (`editor.png`, `post details.png`), add wireframes for My Posts & Auth, rename `post details.png` → `post-details.png`, update `api-plan.md` with `GET /api/auth/me`, `GET /api/posts/me`, query filters, and tag permissions.
- **T1.1** Fix `.gitignore` (`.DS_Store`, `*.db`, `*.db-wal`, `*.db-shm`, `*.sqlite*`, `server/uploads/`).
- **T1.2** Expand `.env.example` with `PORT`, `NODE_ENV`, `DATABASE_URL` (or `DB_PATH`), `JWT_SECRET`, `JWT_EXPIRES_IN`, `CLIENT_ORIGIN`. Ensure `server/.env` has local dev values and stays gitignored.
- **T1.3** Fix `server/package.json`: set `"main": "src/index.js"`, add scripts (`start`, `dev` using `node --watch`, `db:migrate`, `db:seed`, `test` using `node --test`).
- **T1.4** Install backend dependencies (`zod`, `bcryptjs`, `jsonwebtoken`, `cookie-parser`, plus chosen DB driver). Install dev dependency `supertest` for API tests.
- **T1.5** Update `client/index.html` title to `BlogCraft` and install frontend dependencies (`react-router-dom`, `react-markdown`, `rehype-sanitize` or safe Markdown renderer; optional `lucide-react` for toolbar icons).

### Area 2 — Database Design & Implementation (Phase 1)
- **T2.1** Create `server/src/config/env.js` to load and Zod-validate required environment variables on startup (fail fast if `JWT_SECRET` is missing).
- **T2.2** Create `server/src/db/connection.js` with foreign keys enabled and clean close helper for tests.
- **T2.3** Create `server/src/db/migrate.js` creating `users`, `posts`, `tags`, `post_tags`, CHECK constraints, UNIQUE constraints, CASCADE foreign keys, and indexes idempotently.
- **T2.4** Create `server/src/db/seed.js` seeding 2 users, tags, 3 published posts (matching wireframe topics), and 1 draft post. Make it safe to re-run without duplicates.

### Area 3 — Backend Foundation (Node.js & Express 5) (Phase 2)
- **T3.1** Create `server/src/utils/AppError.js` supporting HTTP status, machine-readable `code`, and optional field `details`.
- **T3.2** Create `server/src/middleware/validate.js` running Zod schemas against `req.body`, `req.params`, and `req.query`; return `400 Bad Request` with consistent JSON shape:
  ```json
  { "error": { "code": "VALIDATION_ERROR", "message": "Invalid input", "details": [{ "field": "email", "message": "Invalid email address" }] } }
  ```
- **T3.3** Create `server/src/middleware/errorHandler.js` with 404 JSON fallback, SQLite/DB unique constraint mapping (`409 Conflict`), and safe error messages (never leak stack traces in production).
- **T3.4** Split `server/src/index.js` into `server/src/app.js` (configures `cors({ origin: CLIENT_ORIGIN, credentials: true })`, `express.json({ limit: '1mb' })`, `cookieParser()`, `GET /api/health`, API routers, error handlers) and `server/src/index.js` (starts server after DB init).

### Area 4 — User Registration & Login (Phase 2 & Phase 4)
**Backend:**
- **T4.1** Create `server/src/schemas/auth.schema.js`:
  - `register`: `name` (2–80 chars, trimmed), `email` (valid email, lowercased), `password` (min 8 chars), `confirmPassword` (must match `password`).
  - `login`: `email`, `password` (non-empty).
- **T4.2** Create `server/src/services/auth.service.js`: hash password with `bcryptjs` (salt rounds ≥ 10), verify password, strip `password_hash` from every returned user object, sign JWT (`{ sub: user.id, role: user.role }`).
- **T4.3** Create `server/src/middleware/auth.js`:
  - `requireAuth`: verifies JWT from `HttpOnly` cookie (or optional Bearer header), loads user existence/role, attaches `req.user`, returns `401` if missing/invalid/expired.
  - `optionalAuth`: attaches `req.user` if valid token present, otherwise leaves `req.user = null` (needed for `GET /api/posts/:id` so authors can view their own drafts while anonymous users cannot).
- **T4.4** Implement routes & controllers under `/api/auth`:
  - `POST /api/auth/register` → `201 Created` (sets auth cookie, returns `{ user }`), `409` on duplicate email.
  - `POST /api/auth/login` → `200 OK` (sets auth cookie, returns `{ user }`), `401` with generic `"Invalid email or password"` (do not reveal whether email exists).
  - `POST /api/auth/logout` → `200 OK` (clears cookie).
  - `GET /api/auth/me` *(added gap fix)* → `200 OK` `{ user }` or `401`.

**Frontend:**
- **T4.5** Create `AuthContext.jsx` checking `GET /api/auth/me` on mount, exposing `user`, `isAuthenticated`, `isLoading`, `login()`, `register()`, `logout()`.
- **T4.6** Build `AuthPage.jsx` with Login/Register tab switch, inline field errors matching Zod rules, server error banner, disabled submit while loading, redirect back to intended route after auth, and optional disabled/placeholder `"Forgot password? (Coming soon)"` note if kept.
- **T4.7** Build `ProtectedRoute.jsx` waiting for `isLoading` before redirecting unauthenticated users to `/auth` (preserving `location.state.from`).

### Area 5 — Tag Management (Phase 3 & Phase 5)
**Backend:**
- **T5.1** Create `server/src/schemas/tag.schema.js`: `name` (trimmed, lowercased, 1–40 chars, safe characters), `id` param UUID validation.
- **T5.2** Create `server/src/services/tag.service.js`:
  - List all tags sorted alphabetically (optionally include published post counts).
  - Create tag checking case-insensitive uniqueness → `409 Conflict` if duplicate.
  - Update tag name checking uniqueness (`409`) and existence (`404`).
  - Delete tag (`ON DELETE CASCADE` removes `post_tags` rows).
  - Helper `syncPostTags(postId, tagIds)` executed inside a DB transaction; rejects unknown tag IDs (`400`).
- **T5.3** Implement routes under `/api/tags`:
  - `GET /api/tags` (public)
  - `POST /api/tags` (`requireAuth`)
  - `PUT /api/tags/:id` (`requireAuth` + `requireRole('admin')` or chosen policy)
  - `DELETE /api/tags/:id` (`requireAuth` + `requireRole('admin')` or chosen policy)

**Frontend:**
- **T5.4** Build `TagFilterBar.jsx` for Home page (click pill to toggle `?tag=<name>` query filter).
- **T5.5** Build `TagSelector.jsx` for Editor page (select existing tags as chips, remove chips, inline "Create tag" calling `POST /api/tags` with duplicate error handling).

### Area 6 — Blog Post CRUD Operations (Phase 3 & Phase 5)
**Backend:**
- **T6.1** Create `server/src/schemas/post.schema.js`:
  - `createPost`: `title` (3–150 chars), `content` (min 1 char), optional `excerpt` (max 300 chars), optional `imageUrl` (valid `http/https` URL or empty/null), optional `status` (`'draft' | 'published'`, default `'draft'`), optional `tagIds` (array of UUIDs, deduplicated).
  - `updatePost`: partial/full editable fields (`title`, `content`, `excerpt`, `imageUrl`, `tagIds`, optional `status`).
  - `listPostsQuery`: optional `search`, `tag`, `page` (default 1, coerced int ≥ 1), `limit` (default 12, max 50).
  - `postIdParam`: valid UUID.
- **T6.2** Create `server/src/utils/excerpt.js` generating a clean ~150-char excerpt from Markdown/text when `excerpt` is omitted.
- **T6.3** Create `server/src/services/post.service.js`:
  - `listPublishedPosts({ search, tag, page, limit })` — joins author (`id`, `name` only — **never** `email`/`password_hash`) and tags; filters strictly `status = 'published'`.
  - `listMyPosts(userId, { status })` — returns all posts (draft + published) belonging to `userId`.
  - `getPostById(postId, requester)` — returns `404` if missing; if `status === 'draft'` and requester is not author, return `403` (or `404` to avoid leaking draft existence — recommend `404` for non-authors and document it).
  - `createPost(userId, payload)` — inserts post + syncs tags inside a transaction; sets `published_at` if created directly as `'published'`.
  - `updatePost(postId, requesterId, payload)` — verifies ownership (`403` if another user's post), updates fields + tags transactionally.
  - `deletePost(postId, requesterId)` — verifies ownership (`403` if not author), deletes post (`post_tags` cascade).
- **T6.4** Implement routes under `/api/posts` *(note route ordering: register `/me` BEFORE `/:id`!)*:
  - `GET /api/posts` (`public`)
  - `GET /api/posts/me` (`requireAuth`)
  - `GET /api/posts/:id` (`optionalAuth`)
  - `POST /api/posts` (`requireAuth`)
  - `PUT /api/posts/:id` (`requireAuth`, author only)
  - `DELETE /api/posts/:id` (`requireAuth`, author only)
  - `PATCH /api/posts/:id/publish` (`requireAuth`, author only)

**Frontend:**
- **T6.5** Build `HomePage.jsx`: hero banner (styled after `home.png`), `SearchBar`, `TagFilterBar`, responsive grid of `PostCard`s, empty state ("No posts found"), loading skeleton, error banner.
- **T6.6** Build `PostDetailPage.jsx`: title, featured image (graceful fallback), author name, formatted date, tag pills, `MarkdownPreview` full content, Back to Home link, Edit/Delete actions shown **only** when `user?.id === post.author.id`, `404`/not-found state.
- **T6.7** Build `MyPostsPage.jsx`: tabs (`All` / `Published` / `Drafts`), post rows/cards with `StatusBadge`, **View**, **Edit**, **Publish** (for drafts), and **Delete** (opens `ConfirmModal`), plus CTA button to `/write` when empty.

### Area 7 — Draft & Publish Functionality (Phase 3 & Phase 5)
- **T7.1** Enforce draft lifecycle in `post.service.js`:
  - `POST /api/posts` defaults to `status: 'draft'` unless explicitly `'published'`.
  - `PATCH /api/posts/:id/publish`: requires author ownership; sets `status = 'published'`, `published_at = now` (if not already set), `updated_at = now`; idempotent if already published.
  - Drafts never appear in `GET /api/posts` (even when searching or filtering by tag).
  - Direct `GET /api/posts/:id` for a draft returns `404` for guests and other users; returns `200` for the owning author.
- **T7.2** Wire Editor dual actions in `EditorPage.jsx`:
  - **Save Draft** button: calls `POST /api/posts` (with `status: 'draft'`) or `PUT /api/posts/:id` preserving `'draft'`, shows confirmation toast, navigates to `/my-posts` (or updates URL to `/posts/:id/edit`).
  - **Publish** button: saves current edits and publishes (`status: 'published'` on create, or `PUT` + `PATCH /api/posts/:id/publish` on existing draft), then navigates to `/posts/:id`.
  - In edit mode, load existing post via `GET /api/posts/:id`; redirect or show permission error if current user is not the author.
- **T7.3** Add quick **Publish** button on Draft entries inside `MyPostsPage.jsx` with optimistic/refreshed state update.

### Area 8 — Frontend Foundation & API Integration (Phase 4 & Phase 5)
- **T8.1** Create `client/src/api/client.js`: centralized `apiFetch(path, options)` that sets `Content-Type: application/json`, `credentials: 'include'`, parses JSON safely, throws a typed `ApiError` carrying `{ status, code, message, details }`, and supports `AbortSignal` for search cancellation.
- **T8.2** Create typed module wrappers: `auth.api.js`, `posts.api.js`, `tags.api.js` (no raw `fetch()` calls scattered inside components).
- **T8.3** Configure React Router in `client/src/App.jsx` with routes: `/`, `/posts/:id`, `/write`, `/posts/:id/edit`, `/my-posts`, `/auth`, `*`.
- **T8.4** Upgrade `Navbar.jsx` to match the wireframe theme (BlogCraft brand, `Home`, `My Posts`, `Write`, conditional `Login / Register` vs user menu + `Logout`, responsive mobile menu, optional subtle API status indicator in dev mode).
- **T8.5** Wire debounced search (`300ms`) + URL query params (`?search=...&tag=...`) on `HomePage.jsx` so filtered views are shareable and survive refresh.
- **T8.6** Build `MarkdownToolbar.jsx` & `MarkdownPreview.jsx` (sanitize rendered HTML to prevent XSS from user-submitted content).
- **T8.7** Handle global UX states consistently across all API-connected pages: loading indicators, field-level Zod validation error rendering, `401` session-expiry redirect, `403`/`404` friendly error screens, and duplicate-tag/duplicate-email conflict feedback.

### Area 9 — Testing, Security & Validation (Phase 6)
- **T9.1** **Backend Unit Tests** (`node --test`): Zod schema validation (valid/invalid register, login, post, tag inputs), `excerpt` helper, password hash/compare, JWT sign/verify, expired/tampered token rejection.
- **T9.2** **Backend API Integration Tests** (`node --test` + `supertest` against isolated temporary test DB):
  - Auth: register success, duplicate email (`409`), password mismatch (`400`), login success + cookie set, wrong password (`401`), `/api/auth/me` with/without cookie, logout clears cookie.
  - Posts CRUD: create draft, create published, list published only (no drafts leak), search & tag filter, read single published post anonymously, draft invisible (`404`) to guests & other users, draft visible to author, edit own post (`200`), edit other user's post (`403`), delete own post (`200`), delete other user's post (`403`), `POST /api/posts` unauthenticated (`401`).
  - Draft → Publish: `PATCH /api/posts/:id/publish` sets `status='published'` and `published_at`, now appears in `GET /api/posts`; non-author publish attempt returns `403`.
  - Tags: list public, create authenticated, duplicate case-insensitive tag rejected (`409`), invalid tag ID on post returns `400`, update/delete permission check (`403` for non-admin if role-restricted).
  - Security checks: `password_hash` and author `email` never leaked in responses; malformed UUID returns `400`.
- **T9.3** **Frontend Build & Lint Verification**: run ESLint (`npm.cmd run lint`) and Vite build (`npm.cmd run build`), fix any warnings/errors.
- **T9.4** **Manual End-to-End QA Checklist** (see Section 10.2).

---

## 9. Order of Implementation & Task Dependencies

### 9.1 Dependency Graph

```mermaid
flowchart TD
    T0["Phase 0: Confirm Decisions\n(T0.1 - T0.2)"] --> P1["Phase 1: Config & DB Schema\n(T1.1 - T1.5, T2.1 - T2.4)"]
    P1 --> P2["Phase 2: Express Core & Auth API\n(T3.1 - T3.4, T4.1 - T4.4)"]
    P2 --> P3A["Phase 3A: Tags API\n(T5.1 - T5.3)"]
    P2 --> P3B["Phase 3B: Posts CRUD & Publish API\n(T6.1 - T6.4, T7.1)"]
    P3A --> P3B
    P1 --> P4["Phase 4: Client Shell, Router & Auth UI\n(T8.1 - T8.4, T4.5 - T4.7)"]
    P2 --> P4
    P3B --> P5["Phase 5: Posts, Editor, Draft/Publish & Tags UI\n(T5.4 - T5.5, T6.5 - T6.7, T7.2 - T7.3, T8.5 - T8.7)"]
    P4 --> P5
    P3B --> P6["Phase 6: Testing, Security & Validation\n(T9.1 - T9.4)"]
    P5 --> P6
    P6 --> P7["Phase 7: Stretch Features\n(Post-MVP)"]
```

### 9.2 Sequenced Execution Table

| Order | Phase | Tasks | Depends On | Key Deliverable | Scope |
|---|---|---|---|---|---|
| 1 | Phase 0 | T0.1, T0.2 | — | Decisions confirmed; docs/wireframes aligned | MVP |
| 2 | Phase 1 | T1.1–T1.5, T2.1–T2.4 | T0.1 | Working env config, packages installed, DB migrated & seeded | MVP |
| 3 | Phase 2 | T3.1–T3.4, T4.1–T4.4 | Phase 1 | Express app factory, Zod middleware, error handler, working Auth API | MVP |
| 4 | Phase 3A | T5.1–T5.3 | Phase 2 | Tag CRUD API with duplicate prevention & role guard | MVP |
| 5 | Phase 3B | T6.1–T6.4, T7.1 | Phase 2, 3A | Post CRUD, search/tag filters, ownership rules, Draft/Publish API | MVP |
| 6 | Phase 4 | T8.1–T8.4, T4.5–T4.7 | Phase 1, 2 *(parallelizable with Phase 3)* | React Router, API client, Navbar, AuthContext, Login/Register UI | MVP |
| 7 | Phase 5 | T5.4–T5.5, T6.5–T6.7, T7.2–T7.3, T8.5–T8.7 | Phase 3B, 4 | Complete Home, Detail, Editor, My Posts & Tag UI integrated with API | MVP |
| 8 | Phase 6 | T9.1–T9.4 | Phase 3B, 5 | Automated tests passing, lint/build clean, E2E QA signed off | MVP |
| 9 | Phase 7 | Stretch backlog | Phase 6 | Pagination, uploads, unpublish, Forgot Password, About page, CI | Stretch |

**Critical Path:** `T0.1 → T2.1–T2.3 → T3.1–T3.4 → T4.1–T4.4 → T5.1–T5.3 → T6.1–T6.4 → T6.5–T6.7 / T7.2 → T9.2–T9.4`.
**Parallelization Opportunity:** Phase 4 (Frontend shell, API client, Auth pages) can start as soon as Phase 2 (Auth API) completes, in parallel with Phase 3 (Tags & Posts APIs).

---

## 10. Verification Plan

### 10.1 Automated Tests & Checks

> Note: On Windows PowerShell where `npm.ps1` is blocked, use `npm.cmd`.

```powershell
# 1. Server database setup
Set-Location server
npm.cmd run db:migrate
npm.cmd run db:seed

# 2. Server unit & integration tests (isolated test DB)
npm.cmd test

# 3. Client lint & production build
Set-Location ..\client
npm.cmd run lint
npm.cmd run build
```

### 10.2 Manual End-to-End Verification Checklist

1. **Public browsing (logged out):**
   - Open `/` → only **published** posts appear; drafts do not.
   - Search by title/content keyword and click a tag pill → results update and persist across page refresh.
   - Click **Read More** → `/posts/:id` displays full formatted content, author name, date, tags, featured image, and **Back to Home**.
   - Visiting a known draft URL while logged out shows Not Found / unauthorized without leaking draft text.
2. **Authentication:**
   - Register a new account with mismatched passwords → inline validation error shown.
   - Register with valid details → logged in and redirected; refresh page → session persists via `/api/auth/me`.
   - Attempt registering the same email again → clear conflict error.
   - Log out → protected routes (`/write`, `/my-posts`) redirect to `/auth`.
   - Log back in with wrong password → generic error; log in with valid password → succeeds.
3. **Draft & Publish flow:**
   - Create a post with formatting toolbar, preview toggle, image URL, and tags; click **Save Draft** → appears in `/my-posts` under Drafts, absent from `/`.
   - Edit the draft, add a new tag inline, try adding a duplicate tag (different casing) → duplicate prevented.
   - Click **Publish** → post moves to Published on `/my-posts` and appears on `/`.
4. **Ownership & permissions:**
   - Log in as a second user → Edit/Delete buttons are not shown on the first user's posts; direct API attempts (`PUT`/`DELETE`/`PATCH /publish`) return `403`.
   - Second user cannot see first user's draft via direct URL.
5. **Delete & error states:**
   - Delete a post from `/my-posts` → confirmation modal shown; after confirming, post is removed from UI and DB.
   - Stop server briefly → UI shows friendly connection error message instead of crashing.

---

## 11. Key Risks & Mitigations

| Risk | Mitigation |
|---|---|
| XSS via user-submitted Markdown/HTML or `javascript:` image URLs | Sanitize Markdown output (`rehype-sanitize`), never use `dangerouslySetInnerHTML`, and restrict `imageUrl` schema to `http://` / `https://`. |
| Draft leakage via search, tag filter, or direct ID | Apply `status = 'published'` filter in SQL query layer for public listing, and verify author ID on `GET /api/posts/:id` for drafts. |
| Express 5 breaking route/middleware quirks | Use Express 5 compatible middleware signatures and explicit catch-all `app.use(...)` instead of `app.get('*', ...)`. |
| Native C++ module build issues on Node v26 / Windows | Use pure-JS `bcryptjs` and confirm SQLite driver compatibility (`node:sqlite` or verified prebuilt binaries) before writing repositories. |
| Secret exposure / broken auth config | Validate `JWT_SECRET` at boot via Zod, keep `.env` gitignored, never log tokens/passwords, and set `HttpOnly` + `SameSite=Lax` (+ `Secure` in production). |
| Route collision `/api/posts/me` vs `/api/posts/:id` | Register `/me` strictly before `/:id`, and validate `:id` as UUID with Zod. |
