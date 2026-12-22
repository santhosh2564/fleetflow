# FleetFlow — Development Setup Guide

Step-by-step instructions to install, configure, run, and verify FleetFlow locally.

> **Current repo status:** Sprint 1–3 are implemented: authentication & RBAC, Customer/Driver/Admin workspaces, atomic ride acceptance, lifecycle audit history, idempotent booking, and 72 Vitest/Supertest tests are all in place.

---

## 1. Prerequisites

| Tool | Minimum Version | Notes |
| :--- | :--- | :--- |
| **Node.js** | 22+ | Developed and verified with Node `v26.8.1`. |
| **npm** | 10+ | Developed with npm `v12.2.0`. |
| **PostgreSQL** | 15+ | Local install, managed database, or Docker Desktop with [docker-compose.yml](../docker-compose.yml). |
| **Git** | Any recent | Version control. |
| **VS Code** *(recommended)* | Latest | Pre-configured via `.vscode/settings.json` and `.vscode/extensions.json`. |

---

## 2. Installation

`frontend/` and `backend/` maintain **independent** `package.json`, `package-lock.json`, and `node_modules/` directories (no hoisted workspace dependencies).

From the `fleetflow/` directory:

```bash
npm run install:all
```

Or install each application separately:

```bash
cd frontend && npm install
cd ../backend && npm install
```

> **npm 12 note:** npm 12 may display an `install-scripts` notice for `esbuild`, `prisma`, `@prisma/client`, `@prisma/engines`, and `bcrypt`. In testing on Windows Node 26, `tsx`, `prisma generate`, and `bcrypt` all worked with their prebuilt binaries. Review with `npm install-scripts ls` inside `backend/` if needed.

> **Vulnerability note:** `npm` reports 4 high-severity advisories inside `prisma@6.19.3`'s dev-dependency tree. Do **not** run `npm audit fix --force`, which would jump to Prisma 8 RC and break the Prisma 6 schema setup.

---

## 3. Environment Configuration

Copy both example files without committing real `.env` files (`.gitignore` excludes `.env` and `.env.*` while keeping `.env.example` tracked):

**Bash / macOS / Linux:**

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

**PowerShell (Windows):**

```powershell
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
```

### Generate a Local `JWT_SECRET`

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

Paste the generated value into `backend/.env` as `JWT_SECRET`.

### Backend Variables (`backend/.env`)

Validated on startup via Zod in [backend/src/config/env.ts](../backend/src/config/env.ts). Missing or invalid required values abort startup with a clear error message.

| Variable | Required | Dev Default | Example / Notes |
| :--- | :--- | :--- | :--- |
| `DATABASE_URL` | **Yes** | *(none)* | `postgresql://postgres:postgres@localhost:5432/fleetflow?schema=public` (use Neon **pooled** URL in production). |
| `DIRECT_URL` | **Yes** (Prisma CLI) | *(none)* | `postgresql://postgres:postgres@localhost:5432/fleetflow?schema=public` (use Neon **direct** unpooled URL in production). |
| `JWT_SECRET` | **Yes** | *(none)* | Random string, minimum 32 characters (placeholders rejected in `production`). |
| `JWT_EXPIRES_IN` | No | `1h` | `<number><s\|m\|h\|d>`, e.g., `15m`, `1h`, `24h`. |
| `PORT` | No | `4000` | Express server port (`1–65535`). |
| `CLIENT_URL` | **Yes in prod** | `http://localhost:5173` | Comma-separated allowed CORS origins; no trailing `/` or `*`. |
| `NODE_ENV` | No | `development` | `development` \| `test` \| `production`. |
| `JSON_BODY_LIMIT` | No | `100kb` | Express JSON/urlencoded payload cap. |
| `TRUST_PROXY` | No | `false` | Set `true` behind Render, Railway, or Nginx reverse proxies. |
| `DEMO_USER_PASSWORD` | Prod seed only | Dev fallback | Min 8 chars; overrides the dev-only fallback in `prisma/seed.ts`. |
| `BCRYPT_SALT_ROUNDS` | No | `10` | Integer `10–14` used by `npm run db:seed`. |
| `SEED_SAMPLE_RIDES` | No | `false` in prod | Set `true` to seed sample rides when `NODE_ENV=production`. |

### Frontend Variables (`frontend/.env`)

Validated via Zod in [frontend/src/lib/env.ts](../frontend/src/lib/env.ts). Vite uses `envPrefix: 'VITE_'`, so backend secrets are **never** exposed to browser bundles.

| Variable | Required | Dev Default | Example / Notes |
| :--- | :--- | :--- | :--- |
| `VITE_API_URL` | No | `/api` | Use `http://localhost:4000/api` or `/api` (Vite dev proxy to `:4000`). Set full HTTPS URL in split-domain prod deploys. |

---

## 4. Database Setup

### Option A — Local PostgreSQL via Docker Compose

1. Start **Docker Desktop** (wait until the Linux engine is running).
2. From `fleetflow/`, start PostgreSQL 16:

```bash
docker compose up -d
```

Default local dev container settings from [docker-compose.yml](../docker-compose.yml):
- Host / Port: `localhost:5432`
- User / Password / DB: `postgres` / `postgres` / `fleetflow` (overridable via `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `POSTGRES_PORT`)
- Persistent named volume: `fleetflow_pgdata`

Verify the container is healthy:

```bash
docker compose ps
```

### Option B — Existing Local or Cloud PostgreSQL

Create a database named `fleetflow` (or use a managed PostgreSQL instance) and set `DATABASE_URL` in `backend/.env`.

### Verify Connectivity

From `fleetflow/`:

```bash
npm run db:check
```

This runs `SELECT 1` and reports which core tables (`users`, `rides`, `ride_status_history`) currently exist in `public`.

---

## 5. Migration Commands

Run from `fleetflow/` (or directly inside `backend/`):

| Command | Underlying Prisma Command | When to Use |
| :--- | :--- | :--- |
| `npm run db:validate` | `prisma validate` | Validate `prisma/schema.prisma` syntax (no DB connection required). |
| `npm run db:generate` | `prisma generate` | Regenerate Prisma Client after schema changes. |
| `npm run db:deploy` | `prisma migrate deploy` | **Recommended** to apply the committed initial migration (includes custom SQL `CHECK` constraints and partial/expression unique indexes) in dev, CI, or production. |
| `npm run db:migrate` | `prisma migrate dev` | Development only, when authoring **new** schema migrations. |
| `npm run db:studio` | `prisma studio` | Browse/inspect database rows visually in the browser. |

> **Important:** Never run `prisma migrate reset` or `prisma db push` against production databases. `prisma db push` omits the custom SQL `CHECK` constraints and partial unique indexes defined in [migration.sql](../backend/prisma/migrations/20261221114500_init/migration.sql).

---

## 6. Seed Commands

Run the idempotent seed script after applying migrations:

```bash
npm run db:seed
```

To verify idempotency, run `npm run db:seed` a second time — it skips existing users (updating only `name`/`role`, preserving existing password hashes) and skips existing sample rides without creating duplicates.

### Seeded Demo Accounts (Non-Production)

| Name | Email | Role |
| :--- | :--- | :--- |
| Demo Customer | `customer@fleetflow.demo` | `CUSTOMER` |
| Demo Driver | `driver@fleetflow.demo` | `DRIVER` |
| Demo Administrator | `admin@fleetflow.demo` | `ADMIN` |

- Passwords are stored strictly as uniquely salted `bcrypt` hashes (never plaintext).
- Supply `DEMO_USER_PASSWORD` in `backend/.env` to set a custom password (**required** if `NODE_ENV=production`).
- When `NODE_ENV !== 'production'` and `DEMO_USER_PASSWORD` is unset, `seed.ts` falls back to its documented dev-only default password (never logged to stdout).
- Four sample rides (`REQUESTED`, `ACCEPTED`, `COMPLETED`, `CANCELLED`) with deterministic UUIDs and ordered `ride_status_history` rows are seeded in development (opt-in via `SEED_SAMPLE_RIDES=true` in production).

---

## 7. Backend Startup

From `fleetflow/`:

```bash
# Development (hot reload via tsx watch on http://localhost:4000)
npm run dev:backend

# Production build & start
npm run build:backend
npm --prefix backend start
```

Verify the backend health endpoint (requires PostgreSQL to be reachable):

```bash
curl http://localhost:4000/api/health
```

Expected responses:
- **Healthy (`200 OK`):** `{ "success": true, "message": "FleetFlow API is running" }`
- **Database unreachable (`503 Service Unavailable`):** `{ "success": false, "error": { "code": "DATABASE_UNAVAILABLE", ... } }`

---

## 8. Frontend Startup

From `fleetflow/`:

```bash
# Development (Vite dev server on http://localhost:5173, proxies /api -> :4000)
npm run dev:frontend

# Production build & local preview (http://localhost:4173)
npm run build:frontend
npm --prefix frontend run preview
```

### Run Both Applications Together

```bash
npm run dev
```

Uses [scripts/dev.mjs](../scripts/dev.mjs) (zero root dependencies) to run both dev servers with `[backend]` / `[frontend]` prefixed logs and clean process shutdown.

### Current Frontend Routes

| Path | Description |
| :--- | :--- |
| `/` | Public landing page and workspace entry |
| `/login` | Sign-in page for Customer, Driver, and Admin roles |
| `/ui-kit` | Interactive showcase of reusable UI components and `/api/health` ping |
| `/customer`, `/customer/book`, `/customer/bookings`, `/customer/bookings/:id` | Customer dashboard, ride booking, bookings list, and ride detail |
| `/driver`, `/driver/available`, `/driver/assigned`, `/driver/rides/:id` | Driver dashboard, available rides queue, assigned rides, and ride detail |
| `/admin`, `/admin/bookings`, `/admin/bookings/:id`, `/admin/users` | Admin metrics dashboard, filterable bookings, ride detail, and users |

---

## 9. Quality Checks & Troubleshooting

### Verification Commands (from `fleetflow/`)

```bash
npm run typecheck     # TypeScript checks in backend and frontend
npm run lint          # ESLint across both apps
npm run lint:fix      # ESLint auto-fix
npm run format        # Prettier write
npm run format:check  # Prettier verification
npm run build         # Full backend tsc + frontend Vite build
```

### Common Issues

| Symptom | Cause & Fix |
| :--- | :--- |
| `Invalid backend environment configuration` on boot | `backend/.env` is missing `DATABASE_URL` or `JWT_SECRET` (or `JWT_SECRET` < 32 chars). Copy `backend/.env.example` and populate both. |
| `docker API at npipe:////./pipe/dockerDesktopLinuxEngine` | Docker Desktop is not running. Launch Docker Desktop and retry `docker compose up -d`. |
| `GET /api/health` returns `503 DATABASE_UNAVAILABLE` | PostgreSQL is stopped or `DATABASE_URL` is incorrect. Run `npm run db:check` to diagnose. |
| `Port 5173` or `4000` already in use | Stop the existing dev server process (`strictPort: true` is enabled on Vite so proxy config stays consistent). |
| Frontend calls old API URL after deploy | Vite inlines `VITE_API_URL` at **build time** — trigger a frontend rebuild after changing it. |
| `403 CORS_ORIGIN_DENIED` | Browser `Origin` does not match `CLIENT_URL` in `backend/.env` (remove trailing slashes; use comma-separated list for multiple origins). |
