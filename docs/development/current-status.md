# Current project status

**Updated:** 2026-12-12

This file records verified progress and separates working foundation from
planned functionality. It contains no local environment values or credentials.

## Current phase

**P6 is in progress on `feature/phase-6-ci`**, created from pushed P5 commit
`a088374`. P6-02's CI workflow is Partial: local non-DB checks pass, but the
isolated PostgreSQL server is unavailable, the dependency audit detects a high
Prisma-toolchain advisory, and no remote Actions run exists. P6-01 is Partial.
Its implemented slices add API security headers and exact-origin CORS, generic
unexpected-error responses, redacted structured error logs, server-generated
request IDs, and Node HTTP header/request receipt timeouts. The OWASP evidence
map is documented. `pnpm test` passed 147 unit/UI tests, the HTTP suite passed
56 tests, and lint/typecheck/build passed. PostgreSQL integration is blocked by
the unavailable local test server; the production audit still reports one
high Prisma-transitive advisory and there is no remote Actions run. Production
TLS/proxy, DB role review, and P4-02 history/cancellation integration remain
open; no complete booking journey is claimed.

P6-03 is Implemented—unverified. The public header makes account creation and
the admin portal visible, successful admin login opens event management, and
event/admin/booking timestamps and date filters use Asia/Kolkata independently
of the browser timezone. The auth pages and footer have been refreshed; INR
price remains an exact decimal string. Under `TZ=UTC`, focused frontend tests
passed (5 files, 45 tests); the full frontend suite passed (18 files, 86 tests),
and frontend typecheck, lint, and build passed. The
backend event HTTP suite passed 17 tests covering admin creation, role denial,
and decimal-string price through an in-memory persistence double. This does
not verify PostgreSQL persistence or a live browser/device accessibility
review. P6-04 is planned to add sourced India event listings and a separate
attributed, non-bookable past-event gallery; seeded availability/prices must
be labeled as demonstration reservations, not official tickets.

P5-01 through P5-03 are committed and pushed on
`feature/phase-5-frontend` (`a088374`). Repeated verification passed:
`pnpm --dir frontend lint`, `pnpm --dir frontend typecheck`,
`pnpm --dir frontend build`, `pnpm --dir frontend test` (18 files, 84 tests),
and `git diff --check`. This proves the frontend checks and mocked API-client
journeys only. The assessment's separate test/implementation commit chronology
was not created, and P4-02 backend routes were not integrated into P5; P5
therefore remains Implemented—unverified. The in-memory bearer-token policy in
ADR-002 remains the contract.

**P4-01 behavior is verified at the API, PostgreSQL, and component boundaries,
but the work item remains Implemented—unverified** because its exact initial
Red evidence and assessment-required test/implementation commit sequence are
not inspectable. It is on pushed branch `feature/phase-4-bookings` at commit
`1baa08f`, created from verified P3 commit `e735cf5`. Phase 2, P3-01, and
P3-02 are verified on
`feature/phase-3-events`. P3-01 delivers protected event mutation APIs and
tested standalone form components. P3-02 owner decisions select AND-combined
filters, case-insensitive partial name/venue matching, exact category,
inclusive ranges, stable chronological ordering, bounded pagination
(maximum page 10,000 and limit 50), viewer-local calendar-day filtering,
`en-IN`/24-hour display, and 60 requests per 15 minutes per direct IP per
public read route. The public list/search API and responsive discovery page
were browser-reviewed; the owner approved the final warm-editorial page and
accessible collapsed-by-default Filters control.

P4-01 adds an attendee-only booking API with atomic PostgreSQL inventory
decrement, booking-time price snapshot, a dedicated write limit, and reusable
frontend booking components. API behavior and PostgreSQL concurrency,
rollback, and price-snapshot behavior are verified. The P4-02 API contract is
now selected: bounded newest-first pages and the same generic 404 for missing
and non-owned booking IDs. Its backend implementation is in the isolated Phase
4 worktree; HTTP tests pass there, but PostgreSQL transaction checks are blocked
because `127.0.0.1:55432` is unavailable. This does not make the application
production-ready: the limiter is single-process in-memory and combined browser
journeys remain unverified.

P5-01 adds `/`, `/events`, `/login`, `/register`, and a not-found route;
registration/login call the real auth endpoints through a runtime-checked
client. The access token and user stay in React memory, expire with the token,
and are cleared on sign-out or reload. The client copies only allowlisted
response fields into session state. This is not a full browser journey against
a live backend. P5-02 and P5-03 are implemented as separate serial cards.
P5-02 calls the recorded P4-02 contract, but that backend route is not
integrated into this branch; a live attendee history journey cannot run until
those backend changes are carried forward.

See the [assessment and repository audit](project-audit.md) for a
requirement-by-requirement point-in-time implementation status and prioritized
gaps. The [end-to-end implementation plan](implementation-plan.md) records
phase branch policy, P3-01 verification, P3-02 decisions, P4-01 planning and
verification evidence, P4-02 contract and boundary evidence, and P5-01 through
P5-03 implementation and verification evidence.

## Verified and established

- Stack decision: Node.js 24+, TypeScript, pnpm workspaces, NestJS API, React
  SPA with Vite and Tailwind, PostgreSQL, and Prisma. NestJS currently uses its
  Express adapter.
- Separate top-level `backend/` and `frontend/` applications exist in one
  monorepo. The API exposes process liveness and database readiness routes;
  the SPA includes P3-02 API-backed event discovery and the P5-01 auth/session
  routes described above.
- Root and backend environment templates are separated and local `.env` files
  are Git-ignored. No credential values belong in this document.
- Docker Compose can provide a local PostgreSQL service.
- On 2026-12-11, a read-only `SELECT 1` using `DATABASE_URL` from
  `backend/.env` succeeded through the Node PostgreSQL driver.
- The Prisma agent plugin was registered for VS Code at user scope. It is
  development guidance and does not itself configure the application's ORM.
- Milestone 0 (Product decisions & Domain LLD) documentation exists:
  - Formally resolved open product/access/security decisions in `docs/decisions/ADR-002-product-and-domain-decisions.md` (P0-01).
  - Configured `@prisma/engines` and `prisma` build approvals in `pnpm-workspace.yaml` (P0-02).
  - Authored comprehensive Domain Low-Level Design (LLD), database ERD, transaction sequence diagrams, and REST API specification in `docs/architecture/domain-low-level-design.md` (P0-03).

## Implemented features and remaining scope

- Prisma schema for `User`, `Event`, and `Booking`, Prisma 7 configuration,
  generated-client workflow, NestJS database provider, liveness/readiness
  routes, and the versioned initial migration are present in this P2 worktree.
  The original P1 worktree remains preserved separately.
- P3-01 administrator event mutation routes and callback-driven create/edit,
  add-seats, and archive components are verified. No P3 schema migration was
  needed. The APIs are protected and validated; PostgreSQL tests verify exact
  price persistence, duplicate-code conflicts, inventory changes, archive
  idempotency, and booking-history preservation. The components remain
  unrouted until P5.
- Auth registration/login persistence is verified against PostgreSQL with
  Argon2id hashes, normalized unique email, safe DTOs, and token issuance.
  The admin seed is implemented but has not been run.
- Public event listing/search is verified in P3-02; P4-01 booking API/form
  components are verified. P5-02 attendee and P5-03 admin frontend journeys
  are implemented—unverified in this worktree. P4-02 history/cancellation
  remains unintegrated from its Phase 4 worktree. Shared production rate-limit
  storage and deployment controls are not complete.
- P3-02 checkpoint checks passed: backend unit/module tests (51), mocked HTTP
  tests (40), frontend tests (33), and PostgreSQL integration tests (17).
  Backend/frontend typechecks and builds passed; frontend lint passed and
  backend lint retains two existing `unbound-method` warnings in
  `app.controller.spec.ts`. The owner reviewed and approved the final local
  discovery-page refinement; this is not a complete attendee journey or
  production deployment.
- P2-02 applies 5 registration and 10 login requests per 15 minutes per IP,
  validates environment overrides, returns `429`/`Retry-After`, and caps JSON
  bodies at 100 KiB. Public event reads and event mutations have separate
  configurable per-route limits. P4-01 booking writes use a separate
  configurable limit of 10 requests per 15 minutes per direct IP and verify
  `429`/`Retry-After`; the in-memory limiter is limited to one API process.
- P4-01 verification passed: backend unit tests (57), HTTP tests (49), guarded
  PostgreSQL integration tests (20), and frontend tests (46). Backend and
  frontend typechecks/builds passed; both linters passed, with two pre-existing
  backend `unbound-method` warnings in `app.controller.spec.ts`.
- P5 frontend verification passed: `pnpm --dir frontend lint`,
  `pnpm --dir frontend typecheck`, `pnpm --dir frontend build`,
  `pnpm --dir frontend test` (18 files, 84 tests), and `git diff --check`.
  This verifies mocked frontend behavior, not a live browser-to-API flow. P5
  cards remain Implemented—unverified because the assessment-required
  test-only/implementation commit chronology is absent.
- No database schema migration was added for P4-01/02. P5 connects attendee
  booking UI to P4-01 and history/cancellation UI to the P4-02 contract, but
  the P4-02 server code is not present on this branch. No full browser booking
  journey was run. Shared rate-limit storage and production controls remain
  incomplete.
- `pnpm --filter @event-booking/backend test:postgres` passed on this branch:
  the initial migration applied and all 11 PostgreSQL tests passed (7
  persistence/readiness and 4 auth persistence cases). This does not verify
  booking behavior, production networking, or resilience.
- `pnpm test` passed (36 backend and 10 frontend tests); `pnpm test:e2e`
  passed (14 HTTP tests); `pnpm --filter @event-booking/backend test:postgres`
  passed (11 PostgreSQL tests); lint, typecheck, build, and diff checks passed.
  Exact evidence and pre-existing lint warnings are recorded in the P2-02
  implementation-plan card.
- P3-01 checks passed: backend unit tests (44), frontend tests (19), backend
  HTTP tests (32), and PostgreSQL integration tests (15); backend/frontend
  typechecks and builds, both linters, and `git diff --check` passed. Backend
  lint still reports two pre-existing `unbound-method` warnings in
  `app.controller.spec.ts`. See the P3-01 card for exact commands and scope.

## Next recommended work

1. Implement P6-04's sourced event listings and attributed past-event gallery
   on the current P6 branch; keep demo availability and prices clearly
   distinguished from official ticket inventory.
2. Carry the P4-02 implementation and docs onto `feature/phase-5-frontend`
   after resolving its PostgreSQL test database gap; then run the combined
   backend/frontend attendee journey.
3. Review P5 implementation and provide the assessment-required separate
   test/implementation commits only when authorized; do not invent history.
4. Resolve/verify the existing `@nestjs/jwt@11.0.2` peer range warning against
   installed NestJS 12 before production exposure.
5. Confirm database URL roles: pooled runtime connection and direct migration
   connection if the chosen Prisma Postgres setup provides both.
6. Implement remaining features with TDD and follow the
   [security baseline](../security/security-baseline.md).

## Evidence and reporting rules

The successful query was read-only and did not modify database data. Re-run
checks after relevant changes and report the exact command and outcome. Never
infer that a feature works from a connection smoke test or a planned design.
