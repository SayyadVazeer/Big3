#!/usr/bin/env bash
# Build and push the Big Three image to Docker Hub.
#
#   DOCKERHUB_USER=yourname ./scripts/publish.sh              # :latest + date tag
#   DOCKERHUB_USER=yourname TAG=1.2.0 ./scripts/publish.sh    # explicit version
#   DOCKERHUB_USER=yourname MULTIARCH=1 ./scripts/publish.sh  # amd64 + arm64
#
# Requires: docker login  (run once, with a Docker Hub access token as password)
set -euo pipefail

: "${DOCKERHUB_USER:?Set DOCKERHUB_USER to your Docker Hub username}"

IMAGE="${DOCKERHUB_USER}/big3-anime"
TAG="${TAG:-$(date +%Y%m%d-%H%M)}"
REVISION="$(git rev-parse --short HEAD 2>/dev/null || echo local)"

cd "$(dirname "$0")/.."

COMMON=(
  --build-arg "VERSION=${TAG}"
  --build-arg "REVISION=${REVISION}"
  -t "${IMAGE}:${TAG}"
  -t "${IMAGE}:latest"
)

if [ "${MULTIARCH:-0}" = "1" ]; then
  echo "==> Building and pushing multi-arch ${IMAGE}:${TAG} (linux/amd64, linux/arm64)"
  docker buildx build --platform linux/amd64,linux/arm64 "${COMMON[@]}" --push .
else
  echo "==> Building ${IMAGE}:${TAG} (linux/amd64)"
  docker build "${COMMON[@]}" .

  echo "==> Pushing ${IMAGE}:${TAG}"
  docker push "${IMAGE}:${TAG}"

  echo "==> Pushing ${IMAGE}:latest"
  docker push "${IMAGE}:latest"
fi

echo
echo "Done. Run it anywhere with:"
echo "  docker run -d -p 8080:8080 --name big3 ${IMAGE}:latest"
echo "Hardened (read-only) run:"
echo "  docker run -d -p 8080:8080 --name big3 --read-only --tmpfs /var/cache/nginx --tmpfs /tmp \\"
echo "    --cap-drop ALL --security-opt no-new-privileges ${IMAGE}:latest"
