#!/bin/sh
# Runs as root (the container's actual starting user — see Dockerfile, no
# USER directive anymore) so it can fix ownership of whatever got mounted
# at /app/server/data, THEN drops to the unprivileged `noted` user to
# actually run the app. This has to happen at container start, not image
# build time: an external volume mounted at that path (a Railway Volume, a
# `docker run -v` bind mount) replaces the directory's on-disk ownership
# with whatever the mount itself has — usually root:root — which is why a
# build-time `chown` alone isn't enough once something is actually mounted
# there.
set -e

chown -R noted:noted /app/server/data

exec su noted -s /bin/sh -c "exec node server/src/index.js"
