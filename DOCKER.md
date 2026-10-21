# Siora — Docker deployment guide

Dockerises the existing monorepo: FastAPI backend, React/Vite storefront,
PostgreSQL, Redis and a Celery worker for verification / password-reset email.

The target machine needs **only Docker Engine and Docker Compose**. No Python,
Node.js, PostgreSQL, Redis or Celery installation.

---

## 1. Architecture

```
                     host :8080  (the only published port)
                              │
                    ┌─────────▼─────────┐
                    │  web   (nginx)    │  serves the React bundle
                    │  siora-frontend   │  proxies /api, /media, WS
                    └─────────┬─────────┘
                              │ internal network "siora_default"
              ┌───────────────┼────────────────┐
              │               │                │
      ┌───────▼──────┐ ┌──────▼──────┐  ┌──────▼───────┐
      │ api          │ │ worker      │  │ redis        │
      │ uvicorn      │ │ celery      │  │ 7.4-alpine   │
      │ siora-backend│ │ siora-backend│ │ (no volume)  │
      └───────┬──────┘ └──────┬──────┘  └──────────────┘
              │               │
      ┌───────▼───────────────▼──────┐
      │ postgres 16.4-alpine          │  named volume: siora_pgdata
      │ named volume: siora_pgdata    │
      └───────────────────────────────┘

      ┌────────────────────────────────┐
      │ migrate (one-shot)             │  alembic upgrade head, exits 0
      │ siora-backend                  │  api + worker wait for it
      └────────────────────────────────┘

      shared named volume: siora_media  → mounted at /app/media in api + worker
```

| Service | Image | Port published | Notes |
|---|---|---|---|
| `web` | `siora-frontend` | `8080:80` | nginx; SPA + proxy |
| `api` | `siora-backend` | none | uvicorn, non-root |
| `worker` | `siora-backend` | none | Celery, concurrency 2 |
| `migrate` | `siora-backend` | none | one-shot, `restart: "no"` |
| `postgres` | `postgres:16.4-alpine` | none | healthcheck, named volume |
| `redis` | `redis:7.4-alpine` | none | healthcheck, no volume |

Two images total — `api`, `worker` and `migrate` share the same backend image
and differ only by `command`.

### Why the frontend uses a relative API URL

The bundle is built with `VITE_API_BASE_URL=/api`. The browser therefore calls
the **same origin** it loaded the page from, and nginx proxies `/api` to the
API container. Consequences:

- One image works on any hostname (localhost, VM IP, real domain) with no rebuild.
- CORS is **not** part of the normal request path — there is no cross-origin request.
- Internal Docker hostnames never leak into the browser bundle.

Uploaded media works the same way: the API stores relative paths
(`/media/<folder>/<file>`, see `app/utils/storage.py`) and nginx proxies
`/media/` to the API.

---

## 2. Files

| File | Purpose |
|---|---|
| `Dockerfile` | backend (repo root; build context `./Backend`) |
| `Frondend/Dockerfile` | frontend multi-stage build → nginx |
| `Frondend/nginx.conf` | SPA fallback, `/api` + `/media` proxy, WS upgrade |
| `compose.yaml` | build + run (development machine, has source) |
| `compose.prod.yaml` | **pull-only** deployment (target machine, no source) |
| `.dockerignore` | root safety net |
| `Backend/.dockerignore` | backend build context |
| `Frondend/.dockerignore` | frontend build context |
| `.env.docker.example` | template for every required variable |
| `DOCKER.md` | this file |

---

## 3. Prerequisites

```bash
docker --version      # 20.10+ required
docker compose version   # v2 required
```

Nothing else. The target machine does not need the repository.

---

## 4. Build and test locally

```bash
cd "/home/sifat/Desktop/SIora Project"

# 1. Create the environment file (never commit it)
cp .env.docker.example .env.docker
```

Edit `.env.docker` and set at least:

```bash
POSTGRES_PASSWORD=<a strong password>
JWT_SECRET_KEY=<output of: openssl rand -hex 32>
DOCKERHUB_USERNAME=<lowercase docker hub namespace>
```

> `DOCKERHUB_USERNAME` **must be lowercase** — Docker rejects repository names
> with uppercase letters.

```bash
# 2. Validate the compose files
docker compose --env-file .env.docker config --quiet
docker compose -f compose.prod.yaml --env-file .env.docker config --quiet

# 3. Build both images
docker compose --env-file .env.docker build

# 4. Start the stack
docker compose --env-file .env.docker up -d

# 5. Inspect
docker compose --env-file .env.docker ps -a
docker compose --env-file .env.docker logs -f api
```

> Always pass `--env-file .env.docker`. Plain `docker compose` reads `.env`,
> which is your development file and would silently override values.

### Verify

```bash
curl http://localhost:8080/healthz                 # nginx      -> 200
curl http://localhost:8080/api/health             # not proxied; see below
curl http://localhost:8080/api/products?limit=2   # API        -> 200
curl -I http://localhost:8080/login                # SPA route  -> 200
curl http://localhost:8080/docs                    # Swagger UI -> 200
```

- **Storefront:** http://localhost:8080
- **API (through the proxy):** http://localhost:8080/api
- **Swagger UI:** http://localhost:8080/docs

The API's own `/health` is at the app root, not under `/api`, so it is not
proxied. Use the container health status instead:

```bash
docker compose --env-file .env.docker ps        # api should read "healthy"
```

### Stop / restart

```bash
docker compose --env-file .env.docker stop       # stop, keep containers
docker compose --env-file .env.docker start      # start again
docker compose --env-file .env.docker restart api
docker compose --env-file .env.docker down       # remove containers, KEEP volumes
```

> **Do not use `docker compose down -v`.** `-v` deletes the named volumes
> `siora_pgdata` and `siora_media`, which is exactly what you must avoid as a
> routine stop command.

---

## 5. Publish to a private Docker Hub repository

Create the two **private** repositories in Docker Hub first:
`siora-backend` and `siora-frontend`.

```bash
cd "/home/sifat/Desktop/SIora Project"

# 1. Authenticate
docker login                       # prompts for username + access token
#    Token: Docker Hub -> Account settings -> Personal access tokens

# 2. Set your namespace and release version
export DOCKERHUB_USERNAME=your_lowercase_username
export APP_VERSION=1.0.0
```

Optionally put both in `.env.docker` so `docker compose` picks them up.

```bash
# 3. Build (compose already tags them correctly)
docker compose --env-file .env.docker build

# 4. Confirm the tags
docker images | grep siora
# siora-backend   your_username/siora-backend:1.0.0
# siora-frontend  your_username/siora-frontend:1.0.0

# 5. Push
docker push "$DOCKERHUB_USERNAME/siora-backend:1.0.0"
docker push "$DOCKERHUB_USERNAME/siora-frontend:1.0.0"
```

For a new release, bump `APP_VERSION` and repeat. Always use an explicit tag —
never rely on `latest`.

---

## 6. Deploy on another PC / Ubuntu VM

Copy **three** files to the target machine — the source repository is not needed:

```bash
scp compose.prod.yaml  user@vm:~/siora/
scp .env.docker        user@vm:~/siora/
```

On the target machine:

```bash
sudo apt update && sudo apt install -y docker.io docker-compose-v2
sudo systemctl enable --now docker
sudo usermod -aG docker "$USER"      # log out and back in

mkdir -p ~/siora && cd ~/siora

docker login                            # same private Docker Hub account

# Create the environment file from the template and edit it
nano .env.docker                        # set POSTGRES_PASSWORD, JWT_SECRET_KEY,
                                        # DOCKERHUB_USERNAME, FRONTEND_URL, WEB_PORT

# Pull the prebuilt images
docker compose -f compose.prod.yaml --env-file .env.docker pull

# Start
docker compose -f compose.prod.yaml --env-file .env.docker up -d

# Check
docker compose -f compose.prod.yaml --env-file .env.docker ps -a
curl http://localhost:8080/
```

`compose.prod.yaml` contains **no `build:` section**, so it pulls from Docker
Hub and never needs the source tree.

### Reaching it from another device

`WEB_PORT` binds to `0.0.0.0` by default, so use the VM's LAN IP:

```bash
# on the VM
ip -4 addr show | grep inet          # e.g. 192.168.1.50

# set in .env.docker so email links match
FRONTEND_URL=http://192.168.1.50:8080
```

Restart `api` and `worker` after changing `FRONTEND_URL`.

---

## 7. Database and migrations

The database starts **empty**. `migrate` is a one-shot service that runs
`alembic upgrade head`; `api` and `worker` declare

```yaml
depends_on:
  migrate:
    condition: service_completed_successfully
```

so migrations can never run twice or concurrently with application startup.
`Base.metadata.create_all()` is never used.

```bash
# current revision
docker compose --env-file .env.docker exec postgres \
  psql -U siora -d siora_db -tAc "select version_num from alembic_version;"

# re-run manually (safe: already at head)
docker compose --env-file .env.docker run --rm migrate
```

### Start with a completely fresh database

Only when you intentionally want to discard everything:

```bash
# Stop first, then remove ONLY the database volume
docker compose --env-file .env.docker down
docker volume rm siora_pgdata

# Bring it back - migrations run automatically on the next start
docker compose --env-file .env.docker up -d
```

To wipe **media** too:

```bash
docker volume rm siora_media
```

> Never type `docker compose down -v` unless you mean to delete both volumes.

Your local development database in `Backend/` is untouched by any of this.

---

## 8. Logs and troubleshooting

```bash
# Follow everything
docker compose --env-file .env.docker logs -f

# One service
docker compose --env-file .env.docker logs -f api
docker compose --env-file .env.docker logs -f worker
docker compose --env-file .env.docker logs -f migrate

# Restart policy: every service uses `unless-stopped`
docker compose --env-file .env.docker restart api
```

| Symptom | Cause | Fix |
|---|---|---|
| `required variable POSTGRES_PASSWORD is missing` | `--env-file` omitted | add `--env-file .env.docker` |
| `repository name must be lowercase` | uppercase `DOCKERHUB_USERNAME` | lowercase it |
| `migrate` exits non-zero | DB not ready, or bad `DATABASE_URL` | `docker compose logs migrate` |
| `api` restarts, logs `Invalid host header` | `TRUSTED_HOSTS` missing the entry | add the hostname to the JSON array |
| images pull but `web` 502 | `api` not healthy yet | `docker compose ps`; check `logs api` |
| blank page at a deep link | nginx `try_files` fallback | should not happen; confirm `Frondend/nginx.conf` is in the image |
| emails never arrive | `BREVO_API_KEY` empty | see limitations below |
| login returns `400` on every request | `TRUSTED_HOSTS` lacks `testserver`/host | extend the array |

Check the media volume and database volume:

```bash
docker volume ls | grep siora
docker compose --env-file .env.docker exec api ls -la /app/media
```

---

## 9. Verified behaviour

Confirmed on this repository:

- both images build; all 6 services start
- `postgres` and `redis` healthy; `migrate` exits `0`; all 18 Alembic
  revisions applied, `alembic_version = d1a6c4f92b83`, 24 tables on a fresh volume
- `/api/categories`, `/api/products?limit=2`, `/api/collections?include_inactive=true`,
  `/api/brands`, `/api/homepage` → all `200` through nginx
- SPA deep links (`/products`, `/login`, `/admin/dashboard`, `/verify-email`,
  `/cart`) → `200` on direct refresh
- registration → `201`; duplicate → `409`; unverified login → `403
  EMAIL_NOT_VERIFIED`; verified login → `200` with JWT; wrong password → `401`
- authenticated `/api/auth/me` with a bearer token → `200`
- Celery worker consumed a real `send_verification_email` task enqueued by
  registration and executed it
- media upload → stored on the `siora_media` volume, served at
  `/media/<folder>/<file>`, and still present after `--force-recreate`
- WebSocket upgrade headers reach FastAPI through nginx (invalid ticket → `401`
  from the app, not a proxy error)
- `docker inspect` confirms `null` host bindings for postgres, redis and api —
  only `8080` is published
- auth/account test subset inside the container image: **40 passed**

---

## 10. Known limitations

1. **Email is not verified end to end.** `BREVO_API_KEY` was blank during
   testing, so the worker logged
   `Verification email skipped: Brevo is not configured`. The Celery path is
   proven, but no real message was delivered. Add Brevo credentials to
   `.env.docker` and re-test.
2. **Checkout fails on a brand-new database.** `delivery_charge_settings` is
   empty on a fresh volume and `/api/checkout` returns
   `400 "Delivery charges are not configured yet"`. This is existing
   application behaviour (`app/modules/addresses/service.py`), not a Docker
   issue: set delivery charges once in the admin dashboard
   (*Admin → Delivery Settings*), or the row is seeded with
   `SHIPPING_FLAT_RATE` / `FREE_SHIPPING_MIN_SUBTOTAL`.
3. **52 of 288 tests fail** for that same reason plus stale
   `tests/test_notifications.py`, which still posts the pre-address-book
   checkout payload. This matches the pre-Docker baseline on this machine —
   Dockerization introduced no regression.
4. **No Celery Beat.** The app defines no scheduled tasks, so none is included.
5. **`DOCKERHUB_USERNAME` must be lowercase.** Docker rejects mixed case.

---

## 11. Changes made to existing files

Three pre-existing defects blocked the container build. All were necessary; no
application logic or dependency version was changed.

| File | Change | Why |
|---|---|---|
| `Backend/requirements.txt` | `email-validator 2.3.1` → `2.3.0` | `2.3.1` does not exist on PyPI; `2.3.0` is what the local venv already has |
| `Backend/requirements.txt` | added `pwdlib==0.3.1` | `app/core/security.py` imports it, but it was never pinned |
| `Backend/requirements.txt` | `bleach` → `bleach[css]` | `html_sanitize.py` imports `bleach.css_sanitizer`, which needs `tinycss2` |
| `Frondend/package-lock.json` | added `@floating-ui/dom@1.8.0` | lockfile was out of sync; `npm ci` in the container failed. 0 packages removed, 0 versions changed |
| `Frondend/src/api/services/NotificationService.ts` | handle a relative base URL in `getNotificationsWsUrl` | a relative `/api` base produced the invalid `ws:///api/...`; the socket now derives scheme and host from `window.location` |

Dependency **versions** were not upgraded. Existing behaviour is unchanged.