# Noted?

A multi-user note-taking app — notes with starring, archiving, tags, and
search. Vue 3 (Composition API + Pinia) on the frontend, Express 5 on the
backend, SQLite for storage. Everything in plain JavaScript (ES6+,
`async`/`await`), no TypeScript.

## Stack

- **Client**: Vue 3, Pinia, Vue Router, Tailwind CSS v4, Vite.
- **Server**: Express 5, `sqlite`/`sqlite3` (WAL mode), Zod validation,
  bcrypt + signed session cookies for auth, `express-rate-limit`, `helmet`.
- **Tests**: Vitest (+ Vue Test Utils on the client, Supertest on the server).

See [`plan.md`](plan.md) for the full build plan and phase history, and
[`design/config.md`](design/config.md) for exact design tokens and where this
app deliberately differs from its design source.

## Prerequisites

- Node 22+ (see `engines` in `package.json`)
- npm (this repo is an npm workspaces monorepo — `client/` and `server/`)

## Setup

```bash
npm install
cp .env.example .env
```

Open `.env` and set at least `SESSION_SECRET` to a real random value:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

The defaults for everything else (`PORT`, `DATABASE_PATH`, `CLIENT_ORIGIN`,
`SESSION_TTL_DAYS`) work as-is for local development. See the comments in
`.env.example` for what each one does.

Then bring the database up to date:

```bash
npm run migrate
```

Optionally, seed a demo account with some sample notes (starred, archived,
and tagged, so every view has something in it):

```bash
npm run --workspace server seed
```

This creates `demo@noted.app` / `demo12345`. Safe to re-run — it's a no-op
if that account already exists.

## Running it

```bash
npm run dev
```

Starts the Vite dev server (`http://localhost:5173`, with hot reload) and
the API (`http://localhost:3000`) together. The client's dev server proxies
`/api/*` to the backend, so requests are same-origin locally and cookies just
work without any CORS configuration.

Register a new account from the sign-up screen, or log in with the seeded
demo account above.

## Testing

```bash
npm test
```

Runs both workspaces' Vitest suites. Each server test file gets its own
throwaway temp SQLite database (see `server/tests/setup.js`), so tests never
touch the file configured in `.env`.

```bash
npm run lint
```

ESLint (flat config) across both workspaces; Prettier handles all formatting
separately (`npm run format`), so lint never argues about style.

## Deploying

```bash
npm run build
npm start --workspace server
```

`npm run build` builds the client into `client/dist`. Once that exists, the
server serves it directly — static assets, plus an SPA fallback so
client-side routes work on a hard refresh — alongside the API, from a single
Node process on one port. No separate static host or reverse proxy needed.
Set `CLIENT_ORIGIN` to wherever the app is actually served from if it's not
`localhost` (used for the CORS allow-list; harmless to leave as-is when the
client and API share an origin, which they do in this single-process setup).

### Docker

```bash
docker build -t noted .
docker run -d --name noted -p 3000:3000 \
  -e SESSION_SECRET="$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")" \
  -v noted-data:/app/server/data \
  noted
```

Multi-stage build: installs and builds the client, installs the server's
production dependencies only, then copies just the built client and the
server into a lean runtime image running as a non-root user. Migrations run
automatically on container start, same as `npm start`. `SESSION_SECRET` has
no safe default in production — always set it explicitly. The named volume
(`-v noted-data:/app/server/data`) is what makes notes survive a container
restart or recreation; without it, removing the container deletes the
SQLite file with it.

Set `CLIENT_ORIGIN` (and `PORT` if you're not mapping to 3000) with more
`-e` flags the same way. See `.env.example` for the full list of variables
the server reads.

## Project structure

```
client/     Vue 3 SPA (Pinia stores, components, views)
server/     Express API (routes → services → SQLite, migrations in
            server/src/db/migrations/, numbered and applied in order)
Dockerfile  Multi-stage build for the single-process deploy described above
plan.md     Build plan, phase-by-phase status, and open decisions
design/     Design-fidelity notes against the canonical Claude Design source
```

## Development process

This app was built with Claude Code end to end. A few representative examples
of how that actually went — not just "asked AI, pasted output," but a real
prompt → output → verify → fix loop each time:

**1. Chasing pixel-fidelity against the design source**

> Prompt: *"now second panel (before collapse), compare it with claude
> design, still very different"*

Rather than eyeballing a screenshot and guessing, the AI re-read the
canonical design file's actual style-computation logic (`cardStyle`,
`hoverStyle`, `noteExcerptStyle` in `Notes App.dc.html`) and diffed it
against `NoteList.vue`. It found several concrete mismatches: note cards
were missing their translucent border and tinted shadow entirely, the
selected card used a flat fill instead of the source's 135° gradient, hover
had no lift, and the excerpt text clamped to two lines instead of one.

*Verification*: full Vitest suite, lint, build, then confirmed live in the
browser via `getComputedStyle` — checking the actual rendered
`box-shadow`/`background` values against the source's formula, not just a
visual glance (an earlier screenshot tool in this session had proven
unreliable, so numeric verification became the standard).

*Why these changes*: the goal was pixel fidelity to a specific design
source, not a stylistic judgment call — so "looks close enough" wasn't an
acceptable bar; the fix had to match the source's own computed values
exactly.

**2. Distinguishing "fix a bug" from "go beyond spec"**

> Prompt: *"Make overall background and shadow stronger"*

Instead of just cranking up some opacity values, the AI investigated first
and found that the design source's three blurred background "blobs" — a
real visual layer defined in the source — had never actually been
implemented in the app at all. It restored those first (a genuine missing
feature, not a taste call), then *separately* boosted blob opacity ~25% and
the shadow tokens beyond the source's exact numbers, since the request was
explicitly for *more* than the source shows.

*Verification*: before/after screenshots, `getComputedStyle` checks on the
CSS custom properties, full test/lint/build.

*Why these changes*: it mattered to keep "restore what the design actually
specifies" separate from "deliberately exceed it" — the first is a fidelity
fix, the second is a taste decision that needed to be written down
(`design/config.md`) so a future pass wouldn't mistake it for a bug and
"correct" it back to the source's original, weaker values.

**3. Not trusting a Dockerfile just because it builds**

> Prompt: *"Build the Dockerfile"*

The AI wrote a standard multi-stage Dockerfile and it built without errors.
It then actually ran the container instead of stopping there — which
crashed on startup with `ERR_MODULE_NOT_FOUND` for `dotenv`. The image
"succeeding" at `docker build` had said nothing about whether it could
actually boot.

*Verification/fix*: traced it to a `dotenv` version conflict that made npm
nest the server's real dependency under `server/node_modules` instead of
hoisting it to the root — the Dockerfile only copied root `node_modules`
into the runtime stage. Fixed by copying both. Then re-verified for real:
health check, register, create a note, list notes, confirmed it runs as a
non-root user, and confirmed notes survive a *full container removal and
recreation* against a named volume (not just a restart, which would have
passed even with data sitting on an ephemeral layer).

*Why these changes*: "the build succeeded" and "the app works" are
different claims — treating the first as proof of the second is exactly the
kind of AI-generated-code mistake worth catching before calling it done.
