# syntax=docker/dockerfile:1
#
# Production image: unprivileged Nginx serving prebuilt static assets.
# The site is fully static (WebP art, CSS, JS, JSON), so there is no build
# stage, no runtime, and no package manager in the final image.
FROM nginxinc/nginx-unprivileged:1.27-alpine

ARG VERSION=2.0.0
ARG REVISION=local

LABEL org.opencontainers.image.title="big3-anime" \
      org.opencontainers.image.description="Big Three anime guide — Bleach, Naruto and One Piece, with 45 character profiles, favourites and shareable profiles" \
      org.opencontainers.image.version="${VERSION}" \
      org.opencontainers.image.revision="${REVISION}" \
      org.opencontainers.image.licenses="MIT" \
      org.opencontainers.image.source="https://github.com/your-user/big3-anime"

# The base image sets USER 101, so take root explicitly for the asset step.
USER root

# Server config (listens on 8080, unprivileged port).
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Static site.
COPY site/ /usr/share/nginx/html/

# Precompress text assets so nginx can serve them with gzip_static (no CPU per
# request). Runs as root here only because the base image's html directory is
# root-owned; the final image runs as uid 101.
RUN find /usr/share/nginx/html -type f \
      \( -name '*.html' -o -name '*.css' -o -name '*.js' -o -name '*.json' \) \
      -exec gzip -9 -k {} \; \
    && find /usr/share/nginx/html -type f -name '*.gz' -exec chmod 644 {} \; \
    && chown -R 101:101 /usr/share/nginx/html

# Drop privileges for everything that follows, and for the running container.
USER 101

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1

# Graceful shutdown on `docker stop`.
STOPSIGNAL SIGQUIT

CMD ["nginx", "-g", "daemon off;"]
