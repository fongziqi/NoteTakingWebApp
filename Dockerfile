# syntax=docker/dockerfile:1

# Single-process deploy: one Express server serves the API and the built
# Vue app (see server/src/app.js and README.md "Deploying"). Debian-based
# (not alpine) so `sqlite3` gets a prebuilt glibc binary instead of needing
# a compiler toolchain in the image.

ARG NODE_IMAGE=node:22-bookworm-slim

# ---- build: full workspace install + client build -------------------------
FROM ${NODE_IMAGE} AS build
WORKDIR /app

COPY package.json package-lock.json ./
COPY client/package.json ./client/package.json
COPY server/package.json ./server/package.json
RUN npm ci

COPY client ./client
COPY server ./server
RUN npm run build --workspace client

# ---- prod-deps: server's production dependencies only ---------------------
# npm needs every workspace's package.json on disk to resolve the lockfile
# against root package.json's "workspaces" list, even though only server's
# deps end up installed here — client/package.json missing silently broke
# workspace resolution and dropped real server dependencies (found by
# actually running the built image, not just building it).
FROM ${NODE_IMAGE} AS prod-deps
WORKDIR /app

COPY package.json package-lock.json ./
COPY client/package.json ./client/package.json
COPY server/package.json ./server/package.json
RUN npm ci --omit=dev --workspace server

# ---- runtime ----------------------------------------------------------------
FROM ${NODE_IMAGE} AS runtime
ENV NODE_ENV=production \
    PORT=3000 \
    DATABASE_PATH=./data/noted.db \
    CLIENT_DIST_PATH=../client/dist
WORKDIR /app

RUN groupadd --system noted && useradd --system --gid noted --uid 1001 noted

COPY package.json ./
COPY --from=prod-deps /app/node_modules ./node_modules
# A dotenv version conflict (a transitive, optional dev-tool dependency vs.
# server's own direct dependency) means npm can't hoist server's dotenv to
# root — it nests it under server/node_modules instead. Confirmed by
# actually running the built image and hitting ERR_MODULE_NOT_FOUND, not by
# inspection alone; root node_modules alone is not sufficient here.
COPY --from=prod-deps /app/server/node_modules ./server/node_modules
COPY server ./server
COPY --from=build /app/client/dist ./client/dist

# SESSION_SECRET has no safe default in production — the server refuses
# nothing today, so this is a reminder, not an enforced check; set it with
# `docker run -e SESSION_SECRET=...` (see README.md).
#
# No VOLUME instruction here on purpose: Railway rejects it at build time
# ("use Railway Volumes instead"), and it's not needed for correctness —
# whatever actually gets mounted at /app/server/data at runtime (a `docker
# run -v`, a Railway Volume, whatever) works the same either way. VOLUME
# would only matter for `docker run` with no external mount specified at
# all, which isn't how this image is meant to be run in production.
RUN mkdir -p /app/server/data && chown -R noted:noted /app/server/data

COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

EXPOSE 3000

# No static USER directive: the container starts as root so the entrypoint
# can fix ownership of whatever got mounted at /app/server/data at runtime
# (see docker-entrypoint.sh), then it drops to the unprivileged `noted`
# user itself before actually running the app. A real Railway Volume bind
# mount hit exactly this — SQLITE_CANTOPEN, errno 14 — because the mount's
# root-owned directory shadowed the build-time chown above.
ENTRYPOINT ["docker-entrypoint.sh"]
