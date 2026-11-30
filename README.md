# The Big Three — anime detail site (Nginx Docker image)

A static, fan-made guide to the Big Three of shōnen: **Bleach**, **Naruto** and **One Piece**.
Each series gets key art, a short overview, runtime details, and profiles of **15 main characters**
(45 in total) with official portraits, roles and descriptions. Plain HTML/CSS/JS served by
**Nginx** inside a small, unprivileged Docker image — no Node runtime, no database, nothing to
configure at boot.

## What's new in 2.0

- **Favourites** — star any character; the selection is stored in `localStorage`, gets its own
  filter pill with a live count, and survives a reload.
- **Shareable profiles** — opening a character updates the URL (`#/bleach/ichigo-kurosaki`), so a
  profile can be bookmarked, deep-linked or sent to someone. “Copy link” uses the Web Share API
  where available and the clipboard otherwise.
- **Surprise me** — a random-character button that opens any of the 45 profiles.
- **Timeline** — a nine-milestone “Big Three era” section from the 1997 One Piece debut to the
  2023 live-action release.
- **Faster search** — debounced input, `/` focuses the search box, `Esc` clears it, and the empty
  state explains why nothing matched.
- **Version badge** — the footer shows the running release; the image carries the same version in
  its OCI labels.

```
.
├── Dockerfile            # nginx-unprivileged:1.27-alpine, port 8080, precompressed assets
├── nginx.conf            # gzip_static, cache policy, CSP + security headers, /healthz
├── docker-compose.yml    # hardened local run on http://localhost:8080
├── package.json          # dev-only tooling (sharp) for the image pipeline
├── site/                 # exactly what gets copied into the image
│   ├── index.html · styles.css · app.js
│   ├── data.json         # series + 45 character profiles (generated)
│   └── images/           # 51 WebP files, ~1.2 MB total
└── scripts/
    ├── fetch-images.mjs    # pull art + metadata from AniList → data.json + cache
    ├── optimize-images.mjs # resize/convert originals to WebP
    └── publish.sh          # build, tag, (multi-arch) push to Docker Hub
```

## Characters covered

| Bleach | Naruto | One Piece |
| --- | --- | --- |
| Ichigo, Rukia, Orihime, Uryū, Chad, Renji, Byakuya, Kenpachi, Hitsugaya, Yoruichi, Urahara, Gin, Ulquiorra, Grimmjow, Aizen | Naruto, Sasuke, Sakura, Kakashi, Itachi, Jiraiya, Tsunade, Orochimaru, Minato, Gaara, Hinata, Shikamaru, Hashirama, Madara, Rock Lee | Luffy, Zoro, Nami, Sanji, Usopp, Chopper, Robin, Franky, Brook, Ace, Law, Doflamingo, Whitebeard, Shanks, Blackbeard |

## Run it locally

### Docker Compose (hardened, recommended)

```bash
docker compose up --build -d
```

Open <http://localhost:8080>. Stop with `docker compose down`.

The compose service mirrors the production settings used below: read-only root filesystem,
`cap_drop: ALL`, `no-new-privileges`, tmpfs for the Nginx cache and `/tmp`.

### Plain Docker

```bash
docker build -t big3-anime:latest .
docker run -d --name big3 -p 8080:8080 big3-anime:latest
```

Or the hardened form the image is designed for:

```bash
docker run -d --name big3 -p 8080:8080 \
  --read-only --tmpfs /var/cache/nginx --tmpfs /tmp \
  --cap-drop ALL --security-opt no-new-privileges \
  big3-anime:latest
```

Health check: `curl http://localhost:8080/healthz` returns `ok`, and
`docker inspect --format '{{.State.Health.Status}}' big3` should report `healthy`.

### Without Docker

```bash
cd site && python -m http.server 8080
```

## Production characteristics of the image

| Concern | How it is handled |
| --- | --- |
| Privileges | `nginxinc/nginx-unprivileged` base, runs as uid 101, listens on **8080** (never root, never port 80) |
| Attack surface | Static files only — no shell tooling, app server or package manager in the final layer; `server_tokens off` |
| Immutable runtime | Works with `--read-only` plus tmpfs for `/var/cache/nginx` and `/tmp` |
| Transport/CPU | `gzip_static` serves `.gz` copies built once at image build time; dynamic gzip as fallback |
| Caching | HTML `no-cache`; CSS/JS/JSON `max-age=604800` behind `?v=<release>` asset URLs, so a new image is picked up at once; images `max-age=604800` |
| Security headers | CSP (no inline scripts), `nosniff`, `SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy`, COOP |
| Methods | `limit_except GET HEAD` — writes are rejected |
| Health | `HEALTHCHECK` on `/healthz`; `STOPSIGNAL SIGQUIT` for graceful shutdown |
| Metadata | OCI labels (`version`, `revision`, `source`, `licenses`) passed as build args |
| Size | 78 MB uncompressed, ~1.2 MB of it assets; `linux/amd64` and `linux/arm64` via buildx |
| Provenance | Reproducible asset pipeline (`npm run images`) with a checked-in manifest |

## Regenerating the data and images

All art and metadata comes from the public [AniList GraphQL API](https://anilist.co).
Only needed when you change the character list:

```bash
npm install      # sharp, dev-only
npm run images   # fetch originals → .cache, then write site/images/*.webp + data.json
```

- Portraits are capped at 480 px wide (AniList only publishes ~230 px character images),
  series covers at 640 px, banners at 1600 px, WebP quality 78 — 6.0 MB of originals become
  ~1.05 MB (82% smaller).
- Character names, roles and descriptions are curated in `scripts/fetch-images.mjs`; edit them
  there, not in the generated `data.json`. A character missing from the anime's cast list is
  looked up directly by name and reported as `lookup`; anything that still cannot be resolved is
  logged as `FALLBACK` and the script exits non-zero so a wrong portrait can't ship silently.
- `.cache/` and `node_modules/` are excluded from the Docker build context and from git, so the
  image only ever contains final WebP files.

## Publish to Docker Hub

```bash
# 1. Access token: https://hub.docker.com/settings/security  (use it as the password)
docker login -u YOURNAME

# 2. Build + tag
docker build --build-arg VERSION=2.0.0 --build-arg REVISION=$(git rev-parse --short HEAD) \
  -t YOURNAME/big3-anime:2.0.0 -t YOURNAME/big3-anime:latest .

# 3. Push
docker push YOURNAME/big3-anime:2.0.0
docker push YOURNAME/big3-anime:latest
```

Or use the helper (adds a date tag and revision automatically):

```bash
DOCKERHUB_USER=YOURNAME TAG=2.0.0 ./scripts/publish.sh
DOCKERHUB_USER=YOURNAME TAG=2.0.0 MULTIARCH=1 ./scripts/publish.sh  # amd64 + arm64
```

### Updating the image later

```bash
npm run images                        # only if characters/art changed
docker compose build && docker compose up -d
DOCKERHUB_USER=YOURNAME TAG=2.1.0 ./scripts/publish.sh
```

`latest` moves to the new build while each version tag stays pullable. Consumers:

```bash
docker pull YOURNAME/big3-anime:latest
docker rm -f big3
docker run -d --name big3 -p 8080:8080 --read-only --tmpfs /var/cache/nginx --tmpfs /tmp \
  --cap-drop ALL --security-opt no-new-privileges YOURNAME/big3-anime:latest
```

### Optional: CI builds

Add `DOCKERHUB_USERNAME` / `DOCKERHUB_TOKEN` repository secrets, then
`.github/workflows/docker.yml`:

```yaml
name: docker
on:
  push:
    branches: [main]
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: docker/setup-buildx-action@v3
      - uses: docker/login-action@v3
        with:
          username: ${{ secrets.DOCKERHUB_USERNAME }}
          password: ${{ secrets.DOCKERHUB_TOKEN }}
      - uses: docker/build-push-action@v6
        with:
          context: .
          platforms: linux/amd64,linux/arm64
          push: true
          build-args: |
            VERSION=${{ github.ref_name }}
            REVISION=${{ github.sha }}
          tags: ${{ secrets.DOCKERHUB_USERNAME }}/big3-anime:latest
```

## Notes

- Images, characters and trademarks belong to their original creators and rights holders
  (Tite Kubo / Shueisha, Masashi Kishimoto / Shueisha, Eiichiro Oda / Shueisha). This is a
  non-commercial fan project for learning and demonstration; do not sell the image.
- Character imagery from AniList is published at roughly 230 px wide, so portraits are
  slightly upscaled on large displays — that is a source limitation, not a build setting.
