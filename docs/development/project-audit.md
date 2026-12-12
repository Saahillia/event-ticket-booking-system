# Assessment and repository audit

**Reviewed:** 2026-12-12
**Scope:** The supplied assessment PDF and all non-generated, non-secret
project files visible in the `feature/phase-6-ci` checkout, including the
pushed Phase 5 base and current CI/security changes. The PDF is
intentionally git-ignored; its durable requirements are summarized in
[assessment traceability](../requirements/assessment-traceability.md).
**Verification level:** Direct PDF text review and static inspection of the
workspace, backend/frontend source, database schema/migration, requirements,
architecture, security, implementation board, and Git worktree. Phase 5
frontend and P6-01 focused/broader evidence, plus P6-02 CI checks, are recorded
in the [implementation plan](implementation-plan.md). No coverage report,
penetration test, remote Actions run, or complete browser journey was run. The
P6 dependency audit identified a high Prisma `effect` advisory; PostgreSQL
integration could not run because the isolated service is unavailable.
`pnpm peers check` identified an existing
`@nestjs/jwt`/NestJS 12 peer-range mismatch that remains a pre-production item.

## Executive result

The repository is a documented project foundation with P1 persistence, P2
authentication, P3 event management/discovery, P4-01 booking API, and P5-01 to
P5-03 frontend journeys present at their documented boundaries. The P5 frontend
suite passes 84 tests with lint, typecheck, and build. P4-02 contracts are
selected and backend code is in a separate worktree, so combined booking
history/cancellation is not yet in this checkout. P5 cards remain
Implemented—unverified because some TDD chronology and test/implementation
commit evidence is unavailable.
Auth, event, and booking rate limits use single-process storage. The application
is not complete or production-ready; the matrix below separates delivered
behavior from remaining work.

On the Phase 6 branch, the API now emits restrictive Helmet security headers
and applies an exact-origin CORS policy, covered by focused HTTP tests. A CI
workflow draft exists, but it is not remotely verified and its dependency audit
currently fails on a high Prisma `effect` advisory; local PostgreSQL integration
also remains blocked by the missing test service. Other P6 hardening and the
P4-02 history/cancellation integration remain unfinished.

## PDF requirement status

“Implemented” means there is inspectable working product behavior in this
checkout. Documentation of a target design alone is “documented/planned.”

| PDF area / requirement | Status | Repository evidence and gap |
|---|---|---|
| Objective: full-stack event booking with API, database, frontend, tests, modern workflow | Partial | Separate NestJS and React applications, PostgreSQL-backed auth, and P3-02 discovery/search exist; booking and complete end-to-end user journeys are not implemented. |
| Allowed backend technology and persistent database | Partial | Node/TypeScript/NestJS, PostgreSQL, and Prisma are selected. The P1 schema/migration and seven PostgreSQL integration tests are present and pass on this branch; auth persistence has four additional real-database tests. |
| Register and log in; token authentication | Partial | Auth routes, Argon2id hashing, JWT verification/role guards, configurable per-IP auth limits, and PostgreSQL persistence are implemented. P5-01 routes the existing forms to the API and stores only validated allowlisted user/token fields in React memory. Frontend tests cover success, malformed/extra response fields, logout, reload, expiry, HTTP errors, and network failure. The work item remains Implemented—unverified for incomplete TDD chronology; no live browser/API journey was run. |
| Admin-only create/update/delete event | Partial | P3-01 API create/update/archive and add-seats operations are protected and verified with HTTP and PostgreSQL tests. P5-03 routes the existing admin forms to those APIs; browser tests mock the API, while backend authorization remains enforced by P3 guards. |
| Upcoming event listing and search by name, venue, category, dates, price | Implemented — P3-02 verified | Public list/search routes, bounded filters/pagination, database-backed queries, and the API-backed discovery page are covered by HTTP, PostgreSQL, and UI tests. The owner-reviewed page groups existing filters behind an accessible disclosure. |
| Event ID/code/name/venue/category/date-time/price/inventory; unique event code | Implemented for P3-01 event mutation | API validates and normalizes event fields, uses decimal-string INR prices and UTC instants, and relies on PostgreSQL uniqueness and inventory constraints. P3-02 adds public listing/search over these records. |
| Book tickets; admin adds seats | Partial | P4-01 attendee booking uses an atomic PostgreSQL transaction and passes concurrent booking tests. P5-02 mounts the form and P5-03 connects add-seats to the protected API; browser tests mock those endpoints. |
| User booking list and owner cancellation before start, once only | Partial | P5-02 provides the frontend page/client against the selected P4-02 contract. P4-02 backend implementation is isolated on the Phase 4 worktree and lacks PostgreSQL verification because its test DB is unavailable; current P5 checkout is not a combined live journey. |
| Ticket input whole number >= 1, <= inventory; rejected operation leaves inventory unchanged | Implemented for booking | P4-01 DTO and conditional update enforce a positive bounded count and current inventory. PostgreSQL tests verify rejected requests preserve inventory. |
| Reject booking after event start | Implemented for booking | P4-01 checks event start in the conditional transaction update; PostgreSQL integration test verifies a started event is rejected. |
| Store booking user/event/count/booking time/status and price-time total | Implemented for P4-01 | P4-01 creates bookings from the verified JWT subject, stores exact Decimal price/total snapshots, and verifies historical price after event price changes. |
| Concurrent bookings never oversell; cancellation returns inventory exactly once | Partial | P4-01 PostgreSQL concurrency test proves no booking oversells inventory. P4-02 implements conditional one-time restoration in a separate worktree, but its PostgreSQL verification could not run. |
| React SPA using HTML5, CSS3, Tailwind, React | Partial | P5 routes discovery/auth, attendee booking/history, and admin event management with session-aware navigation. Frontend checks pass; no live browser/API journey was run. |
| Registration/login, event dashboard/search, booking controls, My Bookings/cancel, admin forms | Partial | P5-01 through P5-03 connect these forms/pages to API clients with mocked UI tests. P4-02 backend code is not present in this branch, and full browser/API/PostgreSQL acceptance remains outstanding. |
| Responsive, visually appealing, clear UX | Partial | The discovery page uses responsive layout and accessible labels/states, with focused UI tests, and the owner approved the final filter disclosure. Broader accessibility/responsive review across the complete product remains pending. |
| TDD with Red-Green-Refactor, especially backend | Partial / unverified | P4-02 has an inspectable route-missing HTTP Red and passing HTTP Green, but later cases/PostgreSQL tests were added after implementation and no separate commits exist. P5 has route-missing and unexpected-field Red evidence; P5-01's expiry Red was invalid, and no separate test/implementation commits exist. Preserve these evidence gaps; do not invent chronology. |
| High meaningful test coverage | Partial | P4-01 backend unit (57), HTTP (49), frontend (46), and PostgreSQL integration (20) checks passed. P5 frontend suite passes 84 tests. No coverage report was run; P4-02 PostgreSQL behavior and full routed journeys remain unverified. |
| Clean/maintainable code and documentation | Foundation present | Architecture, learning, security, status, and workflow docs are substantial. Product code is too small to assess maintainability beyond the starter boundary. |
| Frequent descriptive commits | Unverified | The repository has a foundation commit and Phase 2 feature work; this short history does not establish a long-term commit cadence. Never fabricate history. |
| README project/setup/screenshots/My AI Usage | Partial | Project and local setup notes plus mandatory heading exist. No final product screenshots; AI section is a truthful instruction, not a completed personal reflection. |
| Test report | Not delivered | No report file; none should be written until the relevant suite has actually run. |
| Complete original AI exports in root `prompts/` | Not delivered / must be maintained | No `prompts/` directory was present in the inspected file list. Export each actual session in the tool's original format; never reconstruct a transcript from memory. |
| Public repository or verified Git bundle | Not delivered / unverified | No public link or verified bundle is documented. A bundle must be created and verified only at submission time. |
| Fresh repository with first commit after receiving assessment | Unverified | The current inspection cannot establish receipt date or repository provenance. Preserve truthful history and verify this criterion against the actual assessment receipt and Git metadata before submission. |
| Optional deployment | Deferred | No deployment configuration or live link; optional in PDF. |

## Project structure and implementation inspected

| Area | Present | Current responsibility / review |
|---|---|---|
| Root workspace | `package.json`, `pnpm-workspace.yaml`, lockfile, `.nvmrc` | pnpm workspace with distinct `backend/` and `frontend/` packages; consistent with the monorepo and separate-app requirement. |
| Backend | `backend/src/main.ts`, app/auth/users/events modules, Prisma boundary | NestJS Express application with global DTO validation, configured CORS, health/readiness, auth, role-protected event mutations, per-route throttling, and Prisma persistence. |
| Backend tests | Unit specs, mocked HTTP E2E specs, and PostgreSQL integration specs | P3-01: 44 backend unit, 32 HTTP, and 15 PostgreSQL tests passed; frontend has 19 tests. P1/P2 evidence is recorded in its own plan cards. |
| Frontend | `frontend/src/App.tsx`, `frontend/src/auth/`, `frontend/src/events/`, `frontend/src/bookings/`, test setup, CSS, Vite config | API-backed event discovery/search; P5-01 routes auth forms through a runtime-validated client and memory-only session. Booking/admin forms remain standalone; same-origin development proxy remains the API path. |
| Database/local services | Prisma schema/config/migration and guarded test harness; Compose templates | P1 migration and test harness are integrated and verified here; the original P1 worktree remains preserved. Do not expose local credentials or use local Compose unchanged in production. |
| Architecture and requirements | `docs/architecture`, `docs/requirements`, ADR | Useful conceptual architecture and requirements. Diagrams are labeled as target/conceptual in places; keep this distinction as implementation evolves. |
| Security/process docs | `docs/security`, `AGENTS.md`, `.github/copilot-instructions.md` | Strong baseline and AI/developer guidance are present. Operational controls remain design requirements, not implemented controls. |
| Learning and roadmap | `docs/learning`, `docs/development/roadmap.md` | Beginner-first learning workflow and milestones are documented. Ensure learner explanations do not become a reason to misreport unverified behavior. |

## Architecture and design assessment

The detailed security control inventory is in the
[security readiness audit](../security/security-readiness-audit.md). P2 auth
and P3-01 event mutation behavior are verified at their stated HTTP, UI, and
PostgreSQL boundaries. Booking authorization and production controls remain
unimplemented.

### Sound foundations

- A single repository contains two separately organized applications, which
  fits a solo assessment without conflating the browser and API boundaries.
- NestJS modular monolith and PostgreSQL are reasonable for this inventory and
  transaction domain; early microservices would add distributed consistency
  work without a demonstrated need.
- The HLD names HTTP, application, domain, and infrastructure responsibilities
  and correctly reserves inventory atomicity for PostgreSQL-backed behavior.
- Requirements capture the important ownership, price snapshot, state
  transition, and oversell concerns before feature implementation.
- AI/developer guidance already bans invented implementation/test evidence,
  secrets exposure, speculative scope, and commits without request.

### Important design choices still open

1. P3-02 search matching, combined-filter behavior, date/price inclusivity,
   sort order, bounded pagination, and owner-reviewed filter presentation are
   implemented and verified.
2. The P3-01 decision defers an admin-wide list/table. P5-03 uses the public
   upcoming list; archived/past-event management remains out of scope unless
   an admin-history requirement is approved.
3. ADR-002 records in-memory bearer token storage, controlled admin bootstrap,
   P2/P3 limits, and the P4-01 booking-write policy. Production shared limiter
   storage, trusted proxy configuration, and logout/revocation remain open.
4. P4-01's conditional transaction, price snapshot, and no-oversell behavior
   are implemented and PostgreSQL-tested. P4-02 pagination/privacy decisions
   are recorded; run its PostgreSQL tests when the isolated test server is
   available.
5. Define operational boundaries before deployment: readiness versus
   liveness, migration release step, least-privilege database roles, backup and
   restore, TLS, CORS/security headers, and secret management.

### Prioritized recommendations

**P0 — before dependent feature implementation:** keep the requirement/status
matrix current, preserve the original P1 worktree, and resolve the documented
P4-02 API/security decisions before starting that card.

**P1 — during feature delivery:** finish P4-02 history/cancellation with
bounded list queries, ownership checks, atomic restoration, and PostgreSQL
tests; then integrate attendee session/routing in P5. Continue API contract
documentation, CI checks for build/lint/typecheck/tests, secret scanning, and
dependency review.

**P2 — before submission/launch:** complete end-to-end journeys and
PostgreSQL-backed concurrency coverage; audit keyboard/screen-reader and
responsive behavior; distinguish readiness from liveness; document migration,
backup/restore and deployment operations; capture verified screenshots and
test results; complete truthful AI usage reflection and original prompt
exports; verify fresh-repository and submission requirements.

Avoid speculative additions such as payments, seat assignment, waitlists,
messaging, multi-tenancy, or microservices. The assessment defers those unless
a new requirement is documented and agreed.

## Audit maintenance

Update this review when a major milestone is delivered or before submission.
Change an item to implemented only when code and appropriate verification
support the claim. Auth behavior and rate limiting are verified at the
unit/mock/UI, HTTP, and isolated PostgreSQL boundaries stated above. This
audit does not certify dependency safety, environment secrecy, network
exposure, or production configuration. Record exact test commands/results in
the test report or relevant status document. Keep PDF-derived requirements in
sync with approved decisions and never replace missing AI exports with
reconstructed text.
