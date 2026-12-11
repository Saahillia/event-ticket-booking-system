# Assessment and repository audit

**Reviewed:** 2026-12-11
**Scope:** The supplied assessment PDF and all non-generated, non-secret
project files visible in this checkout. The PDF is intentionally git-ignored;
its durable requirements are summarized in
[assessment traceability](../requirements/assessment-traceability.md).
**Verification level:** Static inspection plus Phase 2, P3-01, and the P3-02
browser checkpoint's unit, mocked HTTP/UI, rate-limit E2E, lint, typecheck,
build, and PostgreSQL integration results recorded in the
[implementation plan](implementation-plan.md). No coverage report, dependency
vulnerability scan, penetration test, or complete browser journey was run.
`pnpm peers check` identified an existing
`@nestjs/jwt`/NestJS 12 peer-range mismatch that remains a pre-production item.

## Executive result

The repository is a documented project foundation with P1 persistence, P2
authentication, P3-01 administrator event mutations, and P3-02 public
discovery/search implemented and verified at their recorded boundaries. The
owner requested existing discovery filters be grouped behind a collapsible
control, reviewed the final arrow behavior, and approved the page. Booking and
complete routed browser journeys remain unimplemented. Auth and event rate
limits use single-process storage.
The application is not a completed or production-ready booking system; the
current implementation status is recorded below so future contributors do not
mistake planned work for delivered behavior.

## PDF requirement status

“Implemented” means there is inspectable working product behavior in this
checkout. Documentation of a target design alone is “documented/planned.”

| PDF area / requirement | Status | Repository evidence and gap |
|---|---|---|
| Objective: full-stack event booking with API, database, frontend, tests, modern workflow | Partial | Separate NestJS and React applications, PostgreSQL-backed auth, and P3-02 discovery/search exist; booking and complete end-to-end user journeys are not implemented. |
| Allowed backend technology and persistent database | Partial | Node/TypeScript/NestJS, PostgreSQL, and Prisma are selected. The P1 schema/migration and seven PostgreSQL integration tests are present and pass on this branch; auth persistence has four additional real-database tests. |
| Register and log in; token authentication | Partial | Auth routes, Argon2id hashing, JWT verification/role guards, configurable per-IP auth limits, and reusable forms pass unit, mocked HTTP, UI, PostgreSQL, and rate-limit E2E tests. Forms are not routed or connected to an API/session client. |
| Admin-only create/update/delete event | Partial | P3-01 API create/update/archive and add-seats operations are protected and verified with HTTP and PostgreSQL tests. Accessible standalone admin form components are tested but are not routed or connected to an API/session. |
| Upcoming event listing and search by name, venue, category, dates, price | Implemented — P3-02 verified | Public list/search routes, bounded filters/pagination, database-backed queries, and the API-backed discovery page are covered by HTTP, PostgreSQL, and UI tests. The owner-reviewed page groups existing filters behind an accessible disclosure. |
| Event ID/code/name/venue/category/date-time/price/inventory; unique event code | Implemented for P3-01 event mutation | API validates and normalizes event fields, uses decimal-string INR prices and UTC instants, and relies on PostgreSQL uniqueness and inventory constraints. P3-02 adds public listing/search over these records. |
| Book tickets; admin adds seats | Partial | Admin seat addition is implemented and PostgreSQL-tested; attendee booking and booking-driven inventory reservation are not implemented. |
| User booking list and owner cancellation before start, once only | Not implemented | A `Booking` persistence model exists, but no booking state-transition behavior or UI is implemented. |
| Ticket input whole number >= 1, <= inventory; rejected operation leaves inventory unchanged | Not implemented | No domain or database behavior. |
| Reject booking after event start | Not implemented | No time-aware use case or clock boundary. |
| Store booking user/event/count/booking time/status and price-time total | Partial persistence foundation | Prisma schema and verified migration persist these fields and price snapshots; no booking use case writes or reads them yet. |
| Concurrent bookings never oversell; cancellation returns inventory exactly once | Not implemented | Transaction design is documented; no booking transaction implementation or concurrency tests. |
| React SPA using HTML5, CSS3, Tailwind, React | Partial | React/Vite/Tailwind now renders the API-backed public discovery/search page; tested auth/admin components remain unrouted, and booking workflow is not implemented. |
| Registration/login, event dashboard/search, booking controls, My Bookings/cancel, admin forms | Partial | Public event discovery is API-backed and tested. Auth/admin forms remain standalone; registration/session routing, booking, and My Bookings journeys do not exist. |
| Responsive, visually appealing, clear UX | Partial | The discovery page uses responsive layout and accessible labels/states, with focused UI tests, and the owner approved the final filter disclosure. Broader accessibility/responsive review across the complete product remains pending. |
| TDD with Red-Green-Refactor, especially backend | Partial / unverified | P3-01 and P3-02 began with failing focused tests, then added API, PostgreSQL, rate-limit, and UI coverage. Commit history must be assessed from actual commits; do not claim unrecorded history. |
| High meaningful test coverage | Not met yet | P3-02 unit/module, HTTP, frontend, and PostgreSQL checks pass at recorded counts. Booking, inventory-concurrency, full user-journey tests, and coverage measurement remain open. |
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
| Frontend | `frontend/src/App.tsx`, `frontend/src/events/`, auth/event forms, test setup, CSS, Vite config | API-backed event discovery/search, typed API boundary, date/price formatting, and same-origin development proxy; auth/admin forms remain unrouted and no session client exists. |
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
2. The P3-01 decision defers an admin-wide list/table. Confirm whether the
   public upcoming list is sufficient for P5 admin workflows; do not add an
   admin history endpoint without an approved requirement.
3. ADR-002 records in-memory bearer token storage, controlled admin bootstrap,
   and P2/P3 route limits. Production shared limiter storage, trusted proxy
   configuration, and logout/revocation remain open.
4. Specify transaction/locking strategy and database constraints in a booking
   LLD before implementation. Prove oversell and one-time restoration behavior
   with real PostgreSQL integration tests.
5. Define operational boundaries before deployment: readiness versus
   liveness, migration release step, least-privilege database roles, backup and
   restore, TLS, CORS/security headers, and secret management.

### Prioritized recommendations

**P0 — before dependent feature implementation:** keep the requirement/status
matrix current; preserve the original P1 worktree; then write the
event/booking persistence LLD and establish each slice's PostgreSQL test
boundary.

**P1 — during feature delivery:** implement DTO allowlists and bounded
validation; database uniqueness/foreign-key/check constraints; atomic
conditional inventory mutations; safe response DTOs; ownership and role tests;
frontend loading/error/empty states and keyboard accessibility; paginated
search; API contract documentation; CI checks for build/lint/typecheck/tests,
secret scanning, and dependency review.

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
