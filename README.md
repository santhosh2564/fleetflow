# FleetFlow

Mini Fleet Booking and Tracking Platform built as a modular monolith with an independent React SPA (`frontend/`), an independent Express 5 REST API (`backend/`), and PostgreSQL (`prisma/schema.prisma`).

## Problem Overview

FleetFlow coordinates ride bookings across three user roles:

- **Customer:** Authenticate, request a ride with pickup/destination/distance/date-time/notes, view bookings and chronological status history, and cancel rides before they start.
- **Driver:** Authenticate, view unassigned `REQUESTED` rides, atomically accept a single active ride, and advance it step by step through `ACCEPTED → DRIVER_ARRIVING → STARTED → COMPLETED`.
- **Administrator:** Monitor operational metrics (total, requested, active, completed, cancelled rides, and completed-ride revenue), filter and search all bookings, inspect ride histories, and view the user directory.

## Technology Stack

- **Frontend:** React `19.3`, TypeScript `~5.9`, Vite `8.4`, Tailwind CSS `4.3`, React Router `8.5`, TanStack Query `5.108`, React Hook Form `7.94`, Zod `4.6`, Lucide React
- **Backend:** Node.js `22+` (ESM), Express `5.3`, TypeScript `~5.9`, Zod `4.6`, Prisma ORM `6.19`, `jsonwebtoken` (`HS256`), `bcrypt`, `helmet`, `cors`, `express-rate-limit`
- **Database:** PostgreSQL `15+` (Docker Compose `postgres:16-alpine` locally, private Railway PostgreSQL in production)
- **Testing & Tooling:** Vitest `5.1`, `@vitest/coverage-v8`, Supertest `7.3`, ESLint `10.17`, Prettier `3.10`

## Architecture Diagram

```mermaid
flowchart LR
    Frontend["Frontend SPA (React + Vite + TanStack Query + RHF/Zod)"]
    API["Express 5 API Layer (Helmet, CORS, Rate Limit, JWT Auth, RBAC, Zod)"]
    Logic["Business Logic Services (Auth, Rides State Machine, Fare Calc, Admin Metrics)"]
    DB[("PostgreSQL 16 (users, rides, ride_status_history)")]

    Frontend -->|"HTTPS JSON + Bearer JWT + Idempotency-Key"| API
    API --> Logic
    Logic -->|"Prisma Transactions & Constraints"| DB
```

*External services: None in the core MVP (map/geocoding APIs, WebSockets, and payment gateways are intentionally omitted; see [Assumptions](#assumptions) and [Features Not Completed](#features-not-completed)).*

## Repository Structure

```text
fleetflow/
├── frontend/          # React + Vite + TypeScript + Tailwind CSS SPA (independent dependencies)
├── backend/           # Node.js + Express + TypeScript + Prisma API (independent dependencies)
├── docs/              # Architecture, database design, setup guide, and verification screenshots
│   ├── architecture.md
│   ├── database-design.md
│   └── development-setup.md
├── scripts/
│   └── dev.mjs        # Zero-dependency cross-platform concurrent dev runner
├── docker-compose.yml # Optional local PostgreSQL 16 service
└── package.json       # Root convenience scripts (no hoisted workspace dependencies)
```

---

## Local Setup Instructions

### Prerequisites

- **Node.js** `22+`
- **npm** `10+`
- **PostgreSQL** `15+` (local PostgreSQL or Docker Desktop with `docker-compose.yml`)
- **Git**

### 1. Install Dependencies

From `fleetflow/`:

```bash
npm run install:all
```

Or install each application independently:

```bash
cd frontend && npm install
cd ../backend && npm install
```

### 2. Configure Environment Variables

Copy the example templates (never commit real `.env` files):

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

*(PowerShell: `Copy-Item backend\.env.example backend\.env` and `Copy-Item frontend\.env.example frontend\.env`.)*

Generate a random `JWT_SECRET` (at least 32 characters) for `backend/.env`:

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

#### Backend (`backend/.env`)

Validated on startup with Zod in `backend/src/config/env.ts`:

| Variable | Required | Dev Default | Example / Placeholder | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `DATABASE_URL` | **Yes** | *(none)* | `postgresql://<USER>:<PASS>@localhost:5432/fleetflow?schema=public` | PostgreSQL runtime connection string (Neon pooled URL in prod). |
| `DIRECT_URL` | **Yes** (Prisma CLI) | *(none)* | `postgresql://<USER>:<PASS>@localhost:5432/fleetflow?schema=public` | Direct unpooled PostgreSQL URL for `prisma migrate deploy`. |
| `JWT_SECRET` | **Yes** | *(none)* | `<random-48-byte-base64url-string>` | `HS256` signing key (placeholders rejected in `production`). |
| `JWT_EXPIRES_IN` | No | `1h` | `1h` (e.g., `15m`, `1h`, `24h`) | Access token lifetime. |
| `PORT` | No | `4000` | `4000` | HTTP port for Express. |
| `CLIENT_URL` | **Yes in prod** | `http://localhost:5173` | `http://localhost:5173` | Comma-separated allowed CORS origins (no trailing `/`, no `*`). |
| `NODE_ENV` | No | `development` | `development` \| `test` \| `production` | Logging format, error detail exposure, and prod checks. |
| `JSON_BODY_LIMIT` | No | `100kb` | `100kb` | Max JSON/urlencoded request body size. |
| `TRUST_PROXY` | No | `false` | `false` (`true` behind reverse proxy) | Express `trust proxy` setting. |
| `DEMO_USER_PASSWORD` | Prod seed only | Dev fallback | `<your-demo-password>` (min 8 chars) | Password used by `npm run db:seed`. Required in `production`. |
| `BCRYPT_SALT_ROUNDS` | No | `10` | `10` (`10–14`) | bcrypt cost factor for `npm run db:seed`. |
| `SEED_SAMPLE_RIDES` | No | `false` in prod | `false` | Opt-in to seed sample rides in `production` (always seeded in dev). |

#### Frontend (`frontend/.env`)

Validated via Zod in `frontend/src/lib/env.ts` (`envPrefix: 'VITE_'` blocks non-`VITE_` secrets from browser bundles):

| Variable | Required | Dev Default | Example / Placeholder | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `VITE_API_URL` | No (required for split prod) | `/api` | `http://localhost:4000/api` | Base URL for all backend API requests (no trailing `/`). |

### 3. Database Migration and Seeding

Start PostgreSQL (e.g., via Docker Compose), apply committed migrations, seed demo data, and verify connectivity:

```bash
docker compose up -d
npm run db:deploy
npm run db:seed
npm run db:check
```

> **Note:** Always use `npm run db:deploy` (`prisma migrate deploy`) rather than `prisma db push` so custom PostgreSQL `CHECK` constraints and partial unique indexes in `backend/prisma/migrations/` are applied.

### 4. Running Frontend and Backend

```bash
# Run both Express (:4000) and Vite (:5173) concurrently
npm run dev

# Or run independently:
npm run dev:backend
npm run dev:frontend
```

Production build commands:

```bash
npm run build           # Builds backend (dist/) and frontend (dist/)
npm --prefix backend start
```

### 5. Automated Testing & Quality Checks

The backend test suite uses Vitest + Supertest against PostgreSQL (`73` unit and integration tests across `9` files):

```bash
npm --prefix backend test
npm --prefix backend run test:coverage
```

TypeScript, ESLint, and Prettier checks:

```bash
npm run typecheck
npm run lint
npm run format:check
```

---

## Demo Accounts (Local Development)

`npm run db:seed` idempotently provisions three demo accounts and four sample rides (`REQUESTED`, `ACCEPTED`, `COMPLETED`, `CANCELLED`):

| Role | Email | Password Configuration |
| :--- | :--- | :--- |
| `CUSTOMER` | `customer@fleetflow.demo` | Set `DEMO_USER_PASSWORD` in `backend/.env` before seeding (in non-production, `seed.ts` uses its documented dev-only fallback when unset). |
| `DRIVER` | `driver@fleetflow.demo` | Same `DEMO_USER_PASSWORD` configured at seed time. |
| `ADMIN` | `admin@fleetflow.demo` | Same `DEMO_USER_PASSWORD` configured at seed time. |

*Do not commit real passwords or `.env` files to version control.*

---

## Authentication, RBAC, Lifecycle & Concurrency

### Authentication & Role-Based Access Control (RBAC)
- `POST /api/auth/login` normalizes email, verifies password hashes with `bcrypt` (using a dummy hash comparison on unknown emails to prevent user enumeration), and issues an `HS256` JWT. Login is rate-limited (`10` attempts per `15` minutes per IP).
- `authenticate` middleware verifies the JWT (`algorithms: ['HS256']`) and queries PostgreSQL on every request so deleted accounts or downgraded roles take effect immediately.
- `authorize(...roles)` middleware enforces role access on the backend regardless of frontend route guards (`ProtectedRoute`). Resource ownership (`customerId` / `driverId`) is checked in `rides.service.ts`.
- On the frontend, tokens are stored in tab-scoped `sessionStorage` (`fleetflow.auth.accessToken`) and cleared on logout or `401` responses.

### Ride Lifecycle & Concurrency Protection
- **Supported lifecycle:** `REQUESTED → ACCEPTED → DRIVER_ARRIVING → STARTED → COMPLETED`
- **Cancellation:** Customers may cancel their own ride while in `REQUESTED`, `ACCEPTED`, or `DRIVER_ARRIVING` (`POST /api/rides/:id/cancel` using `SELECT … FOR UPDATE`). Cancellations after `STARTED` or on terminal states (`COMPLETED`, `CANCELLED`) return `409 Conflict`.
- **Invalid transitions:** Skipping steps (e.g., `REQUESTED → COMPLETED`, `ACCEPTED → COMPLETED`) or reversing transitions returns `409 CONFLICT_INVALID_TRANSITION` (or `403` for unassigned drivers) without modifying the database.
- **Audit history:** Every valid creation and state transition appends an immutable row to `ride_status_history` inside the same PostgreSQL transaction as the `rides` write.
- **Atomic ride acceptance:** `POST /api/rides/:id/accept` executes an atomic conditional update (`WHERE id = $id AND status = 'REQUESTED' AND driver_id IS NULL`) inside `prisma.$transaction`. Under concurrent requests, only one driver receives `200 OK`; competing drivers receive `409 CONFLICT_RIDE_NOT_AVAILABLE`. A PostgreSQL partial unique index (`uq_rides_driver_single_active`) also enforces at most one active ride (`ACCEPTED | DRIVER_ARRIVING | STARTED`) per driver.
- **Duplicate submission protection:** The UI disables the submit button while pending and attaches an `Idempotency-Key` header. The backend persists `(customer_id, idempotency_key)` with a SHA-256 `request_fingerprint` so identical retries replay `200` (`idempotentReplay: true`) and mismatched payloads return `409 CONFLICT_IDEMPOTENCY_KEY_REUSED`.

---

## API Documentation

All API routes are prefixed with `/api`. Protected endpoints require `Authorization: Bearer <accessToken>` and return `Cache-Control: no-store`.

Error responses share a centralized envelope:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed.",
    "details": [{ "path": "body.pickup", "message": "Pickup location is required." }],
    "requestId": "a7e876ff-e2f7-4562-b065-2af0d75e1c72"
  }
}
```

### 1. `POST /api/auth/login`
- **Auth:** Public (rate-limited: 10 requests / 15 min / IP)
- **Request Body:**
  ```json
  {
    "email": "customer@fleetflow.demo",
    "password": "<user-password>"
  }
  ```
- **Success (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Login successful.",
    "data": {
      "accessToken": "<jwt>",
      "tokenType": "Bearer",
      "expiresIn": "1h",
      "expiresInSeconds": 3600,
      "expiresAt": "2026-12-22T13:30:00.000Z",
      "user": {
        "id": "567ad661-1032-4077-9080-7acd9dc33f55",
        "name": "Demo Customer",
        "email": "customer@fleetflow.demo",
        "role": "CUSTOMER"
      }
    }
  }
  ```
- **Errors:** `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS`, `429 TOO_MANY_REQUESTS`

### 2. `POST /api/rides`
- **Auth:** `CUSTOMER` (`Bearer JWT`); optional `Idempotency-Key` header
- **Request Body:**
  ```json
  {
    "pickup": "Central Station Gate 2",
    "destination": "Tech Park Tower B",
    "estimatedDistance": 12.5,
    "requestedAt": "2026-12-22T15:30:00.000Z",
    "notes": "Waiting near north bay."
  }
  ```
- **Success (`201 Created`, or `200 OK` on idempotent replay):**
  ```json
  {
    "success": true,
    "message": "Ride request created.",
    "data": {
      "ride": {
        "id": "25e06106-f818-4d81-968f-9a284ceb8c96",
        "customerId": "567ad661-1032-4077-9080-7acd9dc33f55",
        "driverId": null,
        "pickup": "Central Station Gate 2",
        "destination": "Tech Park Tower B",
        "estimatedDistance": 12.5,
        "estimatedFare": 237.5,
        "status": "REQUESTED",
        "requestedAt": "2026-12-22T15:30:00.000Z",
        "notes": "Waiting near north bay.",
        "createdAt": "2026-12-22T12:30:00.000Z",
        "updatedAt": "2026-12-22T12:30:00.000Z",
        "customer": { "id": "567ad661-1032-4077-9080-7acd9dc33f55", "name": "Demo Customer" },
        "driver": null
      },
      "idempotentReplay": false
    }
  }
  ```
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `409 CONFLICT_IDEMPOTENCY_KEY_REUSED`

### 3. `GET /api/rides`
- **Auth:** `CUSTOMER | DRIVER | ADMIN` (`Bearer JWT`)
- **Query Params:**
  - `CUSTOMER`: `status`, `page`, `limit` (scoped to own `customerId`)
  - `DRIVER`: `scope` (`available` | `assigned`), `status`, `page`, `limit`
  - `ADMIN`: `status`, `driverId`, `customerId`, `dateFrom` (`YYYY-MM-DD`), `dateTo` (`YYYY-MM-DD`), `search`, `page`, `limit` (`1–100`)
- **Success (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "rides": [/* RideDto[] */],
      "total": 4
    },
    "meta": { "page": 1, "limit": 50, "total": 4, "totalPages": 1 }
  }
  ```
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`

### 4. `GET /api/rides/:id`
- **Auth:** `CUSTOMER` (own ride), `DRIVER` (unassigned `REQUESTED` or assigned to self), `ADMIN` (any ride)
- **Success (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "ride": { /* RideDto */ },
      "statusHistory": [
        {
          "id": "...",
          "rideId": "...",
          "previousStatus": null,
          "newStatus": "REQUESTED",
          "timestamp": "2026-12-22T12:30:00.000Z",
          "changedBy": { "id": "...", "name": "Demo Customer", "role": "CUSTOMER" }
        }
      ]
    }
  }
  ```
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`

### 5. `POST /api/rides/:id/accept`
- **Auth:** `DRIVER` (`Bearer JWT`)
- **Request Body:** None
- **Success (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Ride accepted.",
    "data": { "ride": { /* RideDto with status: "ACCEPTED" */ } }
  }
  ```
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 CONFLICT_RIDE_NOT_AVAILABLE | CONFLICT_RIDE_ALREADY_ACCEPTED | CONFLICT_DRIVER_HAS_ACTIVE_RIDE`

### 6. `PATCH /api/rides/:id/status`
- **Auth:** `DRIVER` (assigned driver only)
- **Request Body:**
  ```json
  { "status": "DRIVER_ARRIVING" }
  ```
  *(Allowed values: `DRIVER_ARRIVING`, `STARTED`, `COMPLETED`, strictly step-by-step.)*
- **Success (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Ride status updated.",
    "data": { "ride": { /* RideDto */ } }
  }
  ```
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 CONFLICT_INVALID_TRANSITION`

### 7. `POST /api/rides/:id/cancel`
- **Auth:** `CUSTOMER` (ride owner only)
- **Request Body:** None
- **Success (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Ride cancelled.",
    "data": { "ride": { /* RideDto with status: "CANCELLED" */ } }
  }
  ```
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 CONFLICT_CANNOT_CANCEL`

### 8. `GET /api/admin/metrics`
- **Auth:** `ADMIN` (`Bearer JWT`)
- **Query Params:** Optional `dateFrom`, `dateTo` (`YYYY-MM-DD`, half-open UTC range)
- **Success (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "totalRides": 4,
      "requestedRides": 1,
      "activeRides": 1,
      "completedRides": 1,
      "cancelledRides": 1,
      "statusBreakdown": {
        "REQUESTED": 1,
        "ACCEPTED": 1,
        "DRIVER_ARRIVING": 0,
        "STARTED": 0,
        "COMPLETED": 1,
        "CANCELLED": 1
      },
      "totalCompletedRevenue": 326
    }
  }
  ```
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`

*Additional endpoints: `GET /api/health` (public DB check), `GET /api/auth/me` (authenticated profile), `POST /api/auth/logout` (stateless logout contract), `GET /api/admin/users` (`ADMIN` user directory).*

---

## Live Deployment & Production Setup (Netlify + Railway)

- **Frontend (Netlify):** `https://fleetflow-ocd4.netlify.app` (`frontend/netlify.toml` builds `npm ci && npm run build` → `dist/` with SPA fallback `/* → /index.html` `200`, configured with `VITE_API_URL=https://fleetflow-backend-production-8488360b.up.railway.app/api`).
- **Backend (Railway):** `https://fleetflow-backend-production-8488360b.up.railway.app` (`fleetflow-backend` service in `production` with `rootDirectory: backend`, `preDeployCommand: ["npm run db:deploy"]`, `startCommand: "npm run start"`, `healthcheckPath: "/api/health"`, `CLIENT_URL=https://fleetflow-ocd4.netlify.app`, `TRUST_PROXY=true`).
- **Database (Railway PostgreSQL):** Private-only `Postgres` service (no public domain or TCP proxy), accessed via private network `DATABASE_URL` / `DIRECT_URL`.
- Do **not** commit `.env` files, embed `DATABASE_URL` / `JWT_SECRET` in `frontend/`, or run `prisma migrate reset` / `prisma db push` in production.

> *(The codebase also remains compatible with Neon PostgreSQL, Render, and `frontend/vercel.json` for Vercel deployments.)*

---

## Assumptions

- **Manual distance input:** Customers enter `estimatedDistance` in kilometers directly rather than integrating a third-party Maps/geocoding API (explicitly permitted by the assignment).
- **Fixed server fare formula:** Fare is calculated server-side as `₹50.00` base + `₹15.00/km` (`BASE_FARE_CENTS=5000`, `PER_KM_RATE_CENTS=1500` in `backend/src/config/env.ts`).
- **One active ride per driver:** A driver may hold at most one active ride (`ACCEPTED`, `DRIVER_ARRIVING`, or `STARTED`) at a time, enforced by `uq_rides_driver_single_active`.
- **UTC date filtering:** Admin `dateFrom` and `dateTo` filters evaluate `requested_at` over half-open UTC day boundaries `[dateFrom 00:00Z, dateTo + 1 day 00:00Z)`.
- **Tab-scoped sessions:** Bearer JWTs are stored in `sessionStorage` so each browser tab can independently test Customer, Driver, and Admin portals without cross-tab overwrites.

## Features Not Completed

Optional features from Section 7 of the assignment were intentionally omitted to keep the core platform focused and reliable:

- **Real-time WebSockets / SSE push updates:** Implemented with TanStack Query polling (`5s` on active rides/queues, `15s` on admin views); SSE/WebSockets with Redis Pub/Sub is the planned scale-out path.
- **Interactive Maps / Live GPS Tracking:** No Google Maps/OpenStreetMap display or driver coordinate streaming.
- **Payments, Promo Codes, OTP & Notifications:** No payment gateway/webhooks, promo codes, OTP login, or email/queue notifications.
- **User Registration / Password Reset UI:** Accounts are provisioned via `prisma/seed.ts` (or directly in PostgreSQL).
- **Features not completed / skipped:** Automated tests cover backend unit/integration/DB layers (`73` tests); no Vitest/React Testing Library UI suite or GitHub Actions workflow is configured.

## Known Limitations

- **Stateless JWT logout:** `POST /api/auth/logout` clears client `sessionStorage` and TanStack Query cache; issued tokens remain valid until `exp` unless a server-side token blocklist/refresh-token rotation is added.
- **In-memory login rate limiting:** `express-rate-limit` uses default process memory; multi-instance backend deployments require a shared Redis store.
- **Frontend bundle chunking:** Vite reports a >500 kB minified chunk warning (`~660 kB` / `~188 kB` gzip) because role workspace pages are eagerly bundled.

---

## Documentation Links

- [docs/architecture.md](docs/architecture.md) — system overview, implemented frontend/backend/DB architecture, request-response flows, auth/RBAC, ride lifecycle, and technical decisions.
- [docs/database-design.md](docs/database-design.md) — `User`, `Ride`, and `RideStatusHistory` schema, applied migrations, foreign keys, indexes, constraints, and concurrency rules.
- [docs/development-setup.md](docs/development-setup.md) — detailed local installation, environment configuration, Docker PostgreSQL setup, and troubleshooting.
- [docs/FINAL_SUBMISSION_REPORT.md](docs/FINAL_SUBMISSION_REPORT.md) — final assignment compliance audit, production E2E verification, security checks, and remaining handoff steps.
- [docs/FLEETFLOW_20_SCREENSHOT_VERIFICATION_REPORT.md](docs/FLEETFLOW_20_SCREENSHOT_VERIFICATION_REPORT.md) — 20-screenshot visual and functional audit report.
