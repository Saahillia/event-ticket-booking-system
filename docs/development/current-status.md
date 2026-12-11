# Current project status

**Updated:** 2026-12-11

This file records verified progress and separates working foundation from
planned functionality. It contains no local environment values or credentials.

## Current phase

**P4-01 behavior is verified at the API, PostgreSQL, and component boundaries,
but the work item remains Implemented—unverified** because its exact initial
Red evidence and assessment-required test/implementation commit sequence are
not inspectable. It is on local branch `feature/phase-4-bookings`, created from
verified P3 commit `e735cf5`. Phase 2, P3-01, and P3-02 are verified on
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
rollback, and price-snapshot behavior are verified. The booking form remains
unmounted until P5 supplies session and route wiring. P4-02 is blocked before
planning/implementation until its booking-history pagination and wrong-owner
error-response contracts are chosen. The P4 branch is local and not yet
pushed. This does not make the application production-ready: the limiter is
single-process in-memory, and complete browser journeys remain unimplemented.

See the [assessment and repository audit](project-audit.md) for a
requirement-by-requirement point-in-time implementation status and prioritized
gaps. The [end-to-end implementation plan](implementation-plan.md) records
phase branch policy, P3-01 verification, the P3-02 execution plan and
approved contracts, P4-01 planning and verification evidence, and P4-02's
blocking decisions.

## Verified and established

- Stack decision: Node.js 24+, TypeScript, pnpm workspaces, NestJS API, React
  SPA with Vite and Tailwind, PostgreSQL, and Prisma. NestJS currently uses its
  Express adapter.
- Separate top-level `backend/` and `frontend/` applications exist in one
  monorepo. The API exposes process liveness and database readiness routes;
  the web app now includes the P3-02 API-backed event discovery/search page.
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
- Public event listing/search is verified in P3-02; P4-01 booking planning is
  complete and its API/form components are verified. Booking history and
  cancellation remain blocked as P4-02; routed SPA/session integration remains
  assigned to P5. Shared production rate-limit storage and deployment controls
  are not complete.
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
- No database schema migration was added for P4-01. Its form is not mounted in
  the SPA and no full browser booking journey was run; P5 owns session/routing
  integration. Shared rate-limit storage, production controls, and P4-02
  history/cancellation remain incomplete.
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

1. Resolve the P4-02 history pagination and wrong-owner error contracts recorded
   in the implementation plan, then plan and implement P4-02 on the same
   `feature/phase-4-bookings` branch.
2. Resolve/verify the existing `@nestjs/jwt@11.0.2` peer range warning against
   installed NestJS 12 before production exposure.
3. Confirm database URL roles: pooled runtime connection and direct migration
   connection if the chosen Prisma Postgres setup provides both.
4. Implement remaining features with TDD and follow the
   [security baseline](../security/security-baseline.md).

## Evidence and reporting rules

The successful query was read-only and did not modify database data. Re-run
checks after relevant changes and report the exact command and outcome. Never
infer that a feature works from a connection smoke test or a planned design.
