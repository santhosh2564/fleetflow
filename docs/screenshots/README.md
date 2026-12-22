# FleetFlow — 20-Screenshot Verification Index

All 20 screenshots in this directory were captured from the live FleetFlow application running on Vite/React (`http://localhost:5173`), Express 5 (`http://localhost:4000`), and PostgreSQL 16 using headless Chromium.

1. [01-login-screen.png](01-login-screen.png) — FleetFlow sign-in page showing role-based workspace overview, email/password inputs, and password visibility toggle (`1440×900`).
2. [02-customer-dashboard.png](02-customer-dashboard.png) — Customer dashboard displaying current ride card, total bookings, completed trips, and recent rides list (`1440×900`).
3. [03-customer-create-ride.png](03-customer-create-ride.png) — Customer ride creation form with pickup, destination, estimated distance, date/time, and optional notes (`1440×900`).
4. [04-customer-ride-listing.png](04-customer-ride-listing.png) — Customer booking table with status filter chips, booking IDs, routes, fares, and detail links (`1440×900`).
5. [05-customer-active-ride-details.png](05-customer-active-ride-details.png) — Customer detail view for accepted booking `#1000…0002` showing assigned driver, server fare, and status history (`1440×900`).
6. [06-customer-cancelled-ride-details.png](06-customer-cancelled-ride-details.png) — Customer detail view for cancelled booking `#1000…0004` showing cancellation history and actor (`1440×900`).
7. [07-driver-dashboard.png](07-driver-dashboard.png) — Driver console dashboard displaying available request count, active assignment card, and open queue preview (`1440×900`).
8. [08-driver-available-rides.png](08-driver-available-rides.png) — Driver available rides queue showing unassigned `REQUESTED` bookings with customer name, fare, and `Accept Ride` action (`1440×900`).
9. [09-driver-assigned-rides.png](09-driver-assigned-rides.png) — Driver assigned rides table showing accepted and completed assignments with valid next lifecycle action (`1440×900`).
10. [10-driver-ride-in-progress.png](10-driver-ride-in-progress.png) — Driver ride detail in `STARTED` (`In Progress`) state showing `Complete Ride` control and chronological status timeline (`1440×900`).
11. [11-driver-completed-ride.png](11-driver-completed-ride.png) — Driver completed ride `#1000…0003` showing terminal `Completed` badge, `₹326.00` fare, and full 5-step audit trail (`1440×900`).
12. [12-admin-dashboard-metrics.png](12-admin-dashboard-metrics.png) — Admin operations dashboard displaying KPI cards, `₹326.00` completed revenue, UTC date filters, and status breakdown (`1440×900`).
13. [13-admin-all-rides.png](13-admin-all-rides.png) — Admin all-rides table with search input, status/driver/customer/date filters, and pagination controls (`1440×900`).
14. [14-admin-drivers-customers.png](14-admin-drivers-customers.png) — Admin users directory listing accounts by role with customer and driver ride activity counts (`1440×900`).
15. [15-admin-ride-details.png](15-admin-ride-details.png) — Admin detail view for booking `#1000…0002` showing customer, assigned driver, fare, and status history (`1440×900`).
16. [16-unauthorized-access.png](16-unauthorized-access.png) — Role-protected `403 Access denied` screen shown when a Customer navigates to `/admin` (`1440×900`).
17. [17-invalid-login-validation-error.png](17-invalid-login-validation-error.png) — Login page displaying safe `401` error alert (`Invalid email or password.`) without exposing sensitive details (`1440×900`).
18. [18-ride-lifecycle-status-history.png](18-ride-lifecycle-status-history.png) — Completed booking `#1000…0003` demonstrating the full `REQUESTED → ACCEPTED → DRIVER_ARRIVING → STARTED → COMPLETED` history (`1440×900`).
19. [19-responsive-customer-interface.png](19-responsive-customer-interface.png) — Customer `My Rides` view at `390×844` mobile viewport with card layout and zero horizontal overflow.
20. [20-responsive-driver-admin-interface.png](20-responsive-driver-admin-interface.png) — Admin `All Rides` view at `390×844` mobile viewport with stacked filters, mobile cards, and pagination.
