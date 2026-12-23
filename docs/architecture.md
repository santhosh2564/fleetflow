# FleetFlow — Architecture Documentation

> **Project:** FleetFlow (Mini Fleet Booking and Tracking Platform)  
> **Style:** Modular Monolith (independent React SPA + independent Express REST API + PostgreSQL)  
> **Documentation Status:** Synchronized with the implemented Sprint 1–3 codebase. Future production enhancements (WebSockets, Maps, Redis rate limiting) are explicitly noted under Known Limitations.

---

## 1. System Overview

FleetFlow enables three roles — `CUSTOMER`, `DRIVER`, and `ADMIN` — to request rides, accept and progress rides through a controlled lifecycle, and monitor operational metrics.

To stay maintainable and appropriate for an 8–12 hour full-stack build, the platform uses a **modular monolith** without microservices or external message queues. `frontend/` and `backend/` are independent npm projects (separate `package.json`, `package-lock.json`, and `node_modules/` directories) so either application can be installed, built, tested, and deployed on its own.

### Current Implementation Status

| Layer / Feature | Status | Notes |
| :--- | :--- | :--- |
| Repository scaffold, scripts, ESLint, Prettier, VS Code config | **Implemented** | Root `scripts/dev.mjs` runs both servers concurrently without hoisted dependencies. |
| Frontend workspaces (Public, Login, Customer, Driver, Admin) | **Implemented** | React Router v8 + TanStack Query + React Hook Form + Zod + `frontend/netlify.toml` (and `vercel.json`) SPA rewrites. |
| Backend API (Express 5, Helmet, CORS, rate limit, Zod, `/api/health`) | **Implemented** | Modular monolith with centralized error handling and structured logging. |
| Environment management (`CLIENT_URL`, `VITE_API_URL`, `JWT_SECRET`, `DIRECT_URL`) | **Implemented** | Fail-fast Zod validation on backend; `envPrefix: 'VITE_'` guard on frontend; Neon pooled/direct support. |
| Prisma schema, migrations (`init`, `add_ride_idempotency`), seed script | **Implemented** | `directUrl` configured for Neon; `CHECK` constraints and partial unique index enforced in PostgreSQL. |
| Authentication (`login`, `me`, `logout`, `HS256` JWT, `bcrypt`) | **Implemented** | Rate-limited login, DB-backed user/role lookup on `/me`, stateless logout. |
| RBAC enforcement & resource ownership checks | **Implemented** | Middleware `authenticate` + `authorize` plus service-layer ownership checks. |
| Ride booking, listing, atomic accept, lifecycle transitions, cancellation | **Implemented** | Transaction-safe state machine, `Idempotency-Key` + SHA-256 fingerprint deduplication, append-only `ride_status_history`. |
| Admin dashboard metrics & multi-filter bookings view | **Implemented** | Role-restricted `/api/admin/metrics` and `/api/admin/users` plus paginated/filtered `/api/rides`. |
| Automated test suite (Vitest + Supertest) | **Implemented** | 73 unit and integration tests covering fare, JWT, lifecycle, auth, RBAC, rate limiting, concurrency, idempotency, and DB constraints. |

### High-Level System Architecture

```mermaid
flowchart LR
    subgraph Client["Frontend SPA (frontend/)"]
        UI["Pages and Reusable UI Kit"]
        Forms["React Hook Form + Zod"]
        TQ["TanStack Query (Cache & Polling)"]
        APIClient["apiClient + apiError"]
    end

    subgraph Server["Backend API (backend/)"]
        MW["Middleware (Helmet, RequestId, Logger, CORS, RateLimit, Auth, RBAC, Zod, Errors)"]
        Health["health module"]
        CoreMods["auth, rides, admin modules"]
        Prisma["Prisma Client Singleton (config/database.ts)"]
    end

    subgraph Data["Database"]
        PG[("PostgreSQL (users, rides, ride_status_history)")]
    end

    UI --> Forms
    UI --> TQ
    Forms --> TQ
    TQ --> APIClient
    APIClient -->|"HTTP(S) JSON via VITE_API_URL"| MW
    MW --> Health
    MW --> CoreMods
    Health --> Prisma
    CoreMods --> Prisma
    Prisma -->|"Parameterized SQL"| PG
```

---

## 2. Frontend Architecture

**Location:** `fleetflow/frontend/`  
**Stack:** React `19.3.1`, Vite `8.4.5`, TypeScript `~5.9.3`, Tailwind CSS `4.3.5` (`@tailwindcss/vite`), React Router `8.5.5`, TanStack Query `5.108.9`, React Hook Form `7.94.0`, Zod `4.6.7`, `@hookform/resolvers`, Lucide React `1.94.0`.

```text
frontend/src/
├── main.tsx                     # React root mount
├── App.tsx                      # QueryClientProvider + AuthProvider + RouterProvider
├── index.css                    # Tailwind v4 @theme tokens (navy/blue palette) & typography
├── routes/
│   ├── router.tsx               # createBrowserRouter route tree
│   └── ProtectedRoute.tsx       # Role-guarded route wrapper (UX protection)
├── lib/
│   ├── env.ts                   # Zod-validated VITE_API_URL (default /api)
│   ├── apiClient.ts             # Typed fetch wrapper (timeout, headers, token/401 hooks)
│   ├── apiError.ts              # ApiError class & centralized error normalization
│   ├── format.ts                # INR currency, distance, date/time, short ID helpers
│   ├── queryClient.ts           # TanStack Query defaults (retry skips 4xx)
│   └── cn.ts                    # clsx + tailwind-merge utility
├── types/domain.ts              # UserRole, RideStatus, DTOs & API response types
├── features/
│   ├── auth/                    # AuthProvider, sessionStorage token store, LoginPage, roleRoutes
│   ├── rides/                   # Shared rides.api.ts, rideKeys, RideStatusBadge, RideStatusTimeline
│   ├── customer/                # CustomerDashboardPage, CreateRidePage, CustomerBookingsPage, CustomerRideDetailPage
│   ├── driver/                  # DriverDashboardPage, DriverAvailablePage, DriverAssignedPage, DriverRideDetailPage
│   └── admin/                   # AdminDashboardPage, AdminBookingsPage, AdminRideDetailPage, AdminUsersPage
├── components/
│   ├── ui/                      # Button, Input, Card, Badge, Modal, Loading, Table, States
│   └── layout/                  # AppLayout, Sidebar, Header, AccountControls, navConfig
├── layouts/                     # PublicLayout, CustomerLayout, DriverLayout, AdminLayout
└── pages/                       # HomePage, ComponentsShowcasePage (/ui-kit), UnauthorizedPage, NotFoundPage
```

### Key Frontend Design Characteristics

- **Separation of concerns:** UI components never call `fetch` directly. Requests flow through `apiClient`, errors are normalized in `apiError.ts`, and server state lives in TanStack Query (`staleTime: 30s`, `refetchOnWindowFocus: true`, skips retries on non-retryable `4xx` responses).
- **Auth wiring & tab-scoped storage:** `AuthProvider` configures `configureApiClient({ getAccessToken, onUnauthorized })` using tab-scoped `sessionStorage` (`fleetflow.auth.accessToken`) and hydrates the user session via `GET /api/auth/me` on page refresh.
- **Role-based routing:** `ProtectedRoute` enforces client-side login and `allowedRoles` checks, redirecting unauthenticated users to `/login` and disallowed roles to `/unauthorized` (backed by server-side RBAC on every API call).
- **Secret isolation:** `vite.config.ts` explicitly sets `envPrefix: 'VITE_'`, ensuring backend secrets can never be bundled into browser assets.
- **Responsive layout:** `Sidebar` renders as a sticky `w-64` navy rail on `lg+` viewports and an accessible slide-over drawer (with backdrop, Escape key close, scroll lock, and auto-close on navigation) on mobile. `TableContainer` scrolls wide tables horizontally without causing viewport overflow.
- **State components:** Standardized `LoadingState` (`spinner` or `skeleton`), `EmptyState`, and `ErrorState` (auto-formats `ApiError` and exposes an optional retry action).
- **Interactive UI reference:** `/ui-kit` exercises all reusable primitives, client-side RHF + Zod validation, and a click-triggered `GET /api/health` request (no automatic failing network calls on initial load).

---

## 3. Backend Architecture

**Location:** `fleetflow/backend/`  
**Stack:** Node.js (ESM / `NodeNext`), Express `5.3.0`, TypeScript `~5.9.3`, Zod `4.6.7`, Prisma `6.19.3`, `bcrypt` `6.0.0`, `helmet` `9.0.0`, `cors` `2.8.6`, `dotenv` `18.0.10`, `tsx` `4.23.16`.

```text
backend/src/
├── server.ts                    # Startup DB check, HTTP listen, graceful shutdown
├── app.ts                       # Express app factory (importable by Supertest later)
├── config/
│   ├── env.ts                   # Fail-fast Zod validation for all backend env vars
│   └── database.ts              # Singleton PrismaClient + connection helpers
├── middleware/
│   ├── requestId.ts             # X-Request-Id assignment/sanitization
│   ├── requestLogger.ts         # Dev text logs, JSON logs outside dev, silent in test
│   ├── authenticate.ts          # Bearer HS256 JWT verification + PostgreSQL user lookup
│   ├── authorize.ts             # Fail-closed role-based authorization middleware
│   ├── rateLimiter.ts           # IP-based login rate limiter (10 req / 15 min default)
│   ├── noStore.ts               # Sets Cache-Control: no-store on sensitive endpoints
│   ├── validate.ts              # Express 5-safe Zod validation (req.validated)
│   ├── notFoundHandler.ts       # Forwards NotFoundError (404)
│   └── errorHandler.ts          # AppError / Zod / JSON / 413 / 500 JSON envelope
├── modules/
│   ├── health/                  # GET /api/health (verifies SELECT 1)
│   ├── auth/                    # POST /api/auth/login, GET /api/auth/me, POST /api/auth/logout
│   ├── rides/                   # POST/GET /api/rides, GET /:id, POST /:id/accept, PATCH /:id/status, POST /:id/cancel
│   └── admin/                   # GET /api/admin/metrics, GET /api/admin/users
├── scripts/checkDb.ts           # CLI DB connectivity & core table verifier (`db:check`)
├── types/express.d.ts           # Request augmentation (`requestId`, `validated`, `user`)
└── utils/
    ├── appError.ts              # AppError + 400/401/403/404/409/429 subclasses
    ├── apiResponse.ts           # sendSuccess, sendCreated, sendError helpers
    ├── fare.ts                  # Integer minor-unit server fare calculation
    ├── jwt.ts                   # HS256 JWT sign/verify helpers
    └── rideLifecycle.ts         # Allowed transitions & cancellation state rules
```

### Module Layer Responsibilities

- **Routes:** Map HTTP verbs/paths to middleware and controller functions.
- **Controllers:** Read validated inputs (`req.validated` / `req.body`) and call services; format HTTP responses via `sendSuccess` / `sendCreated`. No business rules or direct Prisma queries.
- **Services:** Enforce business rules, ride lifecycle transitions, fare calculation, authorization ownership checks, idempotency verification, and `prisma.$transaction` coordination. No Express `req`/`res` objects.
- **Repositories:** Encapsulate Prisma queries, atomic conditional `updateMany` operations, row-level `SELECT … FOR UPDATE` locking, and aggregate queries with explicit `select` projections.

### Middleware Pipeline Order (`src/app.ts`)

1. Disable `x-powered-by`; enable `trust proxy` when `TRUST_PROXY=true`.
2. `helmet()` security headers.
3. `requestIdMiddleware` (validates incoming `x-request-id` against `^[A-Za-z0-9._-]{1,64}$` or generates a UUIDv4; echoes `X-Request-Id`).
4. `requestLogger` (tracks duration via `process.hrtime.bigint()`; never logs passwords or `Authorization` headers).
5. `cors` (strict `CLIENT_URL` origin allowlist; rejects unknown origins with `403 CORS_ORIGIN_DENIED`; permits `Idempotency-Key`, `Authorization`, and `X-Request-Id`).
6. `express.json` and `express.urlencoded` with `JSON_BODY_LIMIT` (`100kb` default).
7. Module routers: `/api/health`, `/api/auth`, `/api/rides`, `/api/admin`.
8. `notFoundHandler` → `errorHandler`.

### Response & Error Envelopes

Success (`sendSuccess` / `sendCreated`):

```json
{
  "success": true,
  "message": "FleetFlow API is running"
}
```

Error (`errorHandler` / `sendError` — consumed directly by frontend `apiError.ts`):

```json
{
  "success": false,
  "error": {
    "code": "ROUTE_NOT_FOUND",
    "message": "Route not found: GET /api/unknown",
    "requestId": "a7e876ff-e2f7-4562-b065-2af0d75e1c72"
  }
}
```

---

## 4. Database Architecture

FleetFlow uses **PostgreSQL** managed via **Prisma ORM `6.19.3`**. Detailed column definitions, indexes, constraints, and delete semantics are documented in [database-design.md](database-design.md).

- **Three core tables:** `users`, `rides`, and `ride_status_history`.
- **Connection management:** `src/config/database.ts` exports a singleton `PrismaClient` cached on `globalThis` in non-production environments to avoid leaking connection pools during `tsx watch` reloads.
- **Startup & shutdown lifecycle:** `server.ts` calls `connectDatabase()` (`$connect()` + `SELECT 1`) before binding the HTTP port and calls `disconnectDatabase()` during graceful shutdown on `SIGINT`, `SIGTERM`, `unhandledRejection`, or `uncaughtException`.
- **Health check:** `GET /api/health` executes `SELECT 1`, returning `200` when healthy or `503 DATABASE_UNAVAILABLE` if PostgreSQL cannot be reached.
- **Version-controlled migrations:** Two committed migrations (`20261221114500_init` and `20261221124500_add_ride_idempotency`) include schema DDL, custom PostgreSQL `CHECK` constraints, expression/partial unique indexes, and idempotency columns, and are applied to PostgreSQL via `prisma migrate deploy`.

---

## 5. Request-Response Flow

### 5.1 Implemented Flow — `GET /api/health`

```mermaid
sequenceDiagram
    participant Browser as Frontend SPA (apiClient)
    participant Vite as Vite Proxy (:5173)
    participant Express as Express Middleware (:4000)
    participant Ctrl as health.controller
    participant DB as PostgreSQL (Prisma)

    Browser->>Vite: GET /api/health (AbortController 10s timeout)
    Vite->>Express: Forward GET /api/health
    Express->>Express: helmet, requestId, logger, cors, json parser
    Express->>Ctrl: Route match /api/health
    Ctrl->>DB: SELECT 1
    alt Database reachable
        DB-->>Ctrl: OK
        Ctrl-->>Express: 200 { success: true, message: "FleetFlow API is running" }
    else Database unreachable
        DB-->>Ctrl: Connection error
        Ctrl-->>Express: Throw AppError(503, DATABASE_UNAVAILABLE)
        Express->>Express: errorHandler formats error envelope
    end
    Express-->>Browser: JSON response + X-Request-Id header
```

### 5.2 Implemented Flow — Authenticated Mutation (`POST /api/rides/:id/accept`)

```mermaid
sequenceDiagram
    participant UI as Driver UI (TanStack Query)
    participant MW as Auth + RBAC + Zod Middleware
    participant Svc as rides.service
    participant PG as PostgreSQL (Transaction)

    UI->>MW: POST /api/rides/:id/accept (Bearer JWT)
    MW->>MW: Verify HS256 JWT, check role DRIVER, validate UUID param
    MW->>Svc: acceptRide(rideId, actor.id)
    Svc->>PG: BEGIN; conditional UPDATE rides SET driver_id=$driverId, status='ACCEPTED' WHERE id=$rideId AND status='REQUESTED' AND driver_id IS NULL
    alt count === 1
        Svc->>PG: INSERT ride_status_history (REQUESTED -> ACCEPTED); COMMIT
        PG-->>Svc: Updated ride DTO
        Svc-->>UI: 200 { success: true, data: ride }
    else count === 0 (or P2002 single-active-ride conflict)
        Svc-->>UI: 409 Conflict (stale ride invalidated in TanStack Query)
    end
```

---

## 6. Authentication Architecture

Authentication endpoints, JWT middleware, and login UI are implemented in `backend/src/modules/auth/`, `backend/src/middleware/authenticate.ts`, and `frontend/src/features/auth/`.

- **Endpoints:**
  - `POST /api/auth/login` — normalize email, fetch user by `email`, verify `bcrypt.compare(password, passwordHash)` (falling back to a per-process dummy hash for unknown emails), return uniform `401 INVALID_CREDENTIALS` (`"Invalid email or password."`) on mismatch, and issue a signed JWT. Protected by `createLoginRateLimiter` (`10` attempts / `15` min / IP).
  - `GET /api/auth/me` — protected by `noStore` and `authenticate`; returns `{ id, name, email, role }` loaded from PostgreSQL (never `passwordHash`).
  - `POST /api/auth/logout` — stateless logout contract; client clears `sessionStorage` and TanStack Query cache immediately.
- **Token design:**
  - `HS256` JWT signed with `JWT_SECRET` (enforced ≥ 32 chars; placeholders rejected in production).
  - Expiry driven by `JWT_EXPIRES_IN` (`1h` default in dev; recommended `15m`–`1h` in prod).
  - Verification middleware pins `algorithms: ['HS256']` to prevent algorithm confusion attacks and validates claims with Zod.
- **Transport trade-off:**
  - Current implementation uses `Authorization: Bearer <jwt>` stored in tab-scoped `sessionStorage` (`fleetflow.auth.accessToken`), allowing independent role testing across browser tabs and straightforward Supertest integration.
  - **Production upgrade:** Prefer `HttpOnly; Secure; SameSite=Lax` cookies with short-lived access tokens and rotating refresh tokens plus CSRF protection to mitigate XSS token exfiltration.

---

## 7. Role-Based Access Control

Frontend `ProtectedRoute` guards UX navigation, while backend `authenticate`, `authorize(...roles)` middleware, and service-layer ownership checks enforce authoritative authorization on every API call.

### Permission Matrix

| Capability / Operation | `CUSTOMER` | `DRIVER` | `ADMIN` |
| :--- | :--- | :--- | :--- |
| View own profile (`GET /api/auth/me`) | Yes | Yes | Yes |
| Create ride (`POST /api/rides`) | Yes | No (`403`) | No (`403`) |
| List rides (`GET /api/rides`) | Own rides only | Available (`REQUESTED`) or own assigned | All rides + filters |
| View ride detail (`GET /api/rides/:id`) | Own ride only | Available (`REQUESTED`) or own assigned | All rides |
| Accept ride (`POST /api/rides/:id/accept`) | No (`403`) | Yes (atomic; max 1 active ride) | No (`403`) |
| Progress ride status (`PATCH /api/rides/:id/status`) | No (`403`) | Assigned driver only | No (`403`) |
| Cancel ride before `STARTED` (`POST /api/rides/:id/cancel`) | Own ride only | No (`403`) | Optional future override |
| Operational metrics & user directory (`/api/admin/*`) | No (`403`) | No (`403`) | Yes |

### Defense-in-Depth Layers

1. **Authentication middleware (`authenticate.ts`):** Rejects missing, malformed, tampered, or expired JWTs with `401` and verifies the account still exists in PostgreSQL.
2. **Role authorization middleware (`authorize.ts`):** Fails closed and rejects disallowed roles with `403`.
3. **Service-layer ownership checks (`rides.service.ts`):** Confirms `ride.customerId === actor.id` or `ride.driverId === actor.id` before reading or mutating sensitive rides.
4. **Query scoping (`rides.service.ts`):** Non-admin clients cannot override `customerId`, `driverId`, `dateFrom`, `dateTo`, or `search` query filters on `GET /api/rides` (`403 FORBIDDEN`).

---

## 8. Ride Lifecycle

The `RideStatus` enum, database coherence constraints, and runtime state machine (`backend/src/utils/rideLifecycle.ts` + `backend/src/modules/rides/rides.service.ts`) enforce the ride lifecycle end to end.

```mermaid
stateDiagram-v2
    [*] --> REQUESTED : Customer creates ride (previousStatus = NULL)
    REQUESTED --> ACCEPTED : Driver accepts atomically
    ACCEPTED --> DRIVER_ARRIVING : Assigned driver updates status
    DRIVER_ARRIVING --> STARTED : Assigned driver updates status
    STARTED --> COMPLETED : Assigned driver updates status

    REQUESTED --> CANCELLED : Owning customer cancels
    ACCEPTED --> CANCELLED : Owning customer cancels
    DRIVER_ARRIVING --> CANCELLED : Owning customer cancels

    COMPLETED --> [*]
    CANCELLED --> [*]
```

### Transition Rules

- **Strict forward steps:** Drivers advance strictly `ACCEPTED → DRIVER_ARRIVING → STARTED → COMPLETED`. Skipping (e.g., `REQUESTED → COMPLETED`, `ACCEPTED → COMPLETED`) or reversing transitions returns `409 Conflict`.
- **Endpoint separation:** `POST /api/rides/:id/accept` handles `REQUESTED → ACCEPTED`; `PATCH /api/rides/:id/status` handles only `DRIVER_ARRIVING | STARTED | COMPLETED`; `POST /api/rides/:id/cancel` handles pre-`STARTED` cancellations.
- **Terminal states:** `COMPLETED` and `CANCELLED` allow zero outgoing transitions.
- **Audit trail:** Every state change writes an immutable `ride_status_history` row inside the same PostgreSQL transaction as the `rides` update.

---

## 9. Key Technical Decisions

| Decision | Choice | Rationale & Trade-Off |
| :--- | :--- | :--- |
| **Independent apps (no npm workspaces)** | Separate `frontend/` & `backend/` lockfiles and `node_modules/` | Clean isolation and independent deployment; small shared enums (`UserRole`, `RideStatus`) are mirrored intentionally to avoid workspace build friction. |
| **Modular monolith** | Single Express API + single PostgreSQL DB | Matches an 8–12h scope with transactional ACID guarantees and zero distributed-system overhead. |
| **Express 5 validation pattern** | Store parsed Zod output on `req.validated` | Express 5 exposes `req.query` as a read-only getter; avoiding direct mutation prevents runtime `TypeError`s. |
| **Prisma `6.19.3` (stable)** | `schema.prisma` with `url = env("DATABASE_URL")` | Self-contained schema without Prisma 7 driver-adapter boilerplate or Prisma 8 RC instability. |
| **Exact numeric pricing** | `DECIMAL(8,2)` distance, `DECIMAL(10,2)` fare | Prevents IEEE-754 float drift in fares and SQL `SUM(estimated_fare)` revenue metrics. |
| **Strict env separation** | `CLIENT_URL` CORS allowlist + `envPrefix: 'VITE_'` | Prevents wildcard CORS mistakes and guarantees backend secrets cannot enter the frontend bundle. |
| **Real-time updates** | TanStack Query polling (`5s` active rides/queues, `15s` admin views; paused on hidden tabs & terminal states) | Simple, reliable MVP; can evolve to SSE or WebSockets with Redis Pub/Sub and commit-then-publish fan-out at production scale. |
| **Idempotent bookings** | UI disable-on-pending + `Idempotency-Key` header + SHA-256 `request_fingerprint` persisted in PostgreSQL | Protects against double-clicks and network retries across server restarts (`uq_rides_customer_idempotency_key`). |
| **TypeScript `~5.9.3` pin** | Avoids TS `7.x` peer mismatch | `typescript-eslint@8.76` supports `>=4.8.4 <6.1.0`. |
