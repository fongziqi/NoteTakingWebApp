# Noted? — Build Plan

Stack: **Vue 3 (Vite, Composition API) + Pinia** · **Node.js 22 LTS + Express (REST)** · **SQLite** · **Vitest + Supertest**
Auth: multi-user, per-note ownership. Team: solo (one person wearing all hats).

---

## 0. Project decisions (resolved)

| Area            | Decision                                                                                                                                                                                                                                                                                                                                                 |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Project root    | Current directory is the repo root — root `package.json`, `client/`, `server/` live directly here (no `noted/` subfolder).                                                                                                                                                                                                                               |
| Package manager | **npm** workspaces (+ `package-lock.json`).                                                                                                                                                                                                                                                                                                              |
| Version control | `git init` in Phase 0, with `.gitignore` (`node_modules`, `.env`, `*.db`, `dist`) and an initial commit.                                                                                                                                                                                                                                                 |
| Node version    | **22 LTS** — pinned in `.nvmrc` and `package.json` `engines`.                                                                                                                                                                                                                                                                                            |
| Session TTL     | **30 days, sliding** — each authenticated request pushes `expires_at` forward.                                                                                                                                                                                                                                                                           |
| Registration    | **Open** self-serve; password **min 8 chars**.                                                                                                                                                                                                                                                                                                           |
| Note colors     | **Resolved by the design** — a **fixed palette of 5 gradient presets**, each stored as `color_from`/`color_to` (see `design/README.md`). New notes pick one at random.                                                                                                                                                                                   |
| Language        | **Plain JavaScript** (ES modules) on both frontend and backend — no TypeScript.                                                                                                                                                                                                                                                                          |
| UI design       | Imported from Claude Design into `design/` — glassmorphic **"Marginalia"** prototype (React ref → translate to Vue). Applied tweaks in `design/config.md`: **forest** theme (palette **locked**: primary `#2f7d55`, accent `#6ba368`), glass surface, playful motion, editor container on, scale 0.8, sidebar 190px, list 260px, editor max-width 640px. |
| Styling         | **Tailwind v4** in the client (CSS-first `@theme`, no config file) — matches the design source, which already used v4 syntax. Forest tokens live in `client/src/styles/index.css`; `.glass` / `.neu` / `.brand-fill` are the shared surface primitives.                                                                                                   |
| Scale mechanism | `html { font-size: 12.8px }` (0.8 × 16). Every rem-based Tailwind utility scales from it; the three fixed pixel widths are deliberately exempt.                                                                                                                                                                                                          |

**JS focus (evaluation criterion):** the code must demonstrate solid modern JavaScript fundamentals. Concretely:

- `async`/`await` for all API calls and async I/O — no raw `.then()` chains or callback nesting.
- ES6+ throughout: `import`/`export` modules, arrow functions, destructuring, spread/rest, template literals, optional chaining (`?.`), nullish coalescing (`??`), `const`/`let` (never `var`).
- Array/object methods over manual loops where they read cleaner (`map`/`filter`/`reduce`/`find`).
- Named exports for services and stores; default export only for Vue single-file components.
- `type: "module"` in every `package.json` so Node runs native ESM (matches Vite's ESM frontend).

---

## 1. Decisions made for you

| Area       | Decision                                                                                | Why                                                                         |
| ---------- | --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| DB access  | `sqlite3` + the `sqlite` promise wrapper, hand-written SQL, plus a tiny migration runner | Every query is genuinely `await`-ed, satisfying the JS-focus criterion end to end. Cost: `sqlite3` drags in an old `node-gyp`/`tar` install-time chain (audit noise, not runtime risk) |
| Migrations | Numbered `.sql` files in `server/src/db/migrations/`, tracked in a `_migrations` table   | Reproducible schema without a heavyweight tool; each file applies in its own transaction |
| Vue        | Vue 3 + Vite + Composition API + `<script setup>`                                       | Fastest dev loop, smallest mental overhead                                  |
| State      | Pinia (one store per entity: `notes`, `tags`, `auth`)                                   | Official, minimal boilerplate, testable in isolation                        |
| Auth       | Email + password (bcrypt), httpOnly session cookie, server-side session table           | Simpler and safer in a browser app than hand-rolled JWT storage             |
| Validation | `zod` schemas at the route boundary, shared shape names with the frontend               | One source of truth for request shape; clean 422 errors                     |
| Routing    | Vue Router with a `requiresAuth` meta guard                                             | Standard                                                                    |
| Tests      | Vitest (units + Vue components), Supertest (API integration against a temp SQLite file) | Both run in one `vitest` command                                            |

---

## 2. Repository layout

Repo root is this directory. `✓` marks what Phase 0 built.

```
.
├── plan.md                      ✓
├── package.json                 ✓ workspaces: client, server
├── eslint.config.js             ✓
├── .nvmrc  .env.example         ✓
├── design/                      ✓ imported Claude Design reference
├── client/
│   ├── src/
│   │   ├── main.js, App.vue     ✓
│   │   ├── router/              ✓
│   │   ├── styles/index.css     ✓ Tailwind v4 + forest tokens
│   │   ├── api/                 ✓ http.js + one module per resource
│   │   ├── stores/              ✓ auth.js notes.js tags.js
│   │   ├── components/          — NoteList.vue NoteEditor.vue TagPicker.vue …
│   │   ├── views/               ✓ HomeView (Phase 0 shell) → LoginView NotesView ArchiveView
│   │   └── composables/         — useSearch, useDebounce
│   └── tests/                   ✓
└── server/
    ├── src/
    │   ├── index.js             ✓ boot only
    │   ├── app.js               ✓ express app (exported for tests)
    │   ├── config.js            ✓ the only reader of process.env
    │   ├── lib/ApiError.js      ✓ the one deliberate error type
    │   ├── middleware/          ✓ error.js  — auth.js validate.js
    │   ├── routes/              ✓ health.js auth.js notes.js tags.js
    │   ├── services/            — business logic, no req/res in here
    │   └── db/                  ✓ connection.js migrate.js migrations/*.sql
    └── tests/                   ✓
```

**Rule:** routes parse and validate → services decide → db layer touches SQL. No SQL in routes, no `req`/`res` in services.

---

## 3. Database schema

```sql
users        (id PK, email UNIQUE, password_hash, display_name, created_at)
sessions     (id PK, user_id FK, expires_at, created_at)
notes        (id PK, user_id FK, title, body,
              color_from, color_to, starred INT, archived INT,
              created_at, updated_at)
tags         (id PK, user_id FK, name, UNIQUE(user_id, name))
note_tags    (note_id FK, tag_id FK, PRIMARY KEY(note_id, tag_id))
```

Rules:

- `PRAGMA foreign_keys = ON` on every connection.
- `PRAGMA journal_mode = WAL`.
- Every user-owned table carries `user_id` — ownership is never inferred through a join alone.
- Timestamps stored as integer epoch ms, UTC.
- Cascade deletes: deleting a user or note removes its `note_tags` rows.
- Indexes: `notes(user_id, archived, updated_at)`, `note_tags(tag_id)`, `sessions(expires_at)`.

---

## 4. API contract

Base: `/api`. JSON in, JSON out. Cookie-authenticated except the auth routes.

```
POST   /auth/register        {email, password, displayName} → 201 {user}
POST   /auth/login           {email, password}              → 200 {user} + Set-Cookie
POST   /auth/logout                                         → 204
GET    /auth/me                                             → 200 {user} | 401

GET    /notes?view=all|starred|archived&tag=&q=&limit=&offset=
POST   /notes                {title, body, tags?[]} → 201
GET    /notes/:id
PATCH  /notes/:id            partial: title body starred archived tags
DELETE /notes/:id                                           → 204

GET    /tags                                                → with note counts
POST   /tags                 {name}
DELETE /tags/:id
```

Rules:

- Plural nouns, no verbs in paths. Nesting only for true containment.
- `PATCH` is partial and idempotent per field; `PUT` is not used.
- Status codes: 200 read, 201 create (+`Location`), 204 empty, 400 malformed, 401 unauthenticated, 403 authenticated-but-not-owner, 404 missing, 409 conflict (duplicate tag name), 422 validation failure, 500 unexpected.
- Every error response is `{ error: { code, message, details? } }` — one shape, always.
- List endpoints return `{ data: [...], meta: { total, limit, offset } }`.
- Filtering, sorting, and paging live in the query string; defaults `limit=50`, `sort=-updated_at`.
- Ownership check happens in the service on every read _and_ write: a note belonging to someone else is a **404**, not a 403 (don't leak existence).
- No breaking changes without a `/api/v2` prefix.

---

## 5. Engineering rules

**Server**

- `app.js` exports the app; `index.js` only calls `listen()` — so tests import the app directly.
- Express 5 forwards rejected promises from async handlers to the error middleware natively, so no `asyncHandler` wrapper and no `try/catch` noise in routes.
- Validate with zod before touching the DB; return 422 with field-level `details`.
- Parameterised statements only — never string-concatenate SQL.
- Multi-step writes (note + tags) run inside a single transaction.
- `helmet`, `cors` (single allowed origin), rate-limit on `/auth/*`.
- Secrets and DB path come from env (`.env` not committed); `.env.example` is.

**Client**

- One thin `http.js` wrapper (base URL, credentials, error normalising). Components never call `fetch` directly.
- Components render; stores own state and API calls; composables hold reusable logic.
- Props down, events up. No cross-store reaching into another store's internals.
- Optimistic updates for star/archive/color; rollback on failure and surface a toast.
- Debounce search input 250 ms; cancel superseded requests.
- No business rules duplicated on the client — the server is the authority; the client may pre-validate for UX only.

**General**

- Conventional commits (`feat:`, `fix:`, `chore:`), one logical change per commit.
- Branch per slice, merge only when its tests pass.
- ESLint + Prettier, run pre-commit; formatting is never a review topic.
- No dead code, no commented-out blocks, no `console.log` in committed code.

**Testing rules**

- Every endpoint gets at least: happy path, validation failure, unauthenticated, wrong-owner.
- API tests run against a fresh temp SQLite file per suite; migrations run in `beforeAll`.
- Services get unit tests for logic branches (ownership, tag dedupe, archive/star interplay).
- Client: store unit tests + component tests for the note list, editor, and tag picker.
- A slice is not done until its tests are green.

---

## 6. How to separate the work (solo)

Work in **vertical slices**, not by layer — each slice ships DB → API → tests → UI so the app is always runnable. Wear one hat at a time inside a slice, in this order: **DB → API → tests → UI → polish**.

**Phase 0 — Foundation (½ day)** — ✅ **done**
Workspaces, ESLint/Prettier, Vite app shell, Express app skeleton, SQLite connection + migration runner, health endpoint, CI script `npm test`.

**Phase 1 — Auth slice** — ✅ **done** (47 tests green; verified end-to-end in the browser)
users + sessions migrations → register/login/logout/me → auth middleware → Supertest coverage → login view + `auth` store + router guard.

**Phase 2 — Notes CRUD slice** — ✅ **done** (112 tests green; verified end-to-end in the browser)
notes migration → list/create/read/patch/delete with ownership → tests → notes store, list panel, editor with autosave (debounced PATCH).

**Phase 3 — Tags slice** — ✅ **done** (164 tests green; verified end-to-end in the browser)
tags + note_tags → tag endpoints, tag attach/detach on notes, counts → tests → tag sidebar, autocomplete picker, `#tag` search dropdown.

**Phase 4 — Views & search** — ✅ **done** (193 tests green; verified end-to-end in the browser)
`view=` and paging shipped in Phase 2. This slice added `q=` search server-side, the search box, the `#tag` dropdown deferred from Phase 3, and search-aware empty states.

**Design reconciliation** — ✅ **done** (234 tests green; verified end-to-end in the browser, 2026-07-26)
A later, more authoritative Claude Design handoff bundle surfaced
(`vue-js-note-management-apps/`), containing `Notes App.dc.html` — a
parameterized component whose own embedded props schema matches the tweak
vocabulary from earlier in this project exactly. Reconciled against it:
- **Forest palette corrected** to the file's exact values (`#059669 → #65a30d`
  with its exact background mesh and blob colors) — the earlier palette was
  invented and wrong.
- **Type scale rebuilt**: `fontScale` only multiplies text sizes in the source
  (icons/spacing/radius are literal px) — replaced the old uniform root
  `font-size` scaling with named exact-px text tokens (`design/config.md`).
- **Layout model kept responsive** (not the source's fixed 1320×743
  scaled-canvas presentation — a deliberate, confirmed departure).
- **Added**: delete confirmation dialog, a manual note-color picker (5 fixed
  swatches, server-validated), a collapsible sidebar with full parity
  (view-segment control, floating "+", relocated search, chip-visibility
  rules), tag delete-from-sidebar, and live `#tag` substring search
  (new `tagQuery=` param, server-side).
- Full detail, exact tokens, and what was deliberately kept different from
  the source: `design/config.md`.

**Phase 5 — Hardening** — ✅ **done** (253 tests green; verified end-to-end in the browser, 2026-07-26)
Rate limiting and helmet/cors lockdown shipped back in Phase 0/2. This slice:
- **Error-shape audit**: `express.json()`'s raw parse/payload-too-large
  errors weren't `ApiError`s, so a malformed request body was leaking as a
  500 instead of a 400 — found live via curl, fixed in `errorHandler`.
- **Index tuning**: the starred-pinned-to-top sort (added this session) had
  no covering index, forcing a temp-b-tree sort on every listing query
  (confirmed via `EXPLAIN QUERY PLAN`). Consolidated three overlapping notes
  indexes into one composite covering index (migration 004).
- **Seed script**: `npm run --workspace server seed` — the same five notes
  as the canonical design source's own `seedNotes()`, covering every view
  out of the box. Idempotent.
- **Single-process deploy**: `createApp()` serves `client/dist` (static +
  SPA fallback) whenever a build is present, so `npm run build && npm start`
  serves the API and the app from one Node process on one port. `/api/*`
  routes are unaffected either way.
- **README**: setup, running dev, testing, deploying — every command in it
  verified to actually run as written.

**Dockerfile** — ✅ **done** (2026-07-26)
Multi-stage build on `node:22-bookworm-slim` (not alpine — `sqlite3` gets a
prebuilt glibc binary instead of needing a compiler toolchain): builds the
client, installs the server's production dependencies only, copies both
into a lean non-root runtime image. `docker build` alone didn't prove it
worked — actually running the built image surfaced a real bug: a `dotenv`
version conflict meant npm nested the server's copy under
`server/node_modules` instead of hoisting it to root, so the container
crashed on boot with `ERR_MODULE_NOT_FOUND` until both `node_modules`
directories were copied. Verified end-to-end after the fix: migrations run
automatically on start, health/register/create-note/list-notes all work
over HTTP, runs as a non-root user, and notes survive a full container
removal + recreation against a named volume (not just a restart).

**Definition of done for any slice**
Migration committed · endpoints match the contract · validation + ownership enforced · tests green · UI reachable from the app · no lint errors · README/plan updated if the contract changed.

**Solo work hygiene**

- Keep a `TODO.md` with only _next_ actions; the plan holds the long view.
- Timebox each slice to a session or two; if it grows, split it.
- Never leave the repo in a non-running state overnight — commit behind a flag instead.

---

## 6. Open items to decide later

- **Per-note gradients** — resolved: confirmed identical to the canonical source's own `GRADIENTS` array, no re-tuning needed (`design/config.md`).
- **`npm audit` noise** — 24 advisories, all install-time (`sqlite3` → `node-gyp` → `tar`) or dev-only (`vite`/`esbuild`, `eslint`). None on the server's production runtime path. Revisit if `sqlite3` ships a modern build chain.
- Deployment target (single VPS vs. Fly/Render) — the app is now
  containerized (see Dockerfile, above) and runs on any of them unchanged;
  which one is still an open choice.
- Attachments/images (would add a `files` table + upload route).
- Full-text search (SQLite FTS5) if `LIKE` gets slow past a few thousand notes.
