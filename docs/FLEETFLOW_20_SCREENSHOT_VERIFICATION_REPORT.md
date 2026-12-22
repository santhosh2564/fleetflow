# FleetFlow — Complete 20-Screenshot UI Verification, Documentation & Assignment Compliance Audit

**Audit Date:** 2026-12-22  
**Assignment Reference:** `Arioor Project Assignment.pdf` (*Full-Stack Developer Project Assignment — Mini Fleet Booking and Tracking Platform*)  
**Repository:** `fleetflow/` (branch `master`, clean working tree prior to documentation output)  
**Runtime Environment:** Express 5 (`http://localhost:4000`), Vite + React 19 (`http://localhost:5173`), PostgreSQL 16 (`localhost:5432`), headless Chromium (`chromium-1260`), Node `v26.8.1`, npm `v12.2.0`

---

## 1. Executive Summary

This report documents a complete visual, functional, and compliance audit of **FleetFlow** against the original Arioor Full-Stack Developer Project Assignment. All 20 required screenshots were captured from the live running application using headless Chromium against PostgreSQL 16, with **0 browser console errors**, **0 uncaught page errors**, and **0 unexpected network failures**.

- **Core Application Completeness:** All mandatory runtime features—JWT authentication, Customer booking/tracking/cancellation, Driver queue/atomic acceptance/step-by-step lifecycle updates, Admin metrics/multi-filter bookings/users directory, backend RBAC, resource ownership isolation, idempotent booking creation, and database integrity constraints—are implemented and verified.
- **Database Integrity:** Pre- and post-capture database snapshots match identically (`3` users, `4` rides, `10` status-history rows, `₹326.00` completed-ride revenue). Temporary verification records created for Screenshot 08 and Screenshot 10 (`Temp Verification Driver` and ride `6311abe6-c9d6-4144-adf7-afe61ae60b2c`) were removed cleanly before Admin verification and final snapshot.
- **Remaining Submission Gaps:** While the runtime application and 72-test backend suite satisfy the functional assignment, `README.md` is missing explicit test instructions, detailed API request/response/error schemas, an Assumptions section, and a Features Not Completed section. Additionally, `docs/architecture.md` and `docs/database-design.md` contain outdated "Planned" notes from before Sprint 1–3 completion, and the Admin **All Rides** table exhibits inner horizontal clipping at `1440×900`.

---

## 2. Application Overview

FleetFlow is a modular monolith consisting of an independent React SPA (`frontend/`) and an independent Express REST API (`backend/`) backed by PostgreSQL (`prisma/schema.prisma`).

- **Customers** authenticate, submit ride requests with server-calculated fares (`₹50.00` base + `₹15.00/km`), monitor live ride status via 5-second TanStack Query polling, inspect chronological status history, and cancel rides prior to `STARTED`.
- **Drivers** view unassigned `REQUESTED` rides, atomically accept a single active ride (enforced by conditional `UPDATE` + PostgreSQL partial unique index `uq_rides_driver_single_active`), and advance the ride strictly through `ACCEPTED → DRIVER_ARRIVING → STARTED → COMPLETED`.
- **Administrators** monitor platform KPIs and completed-ride revenue, filter all bookings by search text, status, driver, customer, and UTC date range, inspect full ride audit trails, and view the user directory.

---

## 3. Technology Stack

| Layer | Technologies Used |
| :--- | :--- |
| **Frontend** | React `19.3.1`, TypeScript `~5.9.3`, Vite `8.4.5`, Tailwind CSS `4.3.5` (`@tailwindcss/vite`), React Router `8.5.5`, TanStack Query `5.108.9`, React Hook Form `7.94.0`, Zod `4.6.7`, Lucide React `1.94.0` |
| **Backend** | Node.js `v26.8.1` (ESM / `NodeNext`), Express `5.3.0`, TypeScript `~5.9.3`, Zod `4.6.7`, Prisma ORM `6.19.3`, `jsonwebtoken` `9.0.3` (`HS256`), `bcrypt` `6.0.0`, `helmet` `9.0.0`, `cors` `2.8.6`, `express-rate-limit` `8.7.6` |
| **Database** | PostgreSQL 16 (`docker-compose.yml` / local), Prisma Migrate (`2` applied migrations) |
| **Testing & Tooling** | Vitest `5.1.2`, `@vitest/coverage-v8`, Supertest `7.3.2`, ESLint `10.17.0`, Prettier `3.10.3` |

---

## 4. User Roles

| Role | Seeded Demo Account | Workspace Base Route | Primary Capabilities |
| :--- | :--- | :--- | :--- |
| `CUSTOMER` | `customer@fleetflow.demo` | `/customer` | Create rides, view own bookings & timelines, cancel pre-`STARTED` rides |
| `DRIVER` | `driver@fleetflow.demo` | `/driver` | View `REQUESTED` queue, accept 1 active ride atomically, advance lifecycle |
| `ADMIN` | `admin@fleetflow.demo` | `/admin` | View KPIs & completed revenue, filter/paginate all rides, inspect users |

*(For Screenshots 08 and 10, an isolated temporary driver `Temp Verification Driver` was used and cleaned up because `driver@fleetflow.demo` already held seeded active ride `#1000…0002`.)*

---

## 5. Screenshot Index

| # | Filename | Screen / State | Role | Viewport | Result |
| :---: | :--- | :--- | :--- | :---: | :---: |
| 01 | `01-login-screen.png` | Login Screen | Unauthenticated | `1440×900` | PASS |
| 02 | `02-customer-dashboard.png` | Customer Dashboard | `CUSTOMER` | `1440×900` | PASS |
| 03 | `03-customer-create-ride.png` | Customer Create Ride Form | `CUSTOMER` | `1440×900` | PASS |
| 04 | `04-customer-ride-listing.png` | Customer Ride Listing | `CUSTOMER` | `1440×900` | PASS |
| 05 | `05-customer-active-ride-details.png` | Customer Active Ride Details | `CUSTOMER` | `1440×900` | PASS |
| 06 | `06-customer-cancelled-ride-details.png` | Customer Cancelled Ride Details | `CUSTOMER` | `1440×900` | PASS |
| 07 | `07-driver-dashboard.png` | Driver Dashboard | `DRIVER` | `1440×900` | PASS |
| 08 | `08-driver-available-rides.png` | Driver Available Rides | `DRIVER` | `1440×900` | PASS |
| 09 | `09-driver-assigned-rides.png` | Driver Assigned Rides | `DRIVER` | `1440×900` | PASS |
| 10 | `10-driver-ride-in-progress.png` | Driver Ride In Progress (`STARTED`) | `DRIVER` | `1440×900` | PASS |
| 11 | `11-driver-completed-ride.png` | Driver Completed Ride | `DRIVER` | `1440×900` | PASS |
| 12 | `12-admin-dashboard-metrics.png` | Admin Dashboard and Metrics | `ADMIN` | `1440×900` | PASS |
| 13 | `13-admin-all-rides.png` | Admin All Rides | `ADMIN` | `1440×900` | PASS |
| 14 | `14-admin-drivers-customers.png` | Admin Drivers and Customers | `ADMIN` | `1440×900` | PASS |
| 15 | `15-admin-ride-details.png` | Admin Ride Details | `ADMIN` | `1440×900` | PASS |
| 16 | `16-unauthorized-access.png` | Unauthorized Access (`403`) | `CUSTOMER` | `1440×900` | PASS |
| 17 | `17-invalid-login-validation-error.png` | Invalid Login Error (`401`) | Unauthenticated | `1440×900` | PASS |
| 18 | `18-ride-lifecycle-status-history.png` | Ride Lifecycle & Status History | `CUSTOMER` | `1440×900` | PASS |
| 19 | `19-responsive-customer-interface.png` | Responsive Customer Interface | `CUSTOMER` | `390×844` | PASS |
| 20 | `20-responsive-driver-admin-interface.png` | Responsive Admin Interface | `ADMIN` | `390×844` | PASS |

---

## 6. Detailed Explanation of Screens 01–20

### Screenshot 01 — Login Screen

![Screenshot 01 — Login Screen](screenshots/01-login-screen.png)

- **Screen Name:** Login Screen  
- **User Role:** Unauthenticated  
- **Route / URL:** `/login`  
- **Purpose:** Authenticates users into their role-specific workspace (`CUSTOMER`, `DRIVER`, or `ADMIN`).  
- **Main UI Components:** Top header with FleetFlow brand link and `Back to overview` link; dark navy role-based access summary panel listing Customer Portal, Driver Console, and Admin Control; sign-in card with email input, password input with show/hide visibility toggle (`aria-pressed`), `Sign in` submit button, and session-storage notice.  
- **Available User Actions:** Enter email/password, toggle password visibility, submit credentials, return to `/`.  
- **API Endpoint(s) Used:** `POST /api/auth/login` (and `GET /api/auth/me` on initial page load if a token is stored in `sessionStorage`).  
- **Backend Behavior:** `auth.validators.ts` trims and lowercases email; `auth.service.ts` looks up the user by email, compares `bcrypt` hash (or a dummy hash to prevent timing enumeration), and issues an `HS256` JWT (`JWT_EXPIRES_IN=1h`). `createLoginRateLimiter` limits login attempts to 10 per 15 minutes per IP.  
- **Database Information Displayed / Modified:** Reads `users` table (`id`, `name`, `email`, `password_hash`, `role`) on login; no writes.  
- **Validation & Security Behavior:** Client-side React Hook Form + Zod (`loginFormSchema`) validates email format and non-empty password; backend rejects malformed bodies (`400`) and invalid credentials (`401 INVALID_CREDENTIALS`); `passwordHash` is never returned; token is stored in tab-scoped `sessionStorage`.  
- **Actual Test Result:** **PASS**

---

### Screenshot 02 — Customer Dashboard

![Screenshot 02 — Customer Dashboard](screenshots/02-customer-dashboard.png)

- **Screen Name:** Customer Dashboard  
- **User Role:** `CUSTOMER` (`Demo Customer`)  
- **Route / URL:** `/customer`  
- **Purpose:** Provides an overview of the customer's active booking, aggregate trip counts, and recent ride history.  
- **Main UI Components:** Persistent navy sidebar (`Dashboard`, `Create Ride`, `My Rides`, account footer with `Sign out`); sticky header with `Create Ride` CTA; 3 KPI cards (`Current Ride`: `#1000…0002`, `Total Bookings`: `4`, `Completed Trips`: `1`); highlighted `Current Ride Status` card with `Accepted` badge, `Demo Driver`, `₹170.00`, and `Track Ride` button; `Recent Rides` card listing the latest 4 bookings.  
- **Available User Actions:** Navigate to `Create Ride`, `My Rides`, or individual ride details (`Track Ride` / `Details`), manually click `Refresh`, or sign out.  
- **API Endpoint(s) Used:** `GET /api/rides`  
- **Backend Behavior:** `rides.service.ts` scopes `where.customerId = actor.id` and returns paginated rides sorted by `createdAt DESC` with driver name (no driver email).  
- **Database Information Displayed / Modified:** Reads `rides` and joined `users` (`driver.name`) for the authenticated customer (`4` seeded rides).  
- **Validation & Security Behavior:** Protected by `ProtectedRoute` (`allowedRoles={['CUSTOMER']}`) on frontend and `authenticate` + `authorize(CUSTOMER, DRIVER, ADMIN)` + customer-ID scoping on backend. Auto-polls every 5 seconds while any ride is non-terminal (`refetchIntervalInBackground: false`).  
- **Actual Test Result:** **PASS**

---

### Screenshot 03 — Customer Create Ride Form

![Screenshot 03 — Customer Create Ride Form](screenshots/03-customer-create-ride.png)

- **Screen Name:** Customer Create Ride Form  
- **User Role:** `CUSTOMER` (`Demo Customer`)  
- **Route / URL:** `/customer/book`  
- **Purpose:** Allows a customer to submit a new ride request with validated trip inputs and duplicate-submission protection.  
- **Main UI Components:** `Create Ride Request` card with required `Pickup location`, `Destination`, `Estimated distance (km)`, `Requested date`, `Requested time`, `Optional notes` textarea with live `0/500` character counter, server-fare informational banner, `Cancel` link, and `Request Ride` submit button.  
- **Available User Actions:** Fill trip fields, submit form (`Request Ride`), or cancel back to `/customer/bookings`.  
- **API Endpoint(s) Used:** `POST /api/rides` (with `Idempotency-Key` header).  
- **Backend Behavior:** `createRideBodySchema` validates strings, distance (`> 0`, `<= 1000`, `<= 2` decimals), ISO-8601 `requestedAt` (not >5 min in past), and `pickup !== destination`. `calculateEstimatedFare` computes `50.00 + distance × 15.00` in integer cents (`11.00 km` → `₹215.00`). Inside `prisma.$transaction`, `createRideWithHistory` inserts the `rides` row (`REQUESTED`, `driverId: null`) and initial `ride_status_history` row (`NULL → REQUESTED`), keyed by `(customerId, idempotencyKey)` + SHA-256 `requestFingerprint`.  
- **Database Information Displayed / Modified:** Inserts 1 row into `rides` and 1 row into `ride_status_history` (for this audit, temporary ride `6311abe6-c9d6-4144-adf7-afe61ae60b2c` was created with HTTP `201` and deleted after Screenshot 10).  
- **Validation & Security Behavior:** `CUSTOMER` role required (`403` for Driver/Admin); client-supplied `estimatedFare`, `status`, `customerId`, or `driverId` rejected (`400`); submit button disables while `isPending` and reuses the same `Idempotency-Key` across retries until server success.  
- **Actual Test Result:** **PASS**

---

### Screenshot 04 — Customer Ride Listing

![Screenshot 04 — Customer Ride Listing](screenshots/04-customer-ride-listing.png)

- **Screen Name:** Customer Ride Listing (`My Rides`)  
- **User Role:** `CUSTOMER` (`Demo Customer`)  
- **Route / URL:** `/customer/bookings`  
- **Purpose:** Displays all bookings placed by the customer with status filtering and detail navigation.  
- **Main UI Components:** Header with `Refresh` and `Create Ride` buttons; status filter pill bar (`All`, `Requested`, `Accepted`, `Driver Arriving`, `In Progress`, `Completed`, `Cancelled`); desktop table showing `Booking ID`, `Pickup`, `Destination`, `Requested`, `Fare`, `Status` badge, and `Details →` link.  
- **Available User Actions:** Filter rides by status, refresh list, create a new ride, or open ride details.  
- **API Endpoint(s) Used:** `GET /api/rides` (and `GET /api/rides?status=<STATUS>` when filtered).  
- **Backend Behavior:** Filters strictly by `customerId = actor.id` and optional `status`; rejects restricted admin/driver query parameters (`driverId`, `customerId`, `scope`, `dateFrom`, `dateTo`, `search`) with `403 FORBIDDEN`.  
- **Database Information Displayed / Modified:** Reads `rides` for `Demo Customer` (`#1000…0001` through `#1000…0004`).  
- **Validation & Security Behavior:** Customers only see their own bookings; 5-second polling pauses when all listed rides are terminal.  
- **Actual Test Result:** **PASS**

---

### Screenshot 05 — Customer Active Ride Details

![Screenshot 05 — Customer Active Ride Details](screenshots/05-customer-active-ride-details.png)

- **Screen Name:** Customer Active Ride Details  
- **User Role:** `CUSTOMER` (`Demo Customer`)  
- **Route / URL:** `/customer/bookings/10000000-0000-4000-8000-000000000002`  
- **Purpose:** Shows live status, assigned driver, server-calculated fare, and chronological history for an active booking.  
- **Main UI Components:** Header with `My Rides` back link, short ID `#1000…0002`, `Accepted` badge, polling indicator (`Auto-refreshing every 5 seconds`), `Refresh` button, and `Cancel Ride` danger button; `Trip Details` card (pickup, destination, requested time, `8.00 km` distance snapshot, notes, created/updated timestamps); `Estimated Fare` card (`₹170.00`); `Assigned Driver` card (`Demo Driver`); `Status History` timeline (`Created → Requested`, `Requested → Accepted`).  
- **Available User Actions:** Refresh manually, click `Cancel Ride` (opens confirmation modal; enabled only in `REQUESTED`, `ACCEPTED`, `DRIVER_ARRIVING`), or navigate back to `My Rides`.  
- **API Endpoint(s) Used:** `GET /api/rides/:id` (and `POST /api/rides/:id/cancel` when cancelling).  
- **Backend Behavior:** `getRideById` loads the ride and ordered `ride_status_history` (`timestamp ASC`), verifies `ride.customerId === actor.id`, and omits `driver.email` for non-admin callers.  
- **Database Information Displayed / Modified:** Reads `rides`, `ride_status_history`, and `users` for `#1000…0002`.  
- **Validation & Security Behavior:** Another customer requesting this UUID receives `403 FORBIDDEN`; invalid UUIDs return `400`; missing UUIDs return `404`.  
- **Actual Test Result:** **PASS**

---

### Screenshot 06 — Customer Cancelled Ride Details

![Screenshot 06 — Customer Cancelled Ride Details](screenshots/06-customer-cancelled-ride-details.png)

- **Screen Name:** Customer Cancelled Ride Details  
- **User Role:** `CUSTOMER` (`Demo Customer`)  
- **Route / URL:** `/customer/bookings/10000000-0000-4000-8000-000000000004`  
- **Purpose:** Displays the terminal cancelled state, cancellation audit trail, and absence of cancellation controls.  
- **Main UI Components:** Header with `Cancelled` badge and `Final status reached — live polling stopped.`; `Trip Details` card (`Riverside Mall East` → `Sunset Apartments Block C`, `6.20 km`, note `"Cancelled due to schedule change."`); `Estimated Fare` (`₹143.00`); `Assigned Driver` card (`No driver was assigned before this ride was cancelled.`); `Status History` timeline (`Created → Requested` and `Requested → Cancelled` by `Demo Customer [Customer]`).  
- **Available User Actions:** `Refresh` or `My Rides` back navigation (`Cancel Ride` button is hidden for terminal/started states).  
- **API Endpoint(s) Used:** `GET /api/rides/:id`  
- **Backend Behavior:** `canCustomerCancel` permits cancellation only in `REQUESTED`, `ACCEPTED`, or `DRIVER_ARRIVING`. Once `STARTED`, `COMPLETED`, or `CANCELLED`, `POST /api/rides/:id/cancel` uses `SELECT … FOR UPDATE` and returns `409 CONFLICT_CANNOT_CANCEL`.  
- **Database Information Displayed / Modified:** Reads `rides` and `ride_status_history` for `#1000…0004`.  
- **Validation & Security Behavior:** Terminal state stops background polling and prevents duplicate cancellation (`409`).  
- **Actual Test Result:** **PASS**

---

### Screenshot 07 — Driver Dashboard

![Screenshot 07 — Driver Dashboard](screenshots/07-driver-dashboard.png)

- **Screen Name:** Driver Dashboard  
- **User Role:** `DRIVER` (`Demo Driver`)  
- **Route / URL:** `/driver`  
- **Purpose:** Gives the driver an immediate view of open ride requests, their current active assignment, completed trip count, and quick status transition control.  
- **Main UI Components:** Driver sidebar (`Dashboard`, `Available Rides`, `Assigned Rides`); 3 summary cards (`Available Requests`: `2`, `Active Trip`: `#1000…0002`, `Completed Rides`: `1`); highlighted `Active Assignment` card showing route, customer `Demo Customer`, `₹170.00`, `Accepted` badge, `Mark Driver Arriving` button, and `Details →`; `Available Queue Preview` listing open `REQUESTED` rides.  
- **Available User Actions:** Advance active trip status, open active/available ride details, refresh, or open the full available queue.  
- **API Endpoint(s) Used:** `GET /api/rides?scope=available`, `GET /api/rides?scope=assigned`, and `PATCH /api/rides/:id/status` (on status button click).  
- **Backend Behavior:** `scope=available` queries `status = 'REQUESTED' AND driverId IS NULL`; `scope=assigned` queries `driverId = actor.id`.  
- **Database Information Displayed / Modified:** Reads `rides` and customer names for `Demo Driver` (`#1000…0002` active, `#1000…0003` completed, plus open `REQUESTED` rides).  
- **Validation & Security Behavior:** Restricted to `DRIVER` role; rejects `customerId`/`driverId` query overrides with `403`.  
- **Actual Test Result:** **PASS**

---

### Screenshot 08 — Driver Available Rides

![Screenshot 08 — Driver Available Rides](screenshots/08-driver-available-rides.png)

- **Screen Name:** Driver Available Rides  
- **User Role:** `DRIVER` (`Temp Verification Driver`, isolated free driver)  
- **Route / URL:** `/driver/available`  
- **Purpose:** Lists all unassigned `REQUESTED` rides so an available driver can inspect details and accept a booking.  
- **Main UI Components:** `Available Rides` table displaying `Booking` (`#6311…0B2C`, `#1000…0001`), `Route` (pickup + destination), `Requested` timestamp, `Customer` (`Demo Customer`), `Est. Fare` (`₹215.00`, `₹237.50`), `Details` link, and enabled `Accept Ride` button.  
- **Available User Actions:** Refresh queue, inspect ride details, or click `Accept Ride` to open the atomic acceptance confirmation modal.  
- **API Endpoint(s) Used:** `GET /api/rides?scope=available`, `GET /api/rides?scope=assigned`, `POST /api/rides/:id/accept`.  
- **Backend Behavior:** `acceptRideAtomically` executes `UPDATE rides SET driver_id = $driverId, status = 'ACCEPTED' WHERE id = $rideId AND status = 'REQUESTED' AND driver_id IS NULL` inside a transaction and writes `REQUESTED → ACCEPTED` to `ride_status_history`. Concurrent losers receive `409 CONFLICT_RIDE_NOT_AVAILABLE`; drivers already holding an active ride hit `uq_rides_driver_single_active` (`409 CONFLICT_DRIVER_HAS_ACTIVE_RIDE`).  
- **Database Information Displayed / Modified:** Reads unassigned `REQUESTED` rides; `POST /accept` updates `rides.driver_id` & `rides.status` and inserts 1 `ride_status_history` row.  
- **Validation & Security Behavior:** UI disables `Accept Ride` if the driver already has an active ride; backend enforces both atomic single-winner acceptance and single-active-ride constraint.  
- **Actual Test Result:** **PASS**

---

### Screenshot 09 — Driver Assigned Rides

![Screenshot 09 — Driver Assigned Rides](screenshots/09-driver-assigned-rides.png)

- **Screen Name:** Driver Assigned Rides  
- **User Role:** `DRIVER` (`Demo Driver`)  
- **Route / URL:** `/driver/assigned`  
- **Purpose:** Lists all rides assigned to the authenticated driver (active, completed, or cancelled) with inline next-step lifecycle actions.  
- **Main UI Components:** Status filter pills (`All`, `Accepted`, `Driver Arriving`, `In Progress`, `Completed`, `Cancelled`); desktop table showing `Booking`, `Route`, `Customer` & requested time, `Est. Fare`, `Status` badge, next action button (`Mark Driver Arriving` on `#1000…0002`), and `Details →` link.  
- **Available User Actions:** Filter assigned rides by status, trigger next valid lifecycle transition, open ride details, or refresh.  
- **API Endpoint(s) Used:** `GET /api/rides?scope=assigned`, `PATCH /api/rides/:id/status`.  
- **Backend Behavior:** Filters strictly by `driverId = actor.id`; `updateRideStatusAtomically` verifies `driverId = actor.id` and expected previous status before transitioning.  
- **Database Information Displayed / Modified:** Reads `Demo Driver`'s assigned rides (`#1000…0003` `Completed` and `#1000…0002` `Accepted`).  
- **Validation & Security Behavior:** Drivers cannot view or mutate rides assigned to another driver (`403 FORBIDDEN`).  
- **Actual Test Result:** **PASS**

---

### Screenshot 10 — Driver Ride In Progress

![Screenshot 10 — Driver Ride In Progress](screenshots/10-driver-ride-in-progress.png)

- **Screen Name:** Driver Ride In Progress  
- **User Role:** `DRIVER` (`Temp Verification Driver`)  
- **Route / URL:** `/driver/rides/6311abe6-c9d6-4144-adf7-afe61ae60b2c`  
- **Purpose:** Enables the assigned driver to progress an active trip through the lifecycle while viewing customer details and audit history.  
- **Main UI Components:** Header with `In Progress` (`STARTED`) badge, `Refresh`, and `Complete Ride` button; green confirmation banner (`Status updated to In Progress.`); `Trip Details` card (`Lakeview Transit Hub` → `Meridian Tech Campus`, `11.00 km`, customer notes); `Estimated Fare` (`₹215.00`); `Customer` card (`Demo Customer`); `Status History` timeline showing 4 steps (`Requested → Accepted → Driver Arriving → In Progress`).  
- **Available User Actions:** Click `Complete Ride` (only valid next status from `STARTED`), refresh, or return to `Assigned Rides`.  
- **API Endpoint(s) Used:** `GET /api/rides/:id`, `PATCH /api/rides/:id/status` (`{ "status": "DRIVER_ARRIVING" }`, then `{ "status": "STARTED" }`).  
- **Backend Behavior:** `canDriverTransition` enforces strict step-by-step progression (`ACCEPTED → DRIVER_ARRIVING → STARTED → COMPLETED`). Each transition updates `rides.status` and appends a `ride_status_history` row inside one Prisma transaction.  
- **Database Information Displayed / Modified:** Temporary ride `6311abe6…` progressed live through `ACCEPTED`, `DRIVER_ARRIVING`, and `STARTED` (subsequently deleted before Admin verification).  
- **Validation & Security Behavior:** Invalid skips (e.g., `ACCEPTED → COMPLETED`) return `409 CONFLICT_INVALID_TRANSITION`; non-assigned drivers and customers receive `403 FORBIDDEN`.  
- **Actual Test Result:** **PASS**

---

### Screenshot 11 — Driver Completed Ride

![Screenshot 11 — Driver Completed Ride](screenshots/11-driver-completed-ride.png)

- **Screen Name:** Driver Completed Ride  
- **User Role:** `DRIVER` (`Demo Driver`)  
- **Route / URL:** `/driver/rides/10000000-0000-4000-8000-000000000003`  
- **Purpose:** Displays the finalized trip record, earned fare snapshot, and complete 5-event audit log for a completed ride.  
- **Main UI Components:** Header with `Completed` badge and `Final status reached — live polling stopped.`; `Trip Details` (`City Library Main Entrance` → `Greenfield Medical Plaza`, `18.40 km`); `Estimated Fare` (`₹326.00`); `Customer` (`Demo Customer`); `Status History` timeline showing all 5 events from `Created → Requested` (`Demo Customer`) through `In Progress → Completed` (`Demo Driver`).  
- **Available User Actions:** `Refresh` or return to `Assigned Rides` (no lifecycle action buttons are rendered).  
- **API Endpoint(s) Used:** `GET /api/rides/:id`  
- **Backend Behavior:** `COMPLETED` is terminal (`isTerminalRideStatus` = `true`); any further `PATCH /status`, `POST /accept`, or `POST /cancel` is rejected with `409`.  
- **Database Information Displayed / Modified:** Reads `rides` and 5 `ride_status_history` rows for `#1000…0003`.  
- **Validation & Security Behavior:** Terminal state cannot be altered or cancelled; background polling automatically stops.  
- **Actual Test Result:** **PASS**

---

### Screenshot 12 — Admin Dashboard and Metrics

![Screenshot 12 — Admin Dashboard and Metrics](screenshots/12-admin-dashboard-metrics.png)

- **Screen Name:** Admin Dashboard and Metrics  
- **User Role:** `ADMIN` (`Demo Administrator`)  
- **Route / URL:** `/admin`  
- **Purpose:** Provides operational oversight of ride volumes, lifecycle distribution, and completed-ride revenue with UTC date filtering.  
- **Main UI Components:** Admin sidebar (`Dashboard & Metrics`, `All Rides`, `Drivers & Customers`); UTC date-range filter bar (`Pickup date from`, `Pickup date to`, `Refresh`); 6 KPI cards (`Total Rides`: `4`, `Requested Rides`: `1`, `Active Rides`: `1`, `Completed Rides`: `1`, `Cancelled Rides`: `1`, `Completed Revenue`: `₹326.00`); `Status Breakdown` grid; `Recent Rides` feed with `Inspect →` links.  
- **Available User Actions:** Filter metrics and recent rides by UTC date range, clear dates, refresh manually, or navigate to ride details / all rides.  
- **API Endpoint(s) Used:** `GET /api/admin/metrics`, `GET /api/rides?page=1&limit=5`.  
- **Backend Behavior:** `admin.repository.ts` executes `prisma.ride.groupBy({ by: ['status'] })` and `prisma.ride.aggregate({ where: { status: 'COMPLETED' }, _sum: { estimatedFare: true } })` inside a single transaction. Verified `GET /api/admin/metrics` returned `totalCompletedRevenue: 326` matching SQL `326.00`.  
- **Database Information Displayed / Modified:** Reads aggregated counts and `SUM(estimated_fare)` across `rides` (excludes `CANCELLED`, `REQUESTED`, and active rides from revenue).  
- **Validation & Security Behavior:** Protected by `noStore`, `authenticate`, and `authorize(UserRole.ADMIN)` (`401` unauthenticated, `403` for Customer/Driver); invalid date ranges (`dateFrom > dateTo`) blocked client-side and rejected (`400`) server-side; auto-refreshes every 15 seconds.  
- **Actual Test Result:** **PASS**

---

### Screenshot 13 — Admin All Rides

![Screenshot 13 — Admin All Rides](screenshots/13-admin-all-rides.png)

- **Screen Name:** Admin All Rides  
- **User Role:** `ADMIN` (`Demo Administrator`)  
- **Route / URL:** `/admin/bookings`  
- **Purpose:** Enables administrators to search, filter, and paginate across all platform bookings.  
- **Main UI Components:** Filter card with debounced search input (pickup, destination, customer, driver, or full UUID), `Status` dropdown, `Driver` dropdown, `Customer` dropdown, `From date (UTC)`, `To date (UTC)`; desktop table with `Booking ID`, `Customer` (name + email), `Driver` (name + email or `Unassigned`), `Pickup`, `Destination`, `Requested`, `Est. Fare`, `Status` (plus `Created` and `Action` scrolled right); pagination footer (`Showing 1–4 of 4 rides`, `Page 1 of 1`).  
- **Available User Actions:** Search text/UUID, filter by status/driver/customer/UTC dates, clear filters, paginate (`Previous`/`Next`), open ride details.  
- **API Endpoint(s) Used:** `GET /api/rides`, `GET /api/admin/users?role=DRIVER`, `GET /api/admin/users?role=CUSTOMER`.  
- **Backend Behavior:** Builds Prisma `where` clause for status, driverId, customerId, half-open UTC `requestedAt` range `[dateFrom 00:00Z, dateTo+1 00:00Z)`, and case-insensitive `OR` search; returns `{ rides, total }` + `meta` pagination.  
- **Database Information Displayed / Modified:** Reads all 4 seeded rides with participant emails (`includeEmails: true` for `ADMIN` only).  
- **Validation & Security Behavior:** Non-admins attempting `customerId`, `driverId`, `dateFrom`, `dateTo`, or `search` receive `403 FORBIDDEN`. **Visual defect noted:** at `1440×900`, the 10-column table (`min-w-[980px]`) overflows horizontally inside `TableContainer`, pushing `Created` and `Action` out of initial view.  
- **Actual Test Result:** **PASS** *(with minor layout defect recorded in Section 14)*

---

### Screenshot 14 — Admin Drivers and Customers

![Screenshot 14 — Admin Drivers and Customers](screenshots/14-admin-drivers-customers.png)

- **Screen Name:** Admin Drivers and Customers  
- **User Role:** `ADMIN` (`Demo Administrator`)  
- **Route / URL:** `/admin/users`  
- **Purpose:** Displays a safe directory of registered accounts, their roles, and ride activity counts.  
- **Main UI Components:** Role filter pills (`All Users`, `Drivers`, `Customers`, `Admins`); `Refresh` button; table showing `Name`, `Email`, `Role` badge, `Customer Rides` count (`4`), `Driver Rides` count (`2`), and `Joined` timestamp.  
- **Available User Actions:** Filter users by role tab (`ALL`, `DRIVER`, `CUSTOMER`, `ADMIN`) or refresh list.  
- **API Endpoint(s) Used:** `GET /api/admin/users` (and `GET /api/admin/users?role=<ROLE>`).  
- **Backend Behavior:** `admin.repository.ts` queries `users` using explicit `ADMIN_USER_SELECT` (`id`, `name`, `email`, `role`, `createdAt`, `_count`) ordered by `name ASC`.  
- **Database Information Displayed / Modified:** Reads `users` and ride relation counts (`Demo Administrator`, `Demo Customer`, `Demo Driver`).  
- **Validation & Security Behavior:** `passwordHash` is strictly excluded from the Prisma `select` projection; `ADMIN` role required (`403` for non-admins).  
- **Actual Test Result:** **PASS**

---

### Screenshot 15 — Admin Ride Details

![Screenshot 15 — Admin Ride Details](screenshots/15-admin-ride-details.png)

- **Screen Name:** Admin Ride Details  
- **User Role:** `ADMIN` (`Demo Administrator`)  
- **Route / URL:** `/admin/bookings/10000000-0000-4000-8000-000000000002`  
- **Purpose:** Allows administrators to inspect complete booking metadata, customer/driver identities, fare revenue eligibility, and the full audit timeline.  
- **Main UI Components:** Header with `All Rides` back link, `#1000…0002`, `Accepted` badge, `Refresh`; `Trip Details` card (full UUID, pickup, destination, requested time, `8.00 km`, notes, created/updated timestamps); `Estimated Fare` card (`₹170.00` — `"Not counted in completed-ride revenue."`); `Customer` card (name, email, UUID); `Assigned Driver` card (name, email, UUID); `Status History` timeline.  
- **Available User Actions:** Refresh or return to `All Rides`.  
- **API Endpoint(s) Used:** `GET /api/rides/:id`  
- **Backend Behavior:** Returns full `RideDto` with participant emails and ordered `statusHistory` for `ADMIN`.  
- **Database Information Displayed / Modified:** Reads `rides`, `users` (customer + driver), and `ride_status_history` for `#1000…0002`.  
- **Validation & Security Behavior:** `ADMIN` read-only view; cannot invoke customer-only or driver-only mutations.  
- **Actual Test Result:** **PASS**

---

### Screenshot 16 — Unauthorized Access

![Screenshot 16 — Unauthorized Access](screenshots/16-unauthorized-access.png)

- **Screen Name:** Unauthorized Access (`403`)  
- **User Role:** `CUSTOMER` (`customer@fleetflow.demo`)  
- **Route / URL:** `/unauthorized` (triggered by navigating to `/admin`)  
- **Purpose:** Prevents unauthorized role access in the UI and guides the user back to their own workspace or sign-out.  
- **Main UI Components:** Centered `403 Access denied` card displaying current role explanation (`You are currently signed in as Customer.`), identity badge (`customer@fleetflow.demo · CUSTOMER`), `Go to my dashboard` button (`/customer`), and `Sign out` button.  
- **Available User Actions:** Return to `/customer` or sign out to `/login`.  
- **API Endpoint(s) Used:** Frontend route guard (`ProtectedRoute`); corresponding backend check verified via `GET /api/admin/metrics` with Customer Bearer token → **`403 FORBIDDEN`** (`"You do not have permission to access this resource."`).  
- **Backend Behavior:** `authenticate` + `authorize(UserRole.ADMIN)` rejects any non-admin JWT with `403 FORBIDDEN` regardless of frontend routing.  
- **Database Information Displayed / Modified:** None (read-only session context).  
- **Validation & Security Behavior:** Both frontend route guard and backend RBAC middleware independently block unauthorized access.  
- **Actual Test Result:** **PASS**

---

### Screenshot 17 — Invalid Login or Validation Error

![Screenshot 17 — Invalid Login or Validation Error](screenshots/17-invalid-login-validation-error.png)

- **Screen Name:** Invalid Login Error  
- **User Role:** Unauthenticated  
- **Route / URL:** `/login`  
- **Purpose:** Demonstrates safe input/credential error feedback without exposing stack traces, user existence, or secrets.  
- **Main UI Components:** Sign-in card displaying a rose-tinted `role="alert"` banner: `Invalid email or password.`, with email (`invalid-audit@fleetflow.demo`) and masked password preserved for correction.  
- **Available User Actions:** Correct email/password and retry `Sign in`.  
- **API Endpoint(s) Used:** `POST /api/auth/login` → HTTP **`401 Unauthorized`** (`code: "INVALID_CREDENTIALS"`, `message: "Invalid email or password."`).  
- **Backend Behavior:** `auth.service.ts` compares the submitted password against a dummy bcrypt hash when the email does not exist, returning the exact same `401` message for both unknown emails and wrong passwords to prevent user enumeration.  
- **Database Information Displayed / Modified:** Queries `users` by email (`null` result); no modifications.  
- **Validation & Security Behavior:** No stack traces, SQL errors, or account-existence hints are exposed; `sessionStorage` remains empty.  
- **Actual Test Result:** **PASS**

---

### Screenshot 18 — Ride Lifecycle and Status History

![Screenshot 18 — Ride Lifecycle and Status History](screenshots/18-ride-lifecycle-status-history.png)

- **Screen Name:** Ride Lifecycle & Status History (Completed Customer View)  
- **User Role:** `CUSTOMER` (`Demo Customer`)  
- **Route / URL:** `/customer/bookings/10000000-0000-4000-8000-000000000003`  
- **Purpose:** Demonstrates the complete 5-state ride lifecycle and immutable chronological audit trail from customer creation through driver completion.  
- **Main UI Components:** `Ride #1000…0003` header with `Completed` badge; `Trip Details` (`18.40 km`, `₹326.00`); `Assigned Driver` (`Demo Driver`); `Status History` ordered list showing all 5 transitions:  
  1. `Created → Requested` (`Demo Customer [Customer]`, `Dec 20, 2026, 1:45 PM`)  
  2. `Requested → Accepted` (`Demo Driver [Driver]`, `Dec 20, 2026, 1:47 PM`)  
  3. `Accepted → Driver Arriving` (`Demo Driver [Driver]`, `Dec 20, 2026, 1:52 PM`)  
  4. `Driver Arriving → In Progress` (`Demo Driver [Driver]`, `Dec 20, 2026, 1:57 PM`)  
  5. `In Progress → Completed` (`Demo Driver [Driver]`, `Dec 20, 2026, 2:23 PM`)  
- **Available User Actions:** `Refresh` or `My Rides` back navigation.  
- **API Endpoint(s) Used:** `GET /api/rides/:id`  
- **Backend Behavior:** `rides.repository.ts` records each transition in `ride_status_history` inside the same PostgreSQL transaction as the `rides` update, enforced by `chk_history_status_changed` (`previous_status IS DISTINCT FROM new_status`) and `rideLifecycle.ts` transition rules.  
- **Database Information Displayed / Modified:** Reads `rides` and 5 `ride_status_history` rows joined with `users` (`changedByUser`).  
- **Validation & Security Behavior:** Invalid transitions (e.g., `REQUESTED → COMPLETED`, `ACCEPTED → COMPLETED`, `STARTED → CANCELLED`, `COMPLETED → CANCELLED`) are rejected by the backend (`400`/`403`/`409`) and verified in automated integration tests.  
- **Actual Test Result:** **PASS**

---

### Screenshot 19 — Responsive Customer Interface

![Screenshot 19 — Responsive Customer Interface](screenshots/19-responsive-customer-interface.png)

- **Screen Name:** Responsive Customer Interface (`My Rides`)  
- **User Role:** `CUSTOMER` (`Demo Customer`)  
- **Route / URL:** `/customer/bookings`  
- **Viewport:** `390 × 844` (Mobile)  
- **Purpose:** Verifies mobile usability, navigation, and readability of customer bookings without horizontal overflow.  
- **Main UI Components:** Compact top header with hamburger menu button (`Open navigation menu`), `Customer Workspace` title, and `Sign out` button; `Refresh` and `Create Ride` buttons; wrapped status filter pills; stacked booking cards (`md:hidden` mobile fallback replacing the desktop table) showing short ID, status badge, pickup → destination, timestamp, fare, and `Details →` button.  
- **Available User Actions:** Open slide-over navigation drawer, filter by status, create ride, open ride details, or sign out.  
- **API Endpoint(s) Used:** `GET /api/rides`  
- **Backend Behavior:** Identical role-scoped `GET /api/rides` response; responsive layout adapts purely in the presentation layer.  
- **Database Information Displayed / Modified:** Reads all 4 customer rides.  
- **Validation & Security Behavior:** Measured `document.documentElement.scrollWidth === 390` and `document.body.scrollWidth === 390` (`overflow: false`).  
- **Actual Test Result:** **PASS**

---

### Screenshot 20 — Responsive Admin Interface

![Screenshot 20 — Responsive Admin Interface](screenshots/20-responsive-driver-admin-interface.png)

- **Screen Name:** Responsive Admin Interface (`All Rides`)  
- **User Role:** `ADMIN` (`Demo Administrator`)  
- **Route / URL:** `/admin/bookings`  
- **Viewport:** `390 × 844` (Mobile)  
- **Purpose:** Verifies mobile layout of a second role workspace, including complex search/filter controls, stacked booking cards, and pagination.  
- **Main UI Components:** Sticky mobile header with drawer toggle and `Sign out`; full-width stacked filter card (`Search bookings`, `Status`, `Driver`, `Customer`, `From date`, `To date`); mobile booking cards (`lg:hidden`) displaying booking ID, status badge, route, customer, driver, requested/created timestamps, fare, and `Details →` button; pagination bar (`Showing 1–4 of 4 rides`, `Previous`, `Page 1 of 1`, `Next`).  
- **Available User Actions:** Open mobile navigation drawer, filter/search rides, paginate, or open ride details.  
- **API Endpoint(s) Used:** `GET /api/rides`, `GET /api/admin/users?role=DRIVER`, `GET /api/admin/users?role=CUSTOMER`.  
- **Backend Behavior:** Identical admin-scoped filtered query and pagination metadata.  
- **Database Information Displayed / Modified:** Reads all 4 seeded rides and user filter options.  
- **Validation & Security Behavior:** Measured `document.documentElement.scrollWidth === 390` and `document.body.scrollWidth === 390` (`overflow: false`). All action buttons remain accessible and properly sized on mobile.  
- **Actual Test Result:** **PASS**

---

## 7. Functional Verification Results

All 20 screens passed functional verification during live execution:
- **Health & Availability:** `GET /api/health` returned `200` (`{ "success": true, "message": "FleetFlow API is running" }`); Vite frontend served HTTP `200` on `http://localhost:5173/`.
- **Browser Telemetry:** `0` console errors (excluding the intentional `401` during Screenshot 17), `0` uncaught `pageerror` events, and `0` unexpected failed network requests across all 5 login sessions.
- **Live Mutations Verified:**
  - `POST /api/rides` returned `201 Created`, generated UUID `6311abe6-c9d6-4144-adf7-afe61ae60b2c`, and computed `₹215.00` for `11.00 km`.
  - `POST /api/rides/:id/accept` and `PATCH /api/rides/:id/status` progressed `REQUESTED → ACCEPTED → DRIVER_ARRIVING → STARTED` in real time.
  - `GET /api/admin/metrics` returned `{ totalRides: 4, requestedRides: 1, activeRides: 1, completedRides: 1, cancelledRides: 1, totalCompletedRevenue: 326 }`, matching direct PostgreSQL aggregation.

---

## 8. API and Backend Behavior

All 8 assignment-required API operations are implemented under `/api`:

| Operation | Actual Endpoint | Auth / Role | Key Behavior |
| :--- | :--- | :--- | :--- |
| Login | `POST /api/auth/login` | Public (rate-limited) | Email normalization, bcrypt verify, HS256 JWT |
| Create ride | `POST /api/rides` | `CUSTOMER` | Zod validation, server fare, `Idempotency-Key` + SHA-256 fingerprint |
| List rides | `GET /api/rides` | `CUSTOMER \| DRIVER \| ADMIN` | Role-scoped filtering, pagination, email minimization |
| Ride detail | `GET /api/rides/:id` | `CUSTOMER \| DRIVER \| ADMIN` | Ownership check + ordered `statusHistory` |
| Accept ride | `POST /api/rides/:id/accept` | `DRIVER` | Atomic `updateMany` + partial unique index `409` handling |
| Update status | `PATCH /api/rides/:id/status` | `DRIVER` (assigned) | Step-by-step lifecycle guard + transactional history insert |
| Cancel ride | `POST /api/rides/:id/cancel` | `CUSTOMER` (owner) | `SELECT … FOR UPDATE` lock; allowed only before `STARTED` |
| Admin metrics | `GET /api/admin/metrics` | `ADMIN` | Grouped status counts + `SUM(estimated_fare)` for `COMPLETED` |

*(Additional implemented endpoints: `GET /api/health`, `GET /api/auth/me`, `POST /api/auth/logout`, `GET /api/admin/users`.)*

---

## 9. Database and Data Integrity

- **Migration Status:** `npx prisma migrate status` confirmed **2 migrations found and database schema is up to date**:
  - `20261221114500_init`
  - `20261221124500_add_ride_idempotency`
- **Constraints Enforced in PostgreSQL:**
  - `chk_rides_estimated_distance_positive` (`estimated_distance > 0`)
  - `chk_rides_estimated_fare_non_negative` (`estimated_fare >= 0`)
  - `chk_rides_status_driver_coherence` (`REQUESTED` requires `driver_id IS NULL`; `ACCEPTED`/`DRIVER_ARRIVING`/`STARTED`/`COMPLETED` require `driver_id IS NOT NULL`)
  - `chk_history_status_changed` (`previous_status IS DISTINCT FROM new_status`)
  - `uq_rides_driver_single_active` (partial unique index limiting each driver to at most 1 active ride)
  - `uq_users_email_lower` (case-insensitive unique email)
  - `uq_rides_customer_idempotency_key` (composite unique index for idempotency)
- **Pre- and Post-Audit Data State:** Identical before and after (`3` users, `4` rides, `10` history rows, `326.00` completed revenue).

---

## 10. Authentication and Authorization

- **JWT Verification:** `authenticate.ts` verifies Bearer `HS256` tokens with `jwt.verify(..., { algorithms: ['HS256'] })` and fetches the authoritative user record from PostgreSQL on every request, ensuring deleted accounts or downgraded roles take effect immediately.
- **Role Enforcement:** `authorize(...roles)` fails closed and enforces role separation on every route. Frontend `ProtectedRoute` provides UX redirects (`/unauthorized`, `/login`) while backend middleware remains authoritative.
- **Automated Evidence:** `auth.test.ts` (27 tests), `rbac.test.ts` (7 tests), `jwt.test.ts` (8 tests), and `rateLimit.test.ts` (2 tests) all pass.

---

## 11. Ride Lifecycle Verification

- **Valid Lifecycle:** `REQUESTED → ACCEPTED → DRIVER_ARRIVING → STARTED → COMPLETED` verified in both live UI (Screenshot 10 & Screenshot 18) and `rideLifecycle.test.ts` / `rides.test.ts`.
- **Cancellation Rules:** Customer cancellation permitted in `REQUESTED`, `ACCEPTED`, and `DRIVER_ARRIVING`; blocked in `STARTED`, `COMPLETED`, and `CANCELLED` (`409 CONFLICT_CANNOT_CANCEL`).
- **Invalid Transitions:** Skipping steps (e.g., `ACCEPTED → COMPLETED`), backward transitions, and unaccepted starts are rejected with `403`/`409` without mutating the database (`rides.test.ts`, `rides.verification.test.ts`).

---

## 12. Responsive UI Verification

| Screen | Viewport | `innerWidth` | `scrollWidth` | Overflow? |
| :--- | :---: | :---: | :---: | :---: |
| `/customer/bookings` (Screenshot 19) | `390×844` | `390` | `390` | No (`false`) |
| `/driver/available` | `390×844` | `390` | `390` | No (`false`) |
| `/admin/bookings` (Screenshot 13) | `1440×900` | `1440` | `1440` | No (`false`)* |
| `/admin/bookings` (Screenshot 20) | `390×844` | `390` | `390` | No (`false`) |

*\*Note: While the page viewport has zero overflow, the 10-column table in `AdminBookingsPage.tsx` overflows inside its `TableContainer` at `1440×900`, clipping `Created` and `Action` off the right edge until scrolled.*

---

## 13. Assignment Compliance Matrix

| Assignment Requirement | Classification | Evidence / Notes |
| :--- | :---: | :--- |
| Customer authentication | **PASS** | `01-login-screen.png`, `auth.test.ts` (27 tests) |
| Customer ride creation | **PASS** | `03-customer-create-ride.png`, `POST /api/rides` (`201`) |
| Customer ride listing and details | **PASS** | `04-customer-ride-listing.png`, `05-customer-active-ride-details.png` |
| Customer cancellation rules | **PASS** | `06-customer-cancelled-ride-details.png`, `rides.test.ts` |
| Driver authentication | **PASS** | `07-driver-dashboard.png`, `auth.test.ts` |
| Available ride listing | **PASS** | `08-driver-available-rides.png` (all 6 required fields visible) |
| Atomic ride acceptance | **PASS** | `rides.repository.ts`, `rides.test.ts` (2-driver race), `rides.verification.test.ts` (3-driver race) |
| Driver assigned ride listing | **PASS** | `09-driver-assigned-rides.png` |
| Driver status updates | **PASS** | `10-driver-ride-in-progress.png`, `11-driver-completed-ride.png` |
| Admin booking management | **PASS** | `13-admin-all-rides.png`, `15-admin-ride-details.png` |
| Admin filters (status, driver, customer, date, search) | **PASS** | `13-admin-all-rides.png`, `admin.test.ts`, `rides.test.ts` |
| Admin user/driver details | **PASS** | `14-admin-drivers-customers.png`, `15-admin-ride-details.png` |
| Admin metrics & revenue accuracy | **PASS** | `12-admin-dashboard-metrics.png`, `admin.test.ts`, `₹326.00` SQL match |
| Fare calculation (server-side) | **PASS** | `utils/fare.ts`, `fare.test.ts` (`50.00 + 15.00/km`) |
| Status history | **PASS** | `18-ride-lifecycle-status-history.png`, `ride_status_history` table |
| Role-based access control | **PASS** | `16-unauthorized-access.png`, `GET /api/admin/metrics` (`403`), `rbac.test.ts` |
| Duplicate request prevention | **PASS** | `Idempotency-Key` + SHA-256 fingerprint, `rides.test.ts` |
| Concurrent ride acceptance | **PASS** | `acceptRideAtomically` + `uq_rides_driver_single_active`, `rides.test.ts`, `rides.verification.test.ts` |
| Invalid lifecycle transition rejection | **PASS** | `rides.service.ts`, `rides.test.ts`, `rides.verification.test.ts` |
| Customer resource isolation | **PASS** | `rides.service.ts`, `rides.test.ts` (`403` cross-customer read/cancel) |
| Error handling | **PASS** | `17-invalid-login-validation-error.png`, `errorHandler.ts`, `apiError.ts` |
| At least five meaningful automated tests | **PASS** | **72/72 tests passing** across 9 files (`92.15%` stmt coverage) |
| Deployment readiness | **PASS** | Clean backend & frontend builds, `vercel.json`, `DIRECT_URL` Neon support, Zod env validation, `noStore` |
| README and setup instructions | **PARTIAL** | `README.md` covers setup/env/DB/run commands well, but omits test commands, detailed API request/response/error docs, Assumptions, and Features Not Completed |

---

## 14. Defects and Limitations

1. **[MEDIUM] `README.md` documentation gaps:** Missing explicit test execution instructions (`npm --prefix backend test` / `test:coverage`), full request/response/error body documentation for the 8 core endpoints, an **Assumptions** section, and a **Features Not Completed** section (required by PDF §5 & §9).
2. **[MEDIUM] Stale architecture/database docs:** `docs/architecture.md` still labels `auth`, `rides`, and `admin` as *Planned* and references `localStorage` instead of `sessionStorage`; `docs/database-design.md` states migration/seed are pending and omits `uq_rides_customer_idempotency_key`.
3. **[LOW] Admin All Rides desktop table clipping (`1440×900`):** In `AdminBookingsPage.tsx`, the 10-column table (`min-w-[980px]`) overflows horizontally inside `TableContainer` at `1440×900` (seen in Screenshot 13), hiding `Created` and `Action` behind horizontal scroll. Merging `Pickup` + `Destination` into a single `Route` column (like `DriverAvailablePage.tsx`) would resolve this.
4. **[LOW] Missing `Cache-Control: no-store` on `/api/auth/me`:** `auth.routes.ts` does not attach `noStore` middleware (unlike `/api/rides` and `/api/admin`).
5. **[LOW] Vite bundle size warning:** `dist/assets/index-CogbaV1v.js` is `660.58 kB` (`187.77 kB` gzip); route-level `React.lazy` splitting would eliminate the >500 kB warning.
6. **Known Design Trade-offs:** TanStack Query polling (`5s`/`15s`) is used instead of WebSockets/SSE; customers enter `estimatedDistance` manually; `express-rate-limit` uses in-memory storage.

---

## 15. Final Assessment

- **Is the project functionally implemented according to the original assignment?** **Yes** — all core customer, driver, admin, lifecycle, concurrency, security, database, and automated testing requirements are implemented and verified against live PostgreSQL 16 and real Chromium.
- **Is the application ready for cloud deployment and final submission?** **Conditionally Ready** — the codebase and production builds are deployment-ready (Render/Vercel/Neon instructions and env validation are in place), and updating `README.md`, `docs/architecture.md`, and `docs/database-design.md` (plus optionally fixing the `AdminBookingsPage` table column width) will bring documentation and submission artifacts to **100% compliance**.
