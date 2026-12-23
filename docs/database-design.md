# FleetFlow — Database Design

> **Database / ORM:** PostgreSQL + Prisma ORM `6.19.3`  
> **Schema Source:** [backend/prisma/schema.prisma](../backend/prisma/schema.prisma)  
> **Applied Migrations:** [20261221114500_init](../backend/prisma/migrations/20261221114500_init/migration.sql), [20261221124500_add_ride_idempotency](../backend/prisma/migrations/20261221124500_add_ride_idempotency/migration.sql)  
> **Current Status:** Schema validated, both migrations applied to PostgreSQL (`prisma migrate status` up to date), and demo accounts/sample rides seeded via `npm run db:seed`.

---

## 1. Entity Relationship Diagram

```mermaid
erDiagram
    USER ||--o{ RIDE : "books as customer (customer_id)"
    USER ||--o{ RIDE : "accepts as driver (driver_id, nullable)"
    RIDE ||--|{ RIDE_STATUS_HISTORY : "tracks transitions (ride_id)"
    USER ||--o{ RIDE_STATUS_HISTORY : "performs change (changed_by)"

    USER {
        uuid id PK
        varchar_120 name
        varchar_254 email UK
        varchar_255 password_hash
        user_role role "CUSTOMER | DRIVER | ADMIN"
        timestamptz created_at
        timestamptz updated_at
    }

    RIDE {
        uuid id PK
        uuid customer_id FK "NOT NULL"
        uuid driver_id FK "NULL until accepted"
        varchar_255 pickup
        varchar_255 destination
        decimal_8_2 estimated_distance "km"
        decimal_10_2 estimated_fare "server snapshot"
        ride_status status "default REQUESTED"
        timestamptz requested_at "UTC"
        varchar_500 notes "NULL optional"
        varchar_100 idempotency_key "NULL optional"
        char_64 request_fingerprint "NULL SHA-256"
        timestamptz created_at
        timestamptz updated_at
    }

    RIDE_STATUS_HISTORY {
        uuid id PK
        uuid ride_id FK "NOT NULL"
        ride_status previous_status "NULL on creation"
        ride_status new_status "NOT NULL"
        uuid changed_by FK "NOT NULL"
        timestamptz timestamp "append-only UTC"
    }
```

### PostgreSQL Enums

| Enum Type (SQL) | Prisma Enum | Allowed Values |
| :--- | :--- | :--- |
| `user_role` | `UserRole` | `CUSTOMER`, `DRIVER`, `ADMIN` |
| `ride_status` | `RideStatus` | `REQUESTED`, `ACCEPTED`, `DRIVER_ARRIVING`, `STARTED`, `COMPLETED`, `CANCELLED` |

---

## 2. `User` Entity

Maps to table **`users`**. Represents all platform accounts across the three roles.

| Prisma Field | SQL Column | SQL Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `UUID` | `PRIMARY KEY`, `@default(uuid())` | Native 16-byte PostgreSQL UUIDv4. Prevents sequential ID enumeration. |
| `name` | `name` | `VARCHAR(120)` | `NOT NULL` | Display name for bookings, driver views, and admin tables. |
| `email` | `email` | `VARCHAR(254)` | `NOT NULL`, `UNIQUE` | RFC 5321 max length. Normalized lowercase in app/seed; backed by `uq_users_email_lower`. |
| `passwordHash` | `password_hash` | `VARCHAR(255)` | `NOT NULL` | Stores salted `bcrypt` hash (60 chars today; headroom for Argon2id). Never returned in API responses. |
| `role` | `role` | `user_role` | `NOT NULL`, `DEFAULT 'CUSTOMER'` | Role enum; explicitly set during seeding and future account creation. |
| `createdAt` | `created_at` | `TIMESTAMPTZ(3)` | `NOT NULL`, `DEFAULT CURRENT_TIMESTAMP` | Managed by PostgreSQL/Prisma in UTC. |
| `updatedAt` | `updated_at` | `TIMESTAMPTZ(3)` | `NOT NULL`, `@updatedAt` | Updated automatically by Prisma ORM writes. |

**Prisma relations:** `customerRides` (`@relation("CustomerRides")`), `driverRides` (`@relation("DriverRides")`), `statusChanges` (`@relation("StatusChangesByUser")`).

---

## 3. `Ride` Entity

Maps to table **`rides`**. Stores each ride booking, its current lifecycle state, and server-calculated fare snapshot.

| Prisma Field | SQL Column | SQL Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `UUID` | `PRIMARY KEY`, `@default(uuid())` | Native PostgreSQL UUIDv4. |
| `customerId` | `customer_id` | `UUID` | `NOT NULL`, FK → `users(id)` | Booking owner (always required). |
| `driverId` | `driver_id` | `UUID` | `NULL`, FK → `users(id)` | `NULL` while `REQUESTED` (unassigned); populated when accepted by a driver. |
| `pickup` | `pickup` | `VARCHAR(255)` | `NOT NULL` | Pickup location text. |
| `destination` | `destination` | `VARCHAR(255)` | `NOT NULL` | Destination text. |
| `estimatedDistance` | `estimated_distance` | `DECIMAL(8,2)` | `NOT NULL`, `CHECK (> 0)` | Distance in kilometers; exact numeric type avoids float errors. |
| `estimatedFare` | `estimated_fare` | `DECIMAL(10,2)` | `NOT NULL`, `CHECK (>= 0)` | Authoritative fare snapshot computed server-side at booking time. |
| `status` | `status` | `ride_status` | `NOT NULL`, `DEFAULT 'REQUESTED'` | Current ride lifecycle state. |
| `requestedAt` | `requested_at` | `TIMESTAMPTZ(3)` | `NOT NULL` | Customer's requested pickup date/time in UTC. |
| `notes` | `notes` | `VARCHAR(500)` | `NULL` | Optional pickup instructions/notes. |
| `idempotencyKey` | `idempotency_key` | `VARCHAR(100)` | `NULL` | Optional client `Idempotency-Key` (composite unique with `customer_id`; added in `20261221124500_add_ride_idempotency`). |
| `requestFingerprint` | `request_fingerprint` | `CHAR(64)` | `NULL` | SHA-256 hex digest of canonical booking payload to detect mismatched key reuse (`409 CONFLICT_IDEMPOTENCY_KEY_REUSED`). |
| `createdAt` | `created_at` | `TIMESTAMPTZ(3)` | `NOT NULL`, `DEFAULT CURRENT_TIMESTAMP` | Record creation time (UTC). |
| `updatedAt` | `updated_at` | `TIMESTAMPTZ(3)` | `NOT NULL`, `@updatedAt` | Last modification time (UTC). |

**Normalization choice:** No redundant `customerName`, `driverName`, `acceptedAt`, `driverArrivingAt`, `startedAt`, or `completedAt` columns are stored on `rides`. Names are joined from `users`, and all lifecycle timestamps live exclusively in `ride_status_history`.

---

## 4. `RideStatusHistory` Entity

Maps to table **`ride_status_history`**. Append-only audit log capturing every status transition in chronological order.

| Prisma Field | SQL Column | SQL Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `UUID` | `PRIMARY KEY`, `@default(uuid())` | Native PostgreSQL UUIDv4. |
| `rideId` | `ride_id` | `UUID` | `NOT NULL`, FK → `rides(id)` | Parent ride. |
| `previousStatus` | `previous_status` | `ride_status` | `NULL` | `NULL` for the initial creation event (`NULL → REQUESTED`); populated on all subsequent transitions. |
| `newStatus` | `new_status` | `ride_status` | `NOT NULL` | Status entered by this event. Must differ from `previous_status`. |
| `changedBy` | `changed_by` | `UUID` | `NOT NULL`, FK → `users(id)` | Actor who triggered the transition. Prisma relation is named `changedByUser`. |
| `timestamp` | `timestamp` | `TIMESTAMPTZ(3)` | `NOT NULL`, `DEFAULT CURRENT_TIMESTAMP` | Immutable event timestamp (UTC). Intentionally has no `updatedAt`. |

---

## 5. Foreign Key Relationships

| Constraint Name | Child Column | Parent Column | `ON DELETE` | `ON UPDATE` | Rationale |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `rides_customer_id_fkey` | `rides.customer_id` | `users.id` | `RESTRICT` | `CASCADE` | Protects booking and revenue history from accidental deletion of a customer account. |
| `rides_driver_id_fkey` | `rides.driver_id` | `users.id` | `RESTRICT` | `CASCADE` | Prevents nulling out historical driver attribution on assigned/completed rides (would break status/driver coherence). |
| `ride_status_history_changed_by_fkey` | `ride_status_history.changed_by` | `users.id` | `RESTRICT` | `CASCADE` | Preserves actor accountability in the immutable audit log. |
| `ride_status_history_ride_id_fkey` | `ride_status_history.ride_id` | `rides.id` | `CASCADE` | `CASCADE` | History records belong exclusively to their parent ride and have no independent meaning if a ride is purged (e.g., test cleanup). |

> **Application-level role invariant:** Foreign keys guarantee row existence in `users`, not the user's `role`. The service layer must verify that `customer_id` references a `CUSTOMER` user and `driver_id` references a `DRIVER` user.

---

## 6. Database Indexes

| Table | Index Name | Definition | Type | Target Queries |
| :--- | :--- | :--- | :--- | :--- |
| `users` | `users_email_key` | `(email)` | UNIQUE BTREE | Login lookup (`WHERE email = $1`) and unique email guard. |
| `users` | `uq_users_email_lower` *(SQL)* | `(LOWER(email))` | UNIQUE BTREE | Case-insensitive duplicate-email protection. |
| `users` | `idx_users_role_name` | `(role, name)` | BTREE | Admin filter dropdown queries (`WHERE role = 'DRIVER' ORDER BY name`). |
| `rides` | `idx_rides_status_created_at` | `(status, created_at DESC)` | BTREE | Driver available queue (`REQUESTED`), Admin status filter, metrics `GROUP BY status` and completed-ride revenue scan. |
| `rides` | `idx_rides_customer_created_at` | `(customer_id, created_at DESC)` | BTREE | Customer booking list sorted newest first. |
| `rides` | `idx_rides_driver_status_created_at` | `(driver_id, status, created_at DESC)` | BTREE | Driver assigned rides, active-ride check, and Admin driver filter. |
| `rides` | `idx_rides_created_at` | `(created_at DESC)` | BTREE | Default unfiltered Admin bookings list sorted newest first. |
| `rides` | `idx_rides_requested_at` | `(requested_at)` | BTREE | Admin pickup-date filtering (`requested_at >= $1 AND requested_at < $2`). |
| `rides` | `uq_rides_driver_single_active` *(SQL)* | `(driver_id) WHERE status IN ('ACCEPTED','DRIVER_ARRIVING','STARTED')` | PARTIAL UNIQUE | Guarantees at most **one active ride per driver** even under concurrent accepts. |
| `rides` | `uq_rides_customer_idempotency_key` | `(customer_id, idempotency_key)` | UNIQUE BTREE | Prevents duplicate ride creation on network retries or double-submits while allowing multiple `NULL` keys. |
| `ride_status_history` | `idx_ride_status_history_ride_timestamp` | `(ride_id, timestamp ASC)` | BTREE | Chronological ride status timeline (`WHERE ride_id = $1 ORDER BY timestamp ASC`). |
| `ride_status_history` | `idx_ride_status_history_changed_by` | `(changed_by)` | BTREE | FK enforcement index when deleting/checking users and actor-level audit queries. |

*Indexes intentionally omitted:*
- Standalone `status`, `customer_id`, or `driver_id` indexes (already covered as leading columns of composite indexes).
- Text indexes on `pickup`, `destination`, or `notes` (no substring/full-text search in MVP).

---

## 7. Data Integrity Considerations

### 7.1 Custom SQL Constraints (`migration.sql`)

Prisma schema syntax does not natively declare `CHECK` constraints, expression indexes, or partial unique indexes. These invariants are appended directly to [migration.sql](../backend/prisma/migrations/20261221114500_init/migration.sql) and must be applied via `prisma migrate deploy` (never `prisma db push` in production):

- `chk_rides_estimated_distance_positive`: `estimated_distance > 0`
- `chk_rides_estimated_fare_non_negative`: `estimated_fare >= 0`
- `chk_rides_status_driver_coherence`:
  - `REQUESTED` requires `driver_id IS NULL`
  - `ACCEPTED`, `DRIVER_ARRIVING`, `STARTED`, and `COMPLETED` require `driver_id IS NOT NULL`
  - `CANCELLED` permits either `NULL` or assigned `driver_id`
- `chk_history_status_changed`: `previous_status IS DISTINCT FROM new_status` (permits `NULL → REQUESTED`, blocks no-op self-transitions)
- `uq_rides_driver_single_active`: enforces at most one active ride (`ACCEPTED | DRIVER_ARRIVING | STARTED`) per driver
- `uq_users_email_lower`: prevents case-variant duplicates such as `User@example.com` and `user@example.com`

### 7.2 Transactional & Concurrency Rules (Implemented Service Layer)

1. **Ride creation (`createRide`):** Checks `(customer_id, idempotency_key)` when `Idempotency-Key` is supplied (comparing SHA-256 `request_fingerprint`), then inserts `rides` (`REQUESTED`, `driver_id = NULL`) and initial `ride_status_history` (`NULL → REQUESTED`) inside one `prisma.$transaction`. Concurrent duplicate `P2002` races on `uq_rides_customer_idempotency_key` are caught and replayed safely.
2. **Duplicate ride acceptance protection (`acceptRideAtomically`):** Executes an atomic conditional update inside `prisma.$transaction`:
   `UPDATE rides SET driver_id = $driverId, status = 'ACCEPTED', updated_at = NOW() WHERE id = $rideId AND status = 'REQUESTED' AND driver_id IS NULL`.
   Verifies `count === 1` before inserting the `REQUESTED → ACCEPTED` history row. Maps `count === 0` to `409 Conflict` (or `404` if missing), and maps PostgreSQL unique violation `P2002` on `uq_rides_driver_single_active` to `409 CONFLICT_DRIVER_HAS_ACTIVE_RIDE`.
3. **Status updates & cancellations:** `updateRideStatusAtomically` includes `driverId` and expected previous `status` in the conditional `updateMany`, and `cancelLockedRide` acquires a `SELECT … FOR UPDATE` row lock before verifying ownership and pre-`STARTED` status. Both write the matching `ride_status_history` row in the same transaction.
4. **Revenue & date filtering:** Aggregates completed-ride revenue directly in PostgreSQL using `SUM(estimated_fare) WHERE status = 'COMPLETED'` (coalescing `NULL` to `0.00`). Filters dates using half-open UTC ranges `[dateFrom 00:00Z, (dateTo + 1 day) 00:00Z)`.
5. **Timestamp discipline:** Prisma's `@updatedAt` runs on ORM mutations (`update`, `updateMany`), **not** raw SQL `UPDATE` statements — any future raw SQL update must explicitly set `updated_at = NOW()`.

### 7.3 Optional Future Schema Extensions (Not Currently in `schema.prisma`)

- `Ride.bookingCode` for shorter human-readable display IDs.
- `Ride.cancellationReason` or `RideStatusHistory.note` for audit context on cancellations.
- `User.isActive` for soft account deactivation without hard deletes.
