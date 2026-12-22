# FleetFlow

Mini Fleet Booking and Tracking Platform built as a modular monolith with an independent React frontend and Express backend.

> Current status: **Sprint 1–3 implemented.** Authentication & RBAC, Customer/Driver/Admin workspaces, atomic ride acceptance, lifecycle audit history, idempotent ride creation, and automated unit + integration tests are implemented.

## Repository Structure

```text
fleetflow/
├── frontend/          # React + Vite + TypeScript + Tailwind CSS SPA (independent dependencies)
├── backend/           # Node.js + Express + TypeScript + Prisma API (independent dependencies)
├── docs/              # Architecture, database design, and setup documentation
│   ├── architecture.md
│   ├── database-design.md
│   └── development-setup.md
├── scripts/
│   └── dev.mjs        # Zero-dependency cross-platform concurrent dev runner
├── .vscode/           # VS Code workspace settings and recommended extensions
├── docker-compose.yml # Optional local PostgreSQL 16 service
├── package.json       # Root convenience scripts (no hoisted workspace dependencies)
├── .editorconfig      # Consistent formatting defaults across editors
├── .gitignore         # Excludes .env*, secret files, node_modules, and build artifacts
└── README.md
```

`frontend/` and `backend/` each maintain their own `package.json`, `package-lock.json`, and `node_modules/` directories.

## Prerequisites

- **Node.js** 22+ (developed with Node v26)
- **npm** 10+ (developed with npm v12)
- **PostgreSQL** 15+ (local installation, managed cloud DB, or Docker Desktop with `docker-compose.yml`)
- **Git**

## Setup

### 1. Install dependencies

From the `fleetflow/` directory:

```bash
npm run install:all
```

Or install each application independently:

```bash
cd frontend && npm install
cd ../backend && npm install
```

### 2. Configure environment files

Copy the example templates (never commit real `.env` files):

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

*(PowerShell: use `Copy-Item backend\.env.example backend\.env` and `Copy-Item frontend\.env.example frontend\.env`.)*

Generate a strong `JWT_SECRET` for `backend/.env`:

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

### 3. Start PostgreSQL & run migrations (optional local Docker)

```bash
docker compose up -d
npm run db:deploy
npm run db:seed
npm run db:check
```

## Environment Variables

> **Security rule:** Never commit `.env`, `.env.local`, `.env.production`, or private keys. `.gitignore` excludes `.env`, `.env.*` (keeping only `.env.example` / `.env.*.example`), `*.pem`, `*.key`, `*.p12`, `*.pfx`, `*.jks`, and `secrets/`.

### Backend (`backend/.env`)

Validated on startup with Zod in `backend/src/config/env.ts`. Missing or invalid required variables immediately abort startup with a clear error message (without printing secret values).

| Variable | Required | Dev Default | Format / Example | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `DATABASE_URL` | **Yes** | *(none)* | `postgresql://USER:PASS@HOST:5432/DB?schema=public` | PostgreSQL runtime connection string (use Neon **pooled** URL in production). |
| `DIRECT_URL` | **Yes** (Prisma CLI) | *(none)* | `postgresql://USER:PASS@HOST:5432/DB?schema=public` | Direct (unpooled) PostgreSQL URL for `prisma migrate deploy` (use Neon **direct** URL in production). |
| `JWT_SECRET` | **Yes** | *(none)* | Random string, min 32 chars | Signing key for JWTs. Placeholder values are rejected in `production`. |
| `JWT_EXPIRES_IN` | No (recommended explicit) | `1h` | `<n><s\|m\|h\|d>` (e.g., `15m`, `1h`, `24h`) | Access token lifetime. |
| `PORT` | No | `4000` | Integer `1–65535` | HTTP port the Express server binds to. |
| `CLIENT_URL` | **Yes in prod** | `http://localhost:5173` | Single or comma-separated `http(s)` origins (no trailing `/`, no `*`) | CORS allowlist for the frontend SPA. |
| `NODE_ENV` | No | `development` | `development` \| `test` \| `production` | Controls logging format, error detail exposure, and strict prod checks. |
| `JSON_BODY_LIMIT` | No | `100kb` | Size string (e.g., `100kb`) | Maximum JSON/urlencoded request body size. |
| `TRUST_PROXY` | No | `false` | `true` \| `false` \| `1` \| `0` | Enable behind a reverse proxy / PaaS load balancer. |
| `DEMO_USER_PASSWORD` | Prod seed only | Dev-only fallback | String, min 8 chars | Password used by `npm run db:seed`. Required when `NODE_ENV=production`. |
| `BCRYPT_SALT_ROUNDS` | No | `10` | Integer `10–14` | bcrypt cost factor for `npm run db:seed`. |
| `SEED_SAMPLE_RIDES` | No | `false` in prod | `true` \| `false` | Opt-in to seed sample rides in production (always seeded in dev). |

### Frontend (`frontend/.env`)

Validated with Zod in `frontend/src/lib/env.ts`. Vite is configured with `envPrefix: 'VITE_'`, so backend secrets can **never** be injected into the browser bundle.

> **Important:** Every `VITE_*` value is compiled into static public JavaScript. Never place database URLs, JWT secrets, or private API keys in `frontend/.env`.

| Variable | Required | Dev Default | Format / Example | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `VITE_API_URL` | No (required for split-domain prod) | `/api` | `http://localhost:4000/api` or `https://api.example.com/api` | Base URL for all backend API requests (including `/api`, no trailing `/`). |

### Development vs Production Settings

| Setting | Development | Production |
| :--- | :--- | :--- |
| `NODE_ENV` | `development` (readable logs, error message details) | `production` (JSON logs, sanitized `500` errors) |
| `CLIENT_URL` | `http://localhost:5173` | Explicit HTTPS origin(s), e.g., `https://fleetflow.example.com` (startup fails if unset) |
| `JWT_SECRET` | Local random 32+ char secret | Unique cryptographically random 48-byte secret (placeholders rejected) |
| `JWT_EXPIRES_IN` | `1h` (convenient local testing) | Short-lived, e.g., `15m`–`1h` |
| `DATABASE_URL` | Local PostgreSQL / Docker Compose | Managed PostgreSQL with SSL (e.g., `?sslmode=require`) |
| `TRUST_PROXY` | `false` | `true` behind PaaS proxy / load balancer |
| `DEMO_USER_PASSWORD` | Optional (dev-only fallback if unset) | Never use default; omit demo seeding in real prod |
| `VITE_API_URL` | `http://localhost:4000/api` (or `/api` via Vite proxy) | `https://api.your-domain.example/api` |

### Configuring Environment Variables on Deployment Platforms

1. **Database (Neon PostgreSQL):**
   - Provision a Neon project and copy both the **pooled** connection string (`DATABASE_URL`, `-pooler` host, `?sslmode=require`) and the **direct** unpooled connection string (`DIRECT_URL`, `?sslmode=require`).
2. **Backend (Render Web Service):**
   - Root Directory: `backend`
   - Build Command: `npm install && npm run build && npm run db:deploy`
   - Start Command: `npm run start`
   - Environment Variables: `NODE_ENV=production`, `DATABASE_URL` (Neon pooled), `DIRECT_URL` (Neon direct), `JWT_SECRET` (marked Secret, freshly generated 32+ chars), `JWT_EXPIRES_IN=1h`, `CLIENT_URL` (exact Vercel HTTPS origin, no trailing `/`), `TRUST_PROXY=true`.
   - Do **not** upload `backend/.env` or run `prisma migrate reset` / `prisma db push` in production.
3. **Frontend (Vercel):**
   - Root Directory: `frontend`
   - Build Command: `npm run build`
   - Output Directory: `dist`
   - Environment Variables: **only** `VITE_API_URL=https://<your-render-service>.onrender.com/api` (never add `DATABASE_URL`, `DIRECT_URL`, or `JWT_SECRET`).
   - SPA routing is handled by `frontend/vercel.json` (rewrites non-asset routes to `/index.html`).
   - Because Vite inlines `VITE_*` variables at **build time**, trigger a redeploy whenever `VITE_API_URL` changes.

## Development Commands

Run from `fleetflow/`:

| Command | Description |
| :--- | :--- |
| `npm run install:all` | Install dependencies inside `frontend/` and `backend/` independently |
| `npm run dev` | Run both backend (`:4000`) and frontend (`:5173`) dev servers together |
| `npm run dev:backend` | Run only the Express backend dev server (`tsx watch`) |
| `npm run dev:frontend` | Run only the Vite frontend dev server |
| `npm run typecheck` | Run TypeScript type checks in both applications |
| `npm run lint` / `npm run lint:fix` | Run ESLint across both applications |
| `npm run format` / `npm run format:check` | Run Prettier across both applications |
| `npm run build` | Build backend (`dist/`) and frontend (`dist/`) |
| `npm run db:validate` | Validate `backend/prisma/schema.prisma` |
| `npm run db:generate` | Generate Prisma Client |
| `npm run db:migrate` | Run `prisma migrate dev` (development only) |
| `npm run db:deploy` | Apply committed migrations (`prisma migrate deploy`) |
| `npm run db:studio` | Open Prisma Studio |
| `npm run db:seed` | Run idempotent demo seed (`backend/prisma/seed.ts`) |
| `npm run db:check` | Verify PostgreSQL connection and core tables |

### Health Check

```bash
curl http://localhost:4000/api/health
```

Expected response when PostgreSQL is reachable (`200 OK`):

```json
{
  "success": true,
  "message": "FleetFlow API is running"
}
```

## Implemented Features & API Overview

### Role Workspaces
- **Customer (`/customer`):** Request rides with server-calculated fare (`50.00` base + `15.00/km`), view own bookings and status history timeline, cancel pre-`STARTED` rides, and prevent duplicate submissions via `Idempotency-Key` + SHA-256 request fingerprinting.
- **Driver (`/driver`):** View `REQUESTED` rides, accept a ride atomically (preventing concurrent double-acceptance and enforcing max 1 active ride per driver via DB partial unique index), and progress assigned rides (`ACCEPTED → DRIVER_ARRIVING → STARTED → COMPLETED`).
- **Admin (`/admin`):** View all bookings with status, driver, customer, date-range, and search filters, inspect ride/history details, and view operational counts and completed-ride revenue.

### API Endpoints (`/api`)

| Method & Path | Auth / Role | Purpose |
| :--- | :--- | :--- |
| `GET /api/health` | Public | Verifies API and PostgreSQL connectivity (`SELECT 1`) |
| `POST /api/auth/login` | Public (rate-limited) | Email/password login returning `HS256` JWT |
| `GET /api/auth/me` | Authenticated | Returns current user profile from PostgreSQL |
| `POST /api/auth/logout` | Public | Stateless logout contract |
| `POST /api/rides` | `CUSTOMER` | Create ride (supports `Idempotency-Key`) |
| `GET /api/rides` | `CUSTOMER` \| `DRIVER` \| `ADMIN` | Role-scoped ride listing with filters & pagination |
| `GET /api/rides/:id` | `CUSTOMER` \| `DRIVER` \| `ADMIN` | Ride detail + `ride_status_history` (ownership-checked) |
| `POST /api/rides/:id/accept` | `DRIVER` | Atomic ride acceptance inside DB transaction |
| `PATCH /api/rides/:id/status` | `DRIVER` | Step-by-step lifecycle transition (`409` on invalid transition) |
| `POST /api/rides/:id/cancel` | `CUSTOMER` | Cancel own pre-`STARTED` ride (`409` otherwise) |
| `GET /api/admin/metrics` | `ADMIN` | Operational ride counts & completed-ride revenue |
| `GET /api/admin/users` | `ADMIN` | Role-filtered user list with ride counts |

### Demo Accounts (Local Development)

`npm run db:seed` creates three idempotent demo accounts (`customer@fleetflow.demo`, `driver@fleetflow.demo`, `admin@fleetflow.demo`). Set `DEMO_USER_PASSWORD` in `backend/.env` before seeding (required when `NODE_ENV=production`; never commit passwords).

### Known Limitations

- **Polling instead of WebSockets/SSE:** TanStack Query polls active views periodically; real-time push is deferred.
- **Manual distance input:** Customers enter `estimatedDistance` manually rather than integrating a third-party Maps/geocoding API.
- **In-memory rate limiting:** `express-rate-limit` uses the default in-memory store (scoped to a single backend instance; use a Redis store for multi-instance horizontal scaling).

## VS Code Setup

Open the `fleetflow/` folder directly in VS Code. Recommended extensions are declared in `.vscode/extensions.json`, and `.vscode/settings.json` enables separate ESLint working directories for `frontend/` and `backend/`, Prettier format-on-save, ESLint auto-fix on save, and LF line endings.

## Documentation

- [docs/architecture.md](docs/architecture.md) — system overview, frontend/backend/DB architecture, request-response flow, planned auth/RBAC, ride lifecycle, and key technical decisions.
- [docs/database-design.md](docs/database-design.md) — `User`, `Ride`, and `RideStatusHistory` entities, ER diagram, foreign keys, indexes, and data integrity constraints.
- [docs/development-setup.md](docs/development-setup.md) — prerequisites, installation, environment configuration, PostgreSQL setup, migrations, seeding, and app startup.
