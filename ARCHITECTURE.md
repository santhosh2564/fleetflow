# FleetFlow — Architecture & Technical Design

> **Project:** FleetFlow (Mini Fleet Booking and Tracking Platform)  
> **Source Specification:** [Arioor Project Assignment.pdf](./Arioor%20Project%20Assignment.pdf)  
> **Target Effort:** 8–12 hours (2-day submission window)  
> **Architectural Style:** Modular Monolith (single REST API + single SPA + single PostgreSQL database)

---

## Table of Contents

1. [Project Requirements Analysis (Mandatory vs Optional)](#1-project-requirements-analysis-mandatory-vs-optional)
2. [System Architecture & Key Design Decisions](#2-system-architecture--key-design-decisions)
3. [Frontend & Backend Responsibilities](#3-frontend--backend-responsibilities)
4. [Database Entities, Constraints, Relationships & Indexes](#4-database-entities-constraints-relationships--indexes)
5. [Ride Lifecycle & Permitted Transitions](#5-ride-lifecycle--permitted-transitions)
6. [Concurrency, Idempotency & Real-Time Strategy](#6-concurrency-idempotency--real-time-strategy)
7. [API Module Boundaries & Endpoint Contracts](#7-api-module-boundaries--endpoint-contracts)
8. [Folder Structure](#8-folder-structure)
9. [Technical Risks & Security Considerations](#9-technical-risks--security-considerations)
10. [Testing Strategy (Vitest + Supertest)](#10-testing-strategy-vitest--supertest)
11. [Phased Development Roadmap (8–12 Hours)](#11-phased-development-roadmap-812-hours)
12. [Minimum Viable Implementation (Submission Cutline)](#12-minimum-viable-implementation-submission-cutline)
13. [Key Assumptions & Presentation Talking Points](#13-key-assumptions--presentation-talking-points)

---

## 1. Project Requirements Analysis (Mandatory vs Optional)

The platform allows customers to request rides, drivers to accept and progress rides through a strict lifecycle, and administrators to monitor operations and revenue. Per the assignment brief, **a clean, correct, well-tested core application takes priority over optional extras**.

### 1.1 Mandatory Requirements (Core MVP)

| Domain | Requirement | Source |
| :--- | :--- | :--- |
| **Authentication & RBAC** | Email/password login returning signed JWT; bcrypt password hashing; backend verifies both token validity and user role + resource ownership on every protected route. Pre-seeded accounts for `CUSTOMER`, `DRIVER`, `ADMIN`. | §1, §3.1, §9 |
| **Customer Workflow** | Create ride request (pickup, destination, requested pickup date/time, estimated distance, optional notes). System auto-generates Booking ID, timestamp, initial status (`REQUESTED`), and server-calculated estimated fare. View own bookings, ride details, assigned driver, fare, and status history. Cancel own booking before ride starts (`REQUESTED`, `ACCEPTED`, `DRIVER_ARRIVING`). | §1, §3.2, §3.5 |
| **Driver Workflow** | View available rides (`REQUESTED`). Accept one available ride atomically (preventing concurrent double acceptance). View assigned rides (active + past). Progress assigned ride step-by-step through the lifecycle. | §1, §3.3, §3.4 |
| **Admin Workflow** | View all bookings. Filter by status, driver, customer, and date range. View booking and driver details. Display operational metrics: total, requested, active, completed, cancelled rides, and total completed-ride revenue. | §1, §3.6 |
| **Lifecycle & Audit Trail** | Enforce strict state transitions (`REQUESTED → ACCEPTED → DRIVER_ARRIVING → STARTED → COMPLETED`, plus `CANCELLED` before `STARTED`). Record every transition in an append-only `RideStatusHistory` table (ride ID, previous status, new status, changed by, timestamp). | §2, §3.4 |
| **Critical Scenarios** | (1) Duplicate driver acceptance prevented atomically. (2) Invalid status transitions rejected (`409`). (3) Unauthorized role/ownership access rejected (`403`). (4) Duplicate booking submission prevented in UI and deduplicated on backend. (5) Failed/timed-out API calls show clear errors and allow safe retry without false success. | §6 |
| **API & Docs** | REST endpoints covering login, create ride, list/filter rides, ride detail, accept ride, update status, cancel ride, admin metrics (+ session/filter helpers). Document request/response bodies, auth, and error responses. | §5 |
| **Database & Indexes** | PostgreSQL via Prisma with `User`, `Ride`, and `RideStatusHistory` models, FK/CHECK constraints, and documented indexes mapped to actual query patterns. | §4 |
| **Frontend Quality** | Reusable UI components, RHF + Zod form validation, loading/error/empty states, responsive layout, clean separation of API and UI layers, automatic updates after status changes (polling via TanStack Query). | §3.5, §4 |
| **Testing** | At least 5 meaningful tests (we target all 8 suggested scenarios + concurrency/ownership edge cases) using Vitest + Supertest against a real PostgreSQL test DB. | §8 |
| **Submission Artifacts** | GitHub repo, `README.md` (setup, env vars, DB setup, run/test steps, API docs, assumptions, limitations, incomplete features), architecture diagram, test user credentials, demo plan. | §9, §10 |

### 1.2 Optional Features (Deferred Until Core MVP Is Complete & Verified)

| Feature | Priority Tier | Notes |
| :--- | :--- | :--- |
| **Pagination on ride lists (`page`/`limit`)** | Tier 1 (Low effort) | Simple offset pagination keeps Admin list clean; implement if time permits within budget. |
| **Customer self-registration (`POST /api/auth/register`)** | Tier 1 (Low effort) | Strictly assigns `CUSTOMER` role only; never allows self-selecting `DRIVER` or `ADMIN`. |
| **Docker Compose (`postgres` + optional app services)** | Tier 1 (Low effort) | Helpful for reproducible local DB setup during reviewer evaluation. |
| **Admin ride cancellation override** | Tier 2 | Operational escape hatch (`ADMIN` cancelling stuck pre-`STARTED` rides). |
| **Swagger / OpenAPI spec or interactive `/api/docs`** | Tier 2 | Markdown `API.md` satisfies the requirement faster; OpenAPI is a bonus polish. |
| **CI workflow (GitHub Actions: lint, typecheck, test)** | Tier 2 | Fast confidence signal if 30 min remains. |
| **WebSockets / SSE live updates** | Tier 3 (Defer) | Documented as the production upgrade path (§6.3); polling covers MVP cleanly. |
| **Maps (Google Maps / OpenStreetMap) & mock GPS coords** | Tier 3 (Defer) | Manual/preset distance input avoids API keys, quotas, and setup friction. |
| **Driver profile / vehicle table & dynamic pricing rules** | Tier 3 (Defer) | Avoids unnecessary joins for the MVP schema. |
| **OTP auth, mock payments/webhooks, promo codes, email/SQS queues, offline mode, cloud AWS deploy** | Out of Scope for MVP | Mention in roadmap / production-scale presentation section only. |

---

## 2. System Architecture & Key Design Decisions

### 2.1 High-Level Architecture

FleetFlow is a **single modular monolith** — one Express REST API backed by one PostgreSQL database, consumed by one React SPA. There are no microservices, message brokers, or external SaaS dependencies required to run or evaluate the project.

```mermaid
flowchart LR
    subgraph Client["Frontend SPA (React + Vite + TS)"]
        UI["Pages and Reusable UI Components"]
        Forms["React Hook Form + Zod"]
        TQ["TanStack Query (Cache + Polling)"]
        API["Typed API Client (fetch + AbortController)"]
    end

    subgraph Server["Backend API (Node.js + Express + TS)"]
        MW["Middleware (Helmet, CORS, Auth, RBAC, Zod, Error Handler)"]
        Routes["REST Routes & Controllers"]
        Services["Domain Services (Lifecycle, Fare, Idempotency, Metrics)"]
        Repos["Repositories (Prisma Client)"]
    end

    subgraph DB["Data Store"]
        PG[("PostgreSQL (Users, Rides, RideStatusHistory)")]
    end

    UI --> Forms
    UI --> TQ
    Forms --> TQ
    TQ --> API
    API -->|"HTTPS JSON + Bearer JWT + Idempotency-Key"| MW
    MW --> Routes
    Routes --> Services
    Services --> Repos
    Repos -->|"Parameterized SQL / Transactions"| PG

    %% Optional Future External Integrations
    Ext["Future / Optional: SSE/WebSockets, Maps API, Email/Queue, Payment Gateway"]
    Services -.->|"Out of scope for MVP"| Ext
```

### 2.2 Architecture Decision Record (Summary)

| Decision | Choice | Rationale & Trade-Off |
| :--- | :--- | :--- |
| **Deployment Topology** | Modular monolith (`frontend/`, `backend/`, `packages/shared/`) via npm workspaces | Single lockfile, shared TypeScript domain enums/constants/schemas, zero microservice networking/deployment overhead for an 8–12h scope. Both `frontend` and `backend` still deploy independently. |
| **API Style** | REST JSON under `/api/*` | Directly matches assignment API contract (§5), simple caching/debugging, straightforward Supertest integration tests. |
| **ORM & Database** | Prisma ORM + PostgreSQL | Strong relational integrity (FKs, `CHECK` constraints, partial unique indexes, transactions, `NUMERIC` precision for fares). Avoids schema-less consistency hazards during concurrent ride acceptance. |
| **Auth Mechanism** | Stateless JWT (`HS256`) + `bcrypt` password hashing | Zero external auth setup (no Firebase project keys needed by reviewers). `bcrypt` cost factor `10` (configurable; `12` in prod) balances security and speed. See §9.2 for `localStorage` vs `HttpOnly` cookie trade-off. |
| **Fare Calculation** | Server-side only: `baseFare + estimatedDistanceKm × perKmRate` | Never trusts client-computed prices. Computed using integer minor-unit arithmetic (`cents`) before saving as `NUMERIC(10, 2)` to eliminate IEEE-754 floating-point drift. Rates come from validated env config. |
| **Concurrency Control** | Atomic conditional `UPDATE` inside `prisma.$transaction` + PG partial unique index | Prevents both (a) two drivers accepting the same ride and (b) one driver accepting two active rides simultaneously, without distributed locks or Redis. |
| **Live Updates** | TanStack Query smart polling | Satisfies §3.5 with near-zero failure surface; stops automatically on terminal ride states and hidden tabs. WebSocket/SSE migration path documented in §6.3. |
| **Time Representation** | UTC `TIMESTAMPTZ` everywhere; ISO-8601 on the wire | Eliminates local-timezone bugs on date filters and audit timelines. Frontend formats timestamps in the user's browser locale. |
| **Error Format** | Single normalized JSON envelope + domain `AppError` hierarchy | Predictable error handling on frontend and unambiguous assertions in Supertest. |

---

## 3. Frontend & Backend Responsibilities

Strict layer boundaries prevent business rules from leaking into React components or Express route handlers.

### 3.1 Frontend Responsibilities (`frontend/`)

| Layer | Responsibility | Must NOT Do |
| :--- | :--- | :--- |
| **Router & Auth Guards** | Route definitions (`/login`, `/customer/*`, `/driver/*`, `/admin/*`), hydrate user via `GET /api/auth/me`, redirect unauthenticated or wrong-role users cleanly. | Treat frontend route guards as security enforcement. |
| **API Layer (`src/lib/apiClient.ts`, `*.api.ts`)** | Attach `Authorization: Bearer <jwt>`, enforce request timeout (`AbortController`, e.g., 10s), serialize query params, parse error envelopes into typed `ApiError`, handle `401` by clearing token and redirecting to `/login`. | Contain UI JSX, toast calls, or domain pricing formulas. |
| **Server State (TanStack Query)** | Query key factory, caching, loading/error/fetching flags, smart polling (`refetchInterval`), post-mutation cache invalidation (including invalidating on `409 Conflict` so stale rides clear immediately). | Duplicate API payloads into global React state (`useState`/Context). |
| **Forms (React Hook Form + Zod)** | Client-side validation mirroring shared Zod rules, disable submit button during `isPending`, hold a stable `Idempotency-Key` per submission attempt, map backend `400` field errors back to form inputs, preserve input state on failure for safe retry. | Perform optimistic "success" for booking creation or ride acceptance. |
| **UI Components (`src/components/ui/`, features)** | Reusable primitives (Button, Input, Select, StatusBadge, Card, Table, ConfirmDialog, StatusTimeline, LoadingSkeleton, EmptyState, ErrorBanner), responsive Tailwind layouts (mobile-first cards for drivers/customers; scrollable filterable table for admin). | Call `fetch` directly or compute authoritative fares/metrics. |

> **Fare Preview UX Note:** The booking form may display an **informational** estimate calculated from server-advertised or shared rate constants, clearly labeled as *"Estimated"*. The submitted payload omits `estimatedFare`, and the backend always calculates and persists the authoritative fare.

### 3.2 Backend Responsibilities (`backend/`)

| Layer | Responsibility | Must NOT Do |
| :--- | :--- | :--- |
| **Middleware Pipeline** | Request ID assignment, structured logging, `helmet` security headers, strict CORS allowlist, JSON body size limit (`100kb`), rate limiting (stricter on `/api/auth/login`), `authenticate`, `authorize(...roles)`, `validate(zodSchema)`, centralized `errorHandler`. | Swallow errors or expose stack traces / Prisma internals in responses. |
| **Routes & Controllers** | Bind HTTP verbs/paths to middleware + controller handlers; extract validated `body`/`params`/`query` and `req.user`; delegate to services; return exact HTTP status codes and DTOs. | Contain business rules, state-transition checks, or direct `prisma.*` calls. |
| **Services** | Enforce RBAC ownership rules, ride lifecycle state machine, server-side fare computation, idempotency verification, `prisma.$transaction` orchestration, map missing/conflicting rows to typed `AppError` subclasses (`NotFoundError`, `ForbiddenError`, `ConflictError`). | Reference Express `req`, `res`, or `next`. |
| **Repositories** | Encapsulate Prisma queries, atomic conditional `updateMany`, explicit `select` projections (never selecting `passwordHash` outside auth login), aggregate queries (`groupBy`/`aggregate`). | Return HTTP codes or silently fall back on invalid state. |
| **Config & Bootstrap (`src/config/env.ts`)** | Validate all required env vars at process startup via Zod (fail fast if `DATABASE_URL` or strong `JWT_SECRET` is missing). Separate Express `app` factory (`src/app.ts`) from HTTP listener (`src/server.ts`) so Supertest imports `app` directly without binding a port. | Hardcode secrets or default `JWT_SECRET` to a weak fallback string. |

---

## 4. Database Entities, Constraints, Relationships & Indexes

### 4.1 Entity-Relationship Diagram

```mermaid
erDiagram
    USER ||--o{ RIDE : "creates (customerId)"
    USER ||--o{ RIDE : "drives (driverId, nullable)"
    RIDE ||--|{ RIDE_STATUS_HISTORY : "records transitions"
    USER ||--o{ RIDE_STATUS_HISTORY : "triggers (changedById)"

    USER {
        uuid id PK
        varchar name
        varchar email UK "normalized lowercase"
        varchar password_hash "bcrypt hash, never exposed"
        enum role "CUSTOMER | DRIVER | ADMIN"
        boolean is_active "default true"
        timestamptz created_at
        timestamptz updated_at
    }

    RIDE {
        uuid id PK
        varchar booking_code UK "human-readable e.g. FF-A1B2C3D4"
        uuid customer_id FK "NOT NULL"
        uuid driver_id FK "NULL until accepted"
        varchar pickup_location
        varchar destination
        numeric estimated_distance_km "NUMERIC(8,2) > 0"
        numeric estimated_fare "NUMERIC(10,2) >= 0, server snapshot"
        enum status "RideStatus, default REQUESTED"
        timestamptz requested_at "requested pickup time (UTC)"
        varchar notes "nullable, max 500"
        varchar cancellation_reason "nullable, max 255"
        varchar idempotency_key "nullable, unique per customer"
        char request_fingerprint "nullable, SHA-256 of payload"
        timestamptz created_at
        timestamptz updated_at
    }

    RIDE_STATUS_HISTORY {
        uuid id PK
        uuid ride_id FK "NOT NULL, ON DELETE CASCADE"
        enum previous_status "NULL on initial creation"
        enum new_status "NOT NULL"
        uuid changed_by_id FK "NOT NULL"
        varchar note "nullable, max 255"
        timestamptz created_at "immutable append-only"
    }
```

### 4.2 Design Notes on Schema Choices

- **UUID primary keys + `bookingCode`:** UUIDv4 primary keys prevent sequential ID enumeration in API URLs (`/api/rides/:id`). A short unique `bookingCode` (e.g., `FF-A1B2C3D4` via `crypto.randomBytes(4)`) gives users a readable booking reference in the UI without relying on integer PKs.
- **Single source of truth for transition timestamps:** Instead of duplicating `acceptedAt`, `driverArrivingAt`, `startedAt`, `completedAt`, and `cancelledAt` columns on `Ride`, timestamps live in `RideStatusHistory.createdAt`. (Production note: denormalizing `completedAt` can be added later if high-volume revenue reporting by completion date requires it.)
- **Monetary & distance precision:** `estimatedFare` is `NUMERIC(10, 2)` and `estimatedDistanceKm` is `NUMERIC(8, 2)`. Revenue is aggregated inside PostgreSQL using `SUM(estimated_fare)` (exact numeric math). API DTOs serialize `estimatedFare` and `estimatedDistanceKm` as exact 2-decimal numbers (computed via integer minor units in JS; for multi-currency/ledger-scale production systems, switch to stringified decimals or integer `fareCents`).
- **Delete semantics:** `User` references on `Ride` and `RideStatusHistory` use `ON DELETE RESTRICT` to preserve historical/financial records; deactivation uses `isActive = false`.
- **Append-only history:** `RideStatusHistory` intentionally omits `updatedAt`. `previousStatus` is nullable so the initial creation event (`NULL → REQUESTED`) is audited alongside every subsequent transition.

### 4.3 Database-Level Constraints (via Custom SQL in Prisma Migration)

Because Prisma schema syntax does not natively declare `CHECK` constraints or partial unique indexes, these are appended directly to the generated SQL migration file (and **always applied via `prisma migrate dev` / `prisma migrate deploy`**, never `prisma db push` in CI/production):

```sql
-- 1. Domain value guards
ALTER TABLE "rides"
  ADD CONSTRAINT "rides_distance_positive_chk" CHECK ("estimated_distance_km" > 0),
  ADD CONSTRAINT "rides_fare_non_negative_chk" CHECK ("estimated_fare" >= 0);

-- 2. Driver / status coherence invariant
ALTER TABLE "rides"
  ADD CONSTRAINT "rides_status_driver_coherence_chk" CHECK (
    ("status" = 'REQUESTED' AND "driver_id" IS NULL)
    OR ("status" IN ('ACCEPTED', 'DRIVER_ARRIVING', 'STARTED', 'COMPLETED') AND "driver_id" IS NOT NULL)
    OR ("status" = 'CANCELLED')
  );

-- 3. At most ONE active ride per driver at any moment (race-proof)
CREATE UNIQUE INDEX "rides_driver_single_active_idx"
  ON "rides" ("driver_id")
  WHERE "status" IN ('ACCEPTED', 'DRIVER_ARRIVING', 'STARTED');
```

### 4.4 Index Inventory & Query Mapping

| Table | Index / Constraint | Type | Target Query Pattern |
| :--- | :--- | :--- | :--- |
| `users` | `(email)` | UNIQUE | `POST /api/auth/login` credential lookup |
| `users` | `(role, name)` | BTREE | Admin filter dropdowns (`GET /api/admin/users?role=DRIVER\|CUSTOMER`) |
| `rides` | `(booking_code)` | UNIQUE | Human-readable booking lookup / search |
| `rides` | `(customer_id, idempotency_key)` | UNIQUE | Deduplicating retried/double-clicked `POST /api/rides` (PostgreSQL permits multiple `NULL` keys) |
| `rides` | `(status, created_at DESC)` | BTREE | Driver available queue (`WHERE status = 'REQUESTED' ORDER BY created_at DESC`), Admin status filter, metrics `GROUP BY status` |
| `rides` | `(customer_id, created_at DESC)` | BTREE | Customer bookings list (`WHERE customer_id = $1 ORDER BY created_at DESC`) |
| `rides` | `(driver_id, status, created_at DESC)` | BTREE | Driver assigned rides, active-ride check, Admin driver filter |
| `rides` | `(created_at DESC)` | BTREE | Default Admin feed (unfiltered, newest first) |
| `rides` | `(requested_at)` | BTREE | Admin pickup-date range filter (`requested_at >= dateFrom AND requested_at < dateToNextDay`) |
| `rides` | `(driver_id) WHERE status IN ('ACCEPTED','DRIVER_ARRIVING','STARTED')` | PARTIAL UNIQUE | Enforces max 1 active ride per driver under concurrency |
| `ride_status_history` | `(ride_id, created_at ASC)` | BTREE | Ride detail timeline (`WHERE ride_id = $1 ORDER BY created_at ASC`) |

> **Note on Revenue Aggregation:** At assignment scale, `(status, created_at DESC)` covers `SUM(estimated_fare) WHERE status = 'COMPLETED'`. At large production scale, add a partial covering index `ON rides (requested_at) INCLUDE (estimated_fare) WHERE status = 'COMPLETED'`.

---

## 5. Ride Lifecycle & Permitted Transitions

### 5.1 State Diagram

```mermaid
stateDiagram-v2
    [*] --> REQUESTED : Customer creates booking (prev = NULL)
    REQUESTED --> ACCEPTED : Assigned DRIVER accepts atomically
    ACCEPTED --> DRIVER_ARRIVING : Assigned DRIVER updates status
    DRIVER_ARRIVING --> STARTED : Assigned DRIVER updates status
    STARTED --> COMPLETED : Assigned DRIVER updates status

    REQUESTED --> CANCELLED : Owning CUSTOMER cancels
    ACCEPTED --> CANCELLED : Owning CUSTOMER cancels
    DRIVER_ARRIVING --> CANCELLED : Owning CUSTOMER cancels

    COMPLETED --> [*]
    CANCELLED --> [*]
```

### 5.2 Transition Matrix (Single Source of Truth in `packages/shared`)

| Current Status | Next Status | Permitted Actor | Endpoint | Guards / Preconditions |
| :--- | :--- | :--- | :--- | :--- |
| *(none)* | `REQUESTED` | `CUSTOMER` | `POST /api/rides` | Valid payload; `estimatedDistanceKm > 0`; `driverId = NULL`; optional `Idempotency-Key` |
| `REQUESTED` | `ACCEPTED` | `DRIVER` | `POST /api/rides/:id/accept` | Ride `status = REQUESTED` and `driverId IS NULL`; driver has no other active ride |
| `ACCEPTED` | `DRIVER_ARRIVING` | `DRIVER` (assigned) | `PATCH /api/rides/:id/status` | `ride.driverId === actor.id` |
| `DRIVER_ARRIVING` | `STARTED` | `DRIVER` (assigned) | `PATCH /api/rides/:id/status` | `ride.driverId === actor.id` |
| `STARTED` | `COMPLETED` | `DRIVER` (assigned) | `PATCH /api/rides/:id/status` | `ride.driverId === actor.id` |
| `REQUESTED` | `CANCELLED` | `CUSTOMER` (owner) | `POST /api/rides/:id/cancel` | `ride.customerId === actor.id` |
| `ACCEPTED` | `CANCELLED` | `CUSTOMER` (owner) | `POST /api/rides/:id/cancel` | `ride.customerId === actor.id` |
| `DRIVER_ARRIVING` | `CANCELLED` | `CUSTOMER` (owner) | `POST /api/rides/:id/cancel` | `ride.customerId === actor.id` |

### 5.3 Explicitly Forbidden Transitions & Endpoint Separation

- **No skipping forward:** `REQUESTED → STARTED`, `REQUESTED → COMPLETED`, `ACCEPTED → STARTED`, `ACCEPTED → COMPLETED`, `DRIVER_ARRIVING → COMPLETED` → **`409 Conflict`**.
- **No backward moves:** e.g., `STARTED → DRIVER_ARRIVING`, `ACCEPTED → REQUESTED` → **`409 Conflict`**.
- **Terminal immutability:** `COMPLETED` and `CANCELLED` allow zero outgoing transitions (cannot re-accept, re-start, or cancel) → **`409 Conflict`**.
- **Strict endpoint separation:** `PATCH /api/rides/:id/status` accepts **only** `DRIVER_ARRIVING`, `STARTED`, or `COMPLETED` in its Zod schema. `ACCEPTED` must go through `POST /api/rides/:id/accept`, and `CANCELLED` must go through `POST /api/rides/:id/cancel`. This keeps authorization and audit semantics unambiguous.
- **No self-transitions:** `ACCEPTED → ACCEPTED` is rejected with `409 Conflict` (no spurious history rows).

---

## 6. Concurrency, Idempotency & Real-Time Strategy

### 6.1 Preventing Duplicate Ride Acceptance (Scenario 1)

A naive read-then-write (`findUnique` → check `status === 'REQUESTED'` → `update`) suffers from a classic **TOCTOU race condition**: both concurrent requests read `REQUESTED` and overwrite each other.

FleetFlow eliminates this with an **atomic conditional `UPDATE` inside a PostgreSQL transaction**:

```mermaid
sequenceDiagram
    participant D1 as Driver A
    participant D2 as Driver B
    participant API as Express API (RideService)
    participant PG as PostgreSQL

    par Concurrent Accept Requests
        D1->>API: POST /api/rides/:id/accept
        D2->>API: POST /api/rides/:id/accept
    end

    API->>PG: TX1: UPDATE rides SET driver_id=A, status='ACCEPTED' WHERE id=:id AND status='REQUESTED' AND driver_id IS NULL
    API->>PG: TX2: UPDATE rides SET driver_id=B, status='ACCEPTED' WHERE id=:id AND status='REQUESTED' AND driver_id IS NULL

    Note over PG: Row-level lock on ride row. TX1 updates 1 row; TX2 waits and matches 0 rows.

    PG-->>API: TX1: count = 1
    API->>PG: TX1: INSERT ride_status_history (REQUESTED -> ACCEPTED, changedBy=A) + COMMIT
    API-->>D1: 200 OK (Updated Ride DTO)

    PG-->>API: TX2: count = 0
    API->>PG: TX2: SELECT status, driver_id FROM rides WHERE id=:id
    PG-->>API: status='ACCEPTED', driver_id=A
    API-->>D2: 409 Conflict (CONFLICT_RIDE_ALREADY_ACCEPTED)
```

- **Same pattern for `PATCH /status` and `POST /cancel`:** Always include `status = expectedCurrentStatus` (or `status IN ('REQUESTED','ACCEPTED','DRIVER_ARRIVING')` for cancel) and ownership (`driverId = actor.id` or `customerId = actor.id`) inside the `UPDATE ... WHERE` clause, inside `prisma.$transaction`, followed immediately by inserting the `RideStatusHistory` row.
- **Same driver accepting two different rides simultaneously:** The partial unique index `rides_driver_single_active_idx` catches the race at commit time; Prisma raises `P2002`, which the service maps cleanly to `409 Conflict (CONFLICT_DRIVER_HAS_ACTIVE_RIDE)`.
- **Pre-check for UX clarity:** Before running the atomic update, check if the driver already has an active ride to return a clear error early; the partial unique index acts as the race-proof backstop.

### 6.2 Duplicate Booking Submission & Safe Retry (Scenarios 4 & 5)

1. **Frontend:**
   - Generate a UUID `Idempotency-Key` when the booking form opens/resets.
   - Disable the submit button while `createRideMutation.isPending`.
   - On network error / timeout (10s `AbortController`), keep the **same** `Idempotency-Key` and keep all form values populated so clicking "Try Again" safely replays the exact same logical request.
   - Only rotate `Idempotency-Key` after a `201` (or `200` replayed) success or explicit form reset.
   - Never display optimistic success before server confirmation.
2. **Backend:**
   - Accept optional `Idempotency-Key` HTTP header (max 100 chars, trimmed).
   - Compute `requestFingerprint` = SHA-256 of canonicalized payload (`pickupLocation`, `destination`, `estimatedDistanceKm`, `requestedAt`, `notes`).
   - If a ride with `(customerId, idempotencyKey)` already exists (checked on lookup or caught via `P2002` unique violation):
     - Same `requestFingerprint` → return **`200 OK`** with the existing ride DTO (idempotent replay; no duplicate DB row, no duplicate history row).
     - Different `requestFingerprint` → return **`409 Conflict (IDEMPOTENCY_KEY_REUSED)`**.
   - Clients/tests omitting `Idempotency-Key` still work seamlessly (multiple `NULL` values allowed by PostgreSQL unique constraint).

### 6.3 Real-Time Updates Strategy (MVP vs Production)

- **MVP (TanStack Query Polling):**
  - Customer active ride detail page: `refetchInterval: 5000` while status is non-terminal (`REQUESTED`, `ACCEPTED`, `DRIVER_ARRIVING`, `STARTED`); stops automatically (`false`) on `COMPLETED`/`CANCELLED`.
  - Driver available rides queue: `refetchInterval: 5000`.
  - Admin dashboard metrics & bookings table: `refetchInterval: 15000`.
  - Global defaults: `refetchOnWindowFocus: true`, `refetchIntervalInBackground: false` (pauses polling when browser tab is hidden to save bandwidth and DB load).
- **Production Upgrade Path (How Real-Time Would Be Added):**
  1. **Transport:** **Server-Sent Events (SSE)** for unidirectional server-to-client ride updates (works natively over HTTP/2, simpler through corporate proxies, automatic browser reconnect) or **WebSockets (Socket.IO)** if bidirectional features (driver GPS streaming, in-ride chat) are added.
  2. **Auth & Scoping:** Authenticate connections with JWT on handshake; authorize room subscriptions using the exact same ownership logic (`ride:{id}`, `driver:available`, `admin:metrics`).
  3. **Horizontal Scaling:** Emit domain events *after* DB transaction commit (`COMMIT`-then-publish, or transactional outbox for guaranteed delivery) into **Redis Pub/Sub** (or PostgreSQL `LISTEN/NOTIFY` at moderate scale) so multiple stateless API instances push events to connected clients regardless of which instance handled the `PATCH`/`POST`.
  4. **Reconnect Consistency:** Clients fetch the latest REST snapshot on reconnect (using `Last-Event-ID` or full ride GET) to eliminate missed-event gaps.

---

## 7. API Module Boundaries & Endpoint Contracts

### 7.1 Module Boundaries

| Module | Path Prefix | Owned Tables / Concerns |
| :--- | :--- | :--- |
| `health` | `/api/health` | Liveness + PostgreSQL connectivity (`SELECT 1`). No auth. |
| `auth` | `/api/auth` | Login, JWT signing, current user session (`/me`), optional customer register. Reads/writes `User`. |
| `rides` | `/api/rides` | Booking creation, role-scoped listing & filtering, ride detail + timeline, atomic accept, status progression, cancellation. Reads/writes `Ride` & `RideStatusHistory`. |
| `admin` | `/api/admin` | Operational KPI aggregation (`groupBy` + `SUM`), customer/driver filter dropdown lists. Reads `Ride` & `User`. |

### 7.2 Standard Error Envelope

All `4xx`/`5xx` responses return a consistent JSON shape:

```json
{
  "error": {
    "code": "CONFLICT_INVALID_TRANSITION",
    "message": "Cannot transition ride from ACCEPTED to COMPLETED.",
    "details": [],
    "requestId": "req_9f2a4c..."
  }
}
```

- `400 Bad Request`: Zod validation failure (`details` contains `[{ path, message }]`), malformed JSON, invalid UUID parameter.
- `401 Unauthorized`: Missing, malformed, invalid signature, or expired JWT; invalid login credentials; inactive user.
- `403 Forbidden`: Valid user lacks required role or does not own the target resource (or non-admin attempts restricted query filters).
- `404 Not Found`: Ride ID does not exist.
- `409 Conflict`: Duplicate ride acceptance, driver already has an active ride, invalid lifecycle transition, cancelling after `STARTED`, idempotency key payload mismatch.
- `429 Too Many Requests`: Auth login rate limit exceeded.
- `500 Internal Server Error`: Generic safe message (`"An unexpected error occurred."`); internal details logged server-side with `requestId`.

*(Design choice: using `400` for input/schema errors and `409` for lifecycle/concurrency conflicts keeps client error handling crisp without mixing `422` semantics.)*

### 7.3 Endpoint Summary Table

| Method & Path | Auth / Role | Request Highlights | Success Response | Key Error Codes |
| :--- | :--- | :--- | :--- | :--- |
| `GET /api/health` | Public | — | `200 { status: "ok", db: "ok" }` | `503` (DB unreachable) |
| `POST /api/auth/login` | Public (rate-limited) | `{ email, password }` | `200 { token, expiresIn, user }` | `400`, `401`, `429` |
| `GET /api/auth/me` | Any authenticated | Bearer JWT | `200 { user }` | `401` |
| `POST /api/rides` | `CUSTOMER` | Header: optional `Idempotency-Key`. Body: `{ pickupLocation, destination, estimatedDistanceKm, requestedAt, notes? }` | `201 { ride }` (`200` on idempotent replay) | `400`, `401`, `403`, `409` |
| `GET /api/rides` | `CUSTOMER`, `DRIVER`, `ADMIN` | Query: `scope` (`available`\|`assigned`, driver only), `status`, `driverId` (admin only), `customerId` (admin only), `dateFrom` (admin only, `YYYY-MM-DD`), `dateTo` (admin only, `YYYY-MM-DD`) | `200 { rides, total }` *(pagination optional)* | `400`, `401`, `403` |
| `GET /api/rides/:id` | `CUSTOMER` (owner), `DRIVER` (available or assigned), `ADMIN` | Param: UUID `id` | `200 { ride, statusHistory }` | `400`, `401`, `403`, `404` |
| `POST /api/rides/:id/accept` | `DRIVER` | Param: UUID `id` | `200 { ride }` | `400`, `401`, `403`, `404`, `409` |
| `PATCH /api/rides/:id/status` | `DRIVER` (assigned) | Param: UUID `id`. Body: `{ status: "DRIVER_ARRIVING" \| "STARTED" \| "COMPLETED" }` | `200 { ride }` | `400`, `401`, `403`, `404`, `409` |
| `POST /api/rides/:id/cancel` | `CUSTOMER` (owner) | Param: UUID `id`. Body: `{ reason? }` | `200 { ride }` | `400`, `401`, `403`, `404`, `409` |
| `GET /api/admin/metrics` | `ADMIN` | Optional `dateFrom`, `dateTo` (`YYYY-MM-DD`, UTC) | `200 { totalRides, requestedRides, activeRides, completedRides, cancelledRides, totalCompletedRevenue }` | `400`, `401`, `403` |
| `GET /api/admin/users` | `ADMIN` | Query: `role=CUSTOMER\|DRIVER` | `200 { users: [{ id, name, email, role }] }` | `400`, `401`, `403` |

> **Query Scoping Rules (`GET /api/rides`):**
> - **`CUSTOMER`:** Always scoped to `customerId = req.user.id`. Passing `customerId` or `driverId` returns `403`.
> - **`DRIVER`:** `scope=available` returns `status = 'REQUESTED' AND driverId IS NULL`; `scope=assigned` (default) returns `driverId = req.user.id`. Passing `customerId` or `driverId` returns `403`.
> - **`ADMIN`:** Can view all rides and filter by `status`, `driverId`, `customerId`, and inclusive UTC date range `[dateFrom 00:00Z, (dateTo + 1 day) 00:00Z)` on `requestedAt`.

> **User DTO Safety:** Never include `passwordHash` in any response. All user payloads use explicit Prisma `select` projections: `{ id, name, email, role }`.

> **Note on `403` vs `404` for unauthorized ride access:** Returning `403` clearly fulfills Scenario 3 and Test Case #6 ("returns an authorization error"). UUIDv4 IDs mitigate enumeration risk.

---

## 8. Folder Structure

```text
fleetflow/
├── package.json                      # npm workspaces root + convenience scripts
├── .gitignore
├── ARCHITECTURE.md                   # This document
├── API.md                            # Complete endpoint request/response docs (Phase 5)
├── README.md                         # Setup, env vars, DB, run, test, assumptions (Phase 5)
├── docker-compose.yml                # Optional: local PostgreSQL service
│
├── packages/
│   └── shared/                       # Pure TS shared contract (zero Node/React deps)
│       ├── package.json
│       ├── tsconfig.json
│       └── src/
│           ├── index.ts
│           ├── enums.ts              # UserRole, RideStatus, ACTIVE_RIDE_STATUSES
│           ├── rideLifecycle.ts      # ALLOWED_DRIVER_TRANSITIONS, CANCELLABLE_STATUSES, helpers
│           └── schemas.ts            # Shared Zod primitives & DTO TypeScript interfaces
│
├── backend/
│   ├── package.json
│   ├── tsconfig.json
│   ├── vitest.config.ts
│   ├── .env.example
│   ├── prisma/
│   │   ├── schema.prisma             # User, Ride, RideStatusHistory + enums + indexes
│   │   ├── migrations/               # Committed SQL migrations (incl. CHECK + partial unique idx)
│   │   └── seed.ts                   # Idempotent seed (customer, 2 drivers, admin, sample rides)
│   ├── src/
│   │   ├── server.ts                 # HTTP listen + graceful shutdown (SIGINT/SIGTERM)
│   │   ├── app.ts                    # Express app factory (imported by Supertest)
│   │   ├── config/
│   │   │   └── env.ts                # Zod-validated env config (fail fast on boot)
│   │   ├── lib/
│   │   │   ├── prisma.ts             # PrismaClient singleton
│   │   │   ├── jwt.ts                # Sign/verify helpers (algorithm pinned to HS256)
│   │   │   ├── errors.ts             # AppError hierarchy (BadRequest, Unauthorized, Forbidden, NotFound, Conflict)
│   │   │   ├── fare.ts               # Minor-unit safe fare calculation helper
│   │   │   └── logger.ts             # Lightweight structured request logger
│   │   ├── middleware/
│   │   │   ├── requestId.ts          # Attach/propagate x-request-id
│   │   │   ├── authenticate.ts       # Verify Bearer JWT + active user check
│   │   │   ├── authorize.ts          # Role-gate middleware: authorize(...roles)
│   │   │   ├── validate.ts           # Zod validation for body/params/query
│   │   │   ├── rateLimiter.ts        # Login endpoint throttling
│   │   │   └── errorHandler.ts       # Centralized AppError/Zod/Prisma -> JSON error envelope
│   │   ├── modules/
│   │   │   ├── health/
│   │   │   │   └── health.routes.ts
│   │   │   ├── auth/
│   │   │   │   ├── auth.routes.ts
│   │   │   │   ├── auth.controller.ts
│   │   │   │   ├── auth.service.ts
│   │   │   │   ├── auth.repository.ts
│   │   │   │   └── auth.validators.ts
│   │   │   ├── rides/
│   │   │   │   ├── rides.routes.ts
│   │   │   │   ├── rides.controller.ts
│   │   │   │   ├── rides.service.ts
│   │   │   │   ├── rides.repository.ts
│   │   │   │   ├── rides.mapper.ts   # Explicit DTO serialization (Decimal -> number, safe User)
│   │   │   │   └── rides.validators.ts
│   │   │   └── admin/
│   │   │       ├── admin.routes.ts
│   │   │       ├── admin.controller.ts
│   │   │       ├── admin.service.ts
│   │   │       ├── admin.repository.ts
│   │   │       └── admin.validators.ts
│   │   └── types/
│   │       └── express.d.ts          # Augments Express.Request with `user` and `requestId`
│   └── tests/
│       ├── setup.ts                  # Test DB check, truncate helper, fixture factory
│       ├── unit/
│       │   ├── rideLifecycle.test.ts
│       │   └── fare.test.ts
│       └── integration/
│           ├── auth.test.ts
│           ├── rides.booking.test.ts
│           ├── rides.concurrency.test.ts
│           ├── rides.lifecycle.test.ts
│           └── admin.metrics.test.ts
│
└── frontend/
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts
    ├── index.html
    ├── .env.example                  # VITE_API_BASE_URL
    └── src/
        ├── main.tsx
        ├── index.css                 # Tailwind CSS entry
        ├── App.tsx                   # Providers (QueryClient, Auth, Router, Toast)
        ├── routes/
        │   ├── AppRouter.tsx         # Role-based route definitions
        │   └── ProtectedRoute.tsx    # Auth + role redirect guard
        ├── lib/
        │   ├── env.ts                # Validated VITE_API_BASE_URL
        │   ├── apiClient.ts          # fetch wrapper (JWT, timeout, error parsing, 401 handler)
        │   ├── queryClient.ts        # TanStack Query defaults
        │   └── format.ts             # Date/currency/distance formatting helpers
        ├── components/
        │   ├── layout/               # AppShell, Navbar, PageHeader
        │   └── ui/                   # Button, Input, Select, Textarea, Card, Badge, Table,
        │                             # ConfirmDialog, StatusTimeline, Skeleton, EmptyState, ErrorBanner
        └── features/
            ├── auth/
            │   ├── auth.api.ts
            │   ├── AuthContext.tsx
            │   ├── LoginPage.tsx
            │   └── demoAccounts.ts   # Non-secret quick-fill labels referencing seeded test users
            ├── rides/                # Shared ride API, query keys, status badges, detail timeline
            │   ├── rides.api.ts
            │   ├── rides.keys.ts
            │   ├── RideStatusBadge.tsx
            │   └── RideDetailPage.tsx
            ├── customer/
            │   ├── CustomerDashboardPage.tsx
            │   └── CreateBookingForm.tsx
            ├── driver/
            │   └── DriverDashboardPage.tsx
            └── admin/
                ├── admin.api.ts
                ├── AdminDashboardPage.tsx
                ├── MetricsGrid.tsx
                └── RidesFilterBar.tsx
```

---

## 9. Technical Risks & Security Considerations

### 9.1 Technical Risks & Mitigations

| Risk | Impact | Mitigation |
| :--- | :--- | :--- |
| **Concurrent ride acceptance race** | Two drivers assigned to the same ride or one driver holding two active rides | Atomic conditional `updateMany` inside `prisma.$transaction` + PostgreSQL partial unique index `rides_driver_single_active_idx` + `Promise.all` Supertest race test against real PostgreSQL. |
| **Duplicate booking on double-click / retry** | Duplicate charges/rides in DB | Disable submit while `isPending` + stable `Idempotency-Key` header persisted with composite unique `(customerId, idempotencyKey)` + SHA-256 payload mismatch detection. |
| **Partial index / CHECK constraint drift** | `prisma db push` omits custom SQL constraints | Enforce `prisma migrate dev` / `prisma migrate deploy` in scripts and README; document manual SQL in the migration file; verify constraints in integration tests. |
| **Floating-point fare / revenue bugs** | Values like `199.99999999` in UI or metrics | Compute fares in integer minor units in `lib/fare.ts`; store `NUMERIC(10, 2)` in PG; aggregate revenue with SQL `SUM()` (returning `0`, never `null`). |
| **Timezone off-by-one on Admin date filter** | Rides missing from selected day | Store `TIMESTAMPTZ` UTC; filter using half-open range `[dateFrom 00:00Z, nextDay 00:00Z)` instead of `23:59:59.999`. |
| **Workspace resolution hiccups (Vite / tsx / Vitest)** | Slow build debugging during assignment | Keep `packages/shared` pure TS (zero Node/React deps) and verify build + dev + test startup early in Phase 1 before writing feature code. |
| **Stale driver UI after lost race** | Driver keeps clicking an already-taken ride | On `409 Conflict` from `accept`, immediately invalidate `rides.available` query and show a clear toast/banner explaining the ride was claimed. |
| **Flaky DB integration tests** | Random test failures due to shared state | Dedicated `DATABASE_URL_TEST`; `TRUNCATE ... RESTART IDENTITY CASCADE` between tests; run integration test files sequentially (`fileParallelism: false`) while running concurrent requests *within* each test via `Promise.all`. |
| **No-op `app.listen` port collision in tests** | Supertest hangs or throws `EADDRINUSE` | Export Express `app` cleanly from `src/app.ts`; keep `app.listen()` strictly inside `src/server.ts`. |
| **PaaS reverse proxy + rate limiting** | All users share one proxy IP and hit `429` | Configure `app.set('trust proxy', 1)` via env flag when deployed behind Render/Railway/Nginx. |

### 9.2 Security Considerations

| Concern | Control Implemented in MVP | Production Hardening Note |
| :--- | :--- | :--- |
| **Broken Access Control / IDOR** | `authorize(...roles)` middleware + service-layer ownership checks (`customerId === actor.id` / `driverId === actor.id`) + strict role-scoped list filters. | Add automated authorization matrix test across all roles and endpoints. |
| **JWT Forgery & Algorithm Confusion** | Pin `algorithms: ['HS256']` on verify; enforce `JWT_SECRET` ≥ 32 chars at startup via Zod; short configurable expiry (default `1h`–`2h`). | Use asymmetric keys (`RS256`/`EdDSA`), `15m` access token + rotating refresh tokens, and token revocation list. |
| **JWT Storage (`localStorage` vs Cookie)** | MVP uses `Authorization: Bearer <jwt>` stored in `localStorage` for simple cross-origin SPA deployment and clean API/Supertest ergonomics. | Documented trade-off: `localStorage` is readable by XSS. Production should use `HttpOnly; Secure; SameSite=Lax` cookies + CSRF protection + strict CSP headers. |
| **Password Security & Enumeration** | `bcrypt` salted hashing (cost 10+, configurable); `passwordHash` excluded via explicit Prisma `select`; identical `"Invalid email or password"` error for unknown email and wrong password. | Add account lockout / CAPTCHA / MFA for production. |
| **Revoked / Deleted User Tokens** | `authenticate` middleware verifies JWT and checks active user record (`id, role, isActive`) via PK lookup (fast at assignment scale). | Cache user status briefly in Redis for high-RPS workloads. |
| **Injection & Mass Assignment** | Parameterized Prisma queries only (no string-interpolated raw SQL); Zod `.strict()` schemas pick only permitted fields before reaching services; `estimatedFare` and `status` cannot be injected on `POST /api/rides`. | Keep static analysis / lint checks on any future `$queryRawUnsafe` usage. |
| **Brute Force & Payload Abuse** | `express-rate-limit` on `POST /api/auth/login` (e.g., 10–20 req / 15 min per IP, relaxed in test env); `express.json({ limit: '100kb' })`; `helmet()` headers; explicit CORS origin allowlist (`CORS_ORIGIN`). | Add API Gateway / WAF rate limiting per IP + account email. |
| **Secrets & Credential Hygiene** | `.env` gitignored; `.env.example` holds placeholders only; demo credentials in `seed.ts` and `README.md` are clearly marked non-production dev accounts. | Secret manager (AWS Secrets Manager / Vault) and zero seeded default passwords in prod. |
| **Error & Log Leakage** | Centralized error handler strips stack traces and DB errors in `500` responses; never log `Authorization` headers, cookies, or passwords. | Add centralized log aggregation + alerting on spike in `401`/`403`/`500`. |

---

## 10. Testing Strategy (Vitest + Supertest)

### 10.1 Test Pyramids & Database Isolation

- **Unit Tests (no DB):** Pure domain logic (`rideLifecycle.ts`, `fare.ts`) — fast sub-second feedback.
- **Integration Tests (Vitest + Supertest + real PostgreSQL test DB):** Exercise full Express middleware stack, Zod validation, JWT auth, RBAC, Prisma transactions, constraints, and error handler against `DATABASE_URL_TEST`. Never mock Prisma for concurrency or metrics tests.
- **Safety guard in `tests/setup.ts`:** Refuse to run destructive `TRUNCATE` unless `NODE_ENV === 'test'` and `DATABASE_URL_TEST` points to a database name containing `test`.

### 10.2 Test Coverage Matrix (Covers All 8 Suggested Cases + Critical Scenarios)

| # | Test Case | Type | Assignment Ref |
| :--- | :--- | :--- | :--- |
| 1 | Customer creates a valid booking (`201`, server calculates `estimatedFare`, initial `REQUESTED` + history row `NULL → REQUESTED`) | Integration | §8 #1 |
| 2 | Booking creation fails when required fields are missing or distance ≤ 0 (`400` with field details) | Integration | §8 #2 |
| 3 | Only a `DRIVER` can accept a ride (`CUSTOMER` and `ADMIN` receive `403`) | Integration | §8 #3, Scenario 3 |
| 4 | Two drivers accept the same ride simultaneously via `Promise.all` (exactly one `200`, one `409`, DB row & single history entry remain consistent) | Integration | §8 #4, Scenario 1 |
| 5 | Driver attempting a second active ride while already assigned an active ride is rejected (`409`) | Integration | Bonus invariant |
| 6 | Invalid ride-status transitions are rejected (`REQUESTED → COMPLETED`, `ACCEPTED → COMPLETED`, `COMPLETED → CANCELLED`, self-transition) and DB status remains unchanged | Unit + Integration | §8 #5, Scenario 2 |
| 7 | Customer cannot view or cancel another customer's ride (`403`); driver cannot update another driver's ride (`403`); customer cannot update ride status (`403`) | Integration | §8 #6, Scenario 3 |
| 8 | Completed-ride revenue and status counts are calculated accurately (excludes `REQUESTED`, `ACTIVE`, `CANCELLED`; returns `0` when no completed rides; honors date filters) | Integration | §8 #7 |
| 9 | Missing, malformed, invalid-signature, and expired JWT tokens are rejected (`401`) | Integration | §8 #8 |
| 10 | Duplicate `POST /api/rides` with same `Idempotency-Key` and payload replays existing ride (`200`, single row); same key with modified payload returns `409` | Integration | Scenario 4 & 5 |
| 11 | Full happy-path lifecycle (`REQUESTED → ACCEPTED → DRIVER_ARRIVING → STARTED → COMPLETED`) records 5 ordered `RideStatusHistory` entries | Integration | §2, §3.4 |

*(Optional if time remains: 2–3 React Testing Library tests for `CreateBookingForm` double-submit prevention and error recovery.)*

---

## 11. Phased Development Roadmap (8–12 Hours)

Estimated total: **~10.5 hours** (+ ~1.5h buffer within the 12h budget).

| Phase | Est. Time | Key Deliverables | Exit Criteria / Verification |
| :--- | :--- | :--- | :--- |
| **Phase 1: Workspace & Data Foundation** | 1.5 h | npm workspaces (`packages/shared`, `backend`, `frontend`), TS/ESLint config, `docker-compose.yml` (PostgreSQL), `packages/shared` enums/state map/types, Prisma schema, initial migration (with manual SQL `CHECK` + partial unique index), idempotent `seed.ts`, `env.ts` Zod validator, `app.ts`/`server.ts`, `/api/health`. | `npm run dev` boots cleanly; `prisma migrate deploy` + `seed.ts` succeed twice idempotently; `GET /api/health` returns `200`. |
| **Phase 2: Backend Auth & Rides Core** | 2.5 h | Middleware (`requestId`, `helmet`, `cors`, `rateLimiter`, `authenticate`, `authorize`, `validate`, `errorHandler`), `auth` module (`login`, `me`), `fare.ts`, `rides` module (create w/ idempotency, list w/ role scoping, detail + history, atomic `accept`, `status` transitions, `cancel`), `admin` module (`metrics`, `users`). | All 11 endpoints manually smoke-tested; invalid transitions and unauthorized calls return proper `4xx` envelopes. |
| **Phase 3: Automated Testing** | 1.5 h | Vitest + Supertest harness targeting `DATABASE_URL_TEST`, unit tests (`rideLifecycle`, `fare`), integration suites covering all 11 cases in §10.2 (including true `Promise.all` concurrent acceptance race test). | `npm test` passes deterministically in green twice in a row with zero flaky tests. |
| **Phase 4: Frontend Core Workflows** | 3.5 h | `apiClient` (timeout, Bearer token, `401` handling), `AuthContext`, `ProtectedRoute`, reusable UI primitives (`components/ui`), `LoginPage` (with non-secret dev account hints), `CustomerDashboardPage` + `CreateBookingForm` (RHF + Zod + stable `Idempotency-Key` + error recovery), `RideDetailPage` (timeline + polling), `DriverDashboardPage` (available + assigned tabs, accept w/ `409` handling, step-forward action), `AdminDashboardPage` (metrics cards + multi-filter bar + responsive table). | Full manual E2E walkthrough across Customer, Driver 1, Driver 2, and Admin tabs; live polling updates customer view when driver transitions ride; responsive at desktop and mobile widths. |
| **Phase 5: Docs, Polish & Verification** | 1.5 h | `API.md` (request/response/auth/errors for all endpoints), `README.md` (setup, env vars, DB setup, run/test steps, test credentials, assumptions, known limitations, incomplete features), final cleanup (`typecheck`, `lint`, `build`, `test`), demo script prep for the 15–20 min presentation. | Fresh clone setup steps verified; `build`, `typecheck`, and `test` all pass cleanly. |

> **Optional Stretch (only after Phase 5 passes):** Pagination (`page`/`limit`), `POST /api/auth/register` (customer-only), GitHub Actions CI workflow, or OpenAPI/Swagger UI.

---

## 12. Minimum Viable Implementation (Submission Cutline)

If time gets tight near hour 8, **freeze scope immediately** and ensure every item below is complete and polished:

- [ ] PostgreSQL + Prisma schema (`User`, `Ride`, `RideStatusHistory`), migration with `CHECK` constraints & partial unique index, idempotent `seed.ts` (1 Customer, 2 Drivers, 1 Admin, sample rides across statuses).
- [ ] Backend REST API: `login`, `me`, `create ride` (server fare + idempotency key), `list/filter rides` (role-scoped), `ride detail` (with history), `accept ride` (atomic transaction), `update status` (strict transition matrix), `cancel ride` (pre-`STARTED`), `admin metrics` (`SUM` revenue + counts), `admin users` (filter dropdowns).
- [ ] Frontend SPA: Login, Customer booking + list + detail/timeline/cancel, Driver available + assigned + accept + progress status, Admin KPI cards + status/driver/customer/date filters + detail view.
- [ ] Loading, error, and empty states on all data views; double-submit prevention + timeout/retry handling on booking form; polling on active ride views.
- [ ] Automated Vitest + Supertest suite passing against real test PostgreSQL covering at minimum the 8 suggested assignment cases (including true concurrent acceptance).
- [ ] `README.md`, `API.md`, `ARCHITECTURE.md` (this file with diagrams), `.env.example` files, and clearly marked non-production test credentials.

---

## 13. Key Assumptions & Presentation Talking Points

### 13.1 Explicit Assumptions

1. **Single active ride per driver:** A driver may hold at most one ride in `ACCEPTED | DRIVER_ARRIVING | STARTED` at a time, while still viewing past `COMPLETED` and `CANCELLED` rides.
2. **Pre-`STARTED` cancellation by customer only:** Customers may cancel rides in `REQUESTED`, `ACCEPTED`, or `DRIVER_ARRIVING`. Drivers and Admins do not cancel rides in MVP (Admin override is noted as a low-effort extension).
3. **Distance input:** Estimated distance (`km`) is entered manually by the customer (positive decimal, max e.g. `500 km`), avoiding external Maps API keys and billing setup.
4. **Pricing config:** `BASE_FARE` and `PER_KM_RATE` are configured via backend environment variables (defaulting e.g. to `50.00` base + `15.00/km`, currency formatted via UI config) and snapshotted onto `Ride.estimatedFare` at creation time.
5. **Admin date filter basis:** Date range filters (`dateFrom`, `dateTo`) apply to `requestedAt` (scheduled pickup date) in UTC using half-open day bounds `[dateFrom, dateTo + 1 day)`.
6. **Seeded accounts for auth:** No self-signup in core MVP; evaluators sign in using seeded dev accounts (1 Customer, 2 Drivers to demo race/ownership scenarios, 1 Admin).
7. **Revenue definition:** Only `COMPLETED` rides contribute to `totalCompletedRevenue`; cancelled/active/requested rides are excluded.

### 13.2 Presentation Prep (15–20 Min Brief Mapping — §10)

All 11 required presentation topics map directly to sections in this document:
1. Demo → Customer creates ride, Driver A/B race or accept, Driver progresses status while Customer tab polls live, Admin inspects metrics & filters.
2. Architecture → §2.1 & §2.2
3. Database design & indexes → §4
4. API design & error contract → §7
5. Auth & RBAC → §3.2, §7.3, §9.2
6. Preventing duplicate acceptance → §6.1 (sequence diagram + live test)
7. Error handling & retry safety → §6.2 & §7.2
8. Testing approach → §10
9. Deployment approach → Independent deploy of `frontend` (static CDN e.g. Vercel/Netlify) and `backend` (container/Node host e.g. Render/Railway) + managed PostgreSQL; `prisma migrate deploy` on release.
10. Known limitations → Polling delay vs push, manual distance, no payment/notification pipeline, no driver profile/vehicle entities, `localStorage` JWT tradeoff.
11. Production scale improvements → §6.3 (SSE/WebSockets + Redis Pub/Sub), transactional outbox + SQS notifications, dynamic pricing rules table, read replicas / materialized views for analytics, rate limiting per user/IP, OpenTelemetry tracing.

> **One technical decision I would change after completing the project:**  
> Moving JWT storage from `localStorage` + `Authorization` header to **`HttpOnly; Secure; SameSite=Lax` cookies with short-lived access tokens (15 min) and rotating refresh tokens** (with matching CSRF strategy). `localStorage` was chosen for speed and clean cross-origin SPA setup in an 8–12h assignment, whereas cookie-backed sessions meaningfully shrink XSS token-exfiltration risk in production.

---

*Status: Architecture design complete. Awaiting next implementation instruction before scaffolding code.*
