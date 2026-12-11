# Current project status

**Updated:** 2026-12-11

This file records verified progress and separates working foundation from
planned functionality. It contains no local environment values or credentials.

## Current phase

**Persistence foundation (in progress).** The product scope, initial stack,
HLD, workspace, separate application skeletons, and local development
guidance are in place. A Prisma schema, Prisma 7 config, database provider,
and liveness/readiness routes now exist. Database migrations and PostgreSQL
integration verification remain incomplete. Domain features are intentionally
not being presented as complete.
See the [assessment and repository audit](project-audit.md) for a requirement-
by-requirement point-in-time implementation status and prioritized gaps.
The [end-to-end implementation plan](implementation-plan.md) describes the
proposed delivery sequence and the first implementation slice.

## Verified and established

- Stack decision: Node.js 24+, TypeScript, pnpm workspaces, NestJS API, React
  SPA with Vite and Tailwind, PostgreSQL, and Prisma. NestJS currently uses its
  Express adapter.
- Separate top-level `backend/` and `frontend/` applications exist in one
  monorepo. The API exposes process liveness and database readiness routes;
  the web app is a foundation screen.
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

## Implemented but not yet fully verified

- Prisma schema for `User`, `Event`, and `Booking`, Prisma 7 configuration,
  generated-client workflow, NestJS database provider, and liveness/readiness
  routes exist. Health tests use a mocked database provider; no migration has
  been applied and no PostgreSQL-backed integration test has run.
- The API does not yet use PostgreSQL for product behavior such as event or
  booking operations. There is no migration history or seed/admin bootstrap.
- Authentication, event CRUD/search, bookings, concurrency-safe inventory,
  booking cancellation, frontend user journeys, and production deployment are
  not complete. Auth-related files are present as uncommitted work, but have
  not been accepted as verified behavior.
- Only one phase and work item may be active at once. Phase 1 is active;
  Phase 2 is blocked until P1-01's migration and PostgreSQL integration exit
  criteria pass. Preserve the existing auth changes and do not continue Phase
  2 in parallel.
- The database smoke test confirms that the configured URL can execute a
  simple query. It does not prove Prisma configuration, migrations,
  authorization, booking behavior, production networking, or resilience.
- Prisma client generation previously failed because Prisma 7 rejects a
  datasource URL in the schema. A `backend/prisma.config.ts` now provides the
  URL. Prisma client generation and the automated unit/E2E, lint, typecheck,
  and build checks were rerun on 2026-12-11; exact results are recorded in the
  P1-01 execution notes in the implementation plan. E2E tests use a mocked
  database provider and do not replace PostgreSQL integration tests.

## Next recommended work

1. Generate the Prisma client and run the relevant automated checks.
2. Confirm database URL roles: pooled runtime connection and direct migration
   connection if the chosen Prisma Postgres setup provides both.
3. Create and review migrations; add a PostgreSQL-backed integration test
   before connecting persistence to application use cases.
4. Implement features with TDD and follow the
   [security baseline](../security/security-baseline.md).

## Evidence and reporting rules

The successful query was read-only and did not modify database data. Re-run
checks after relevant changes and report the exact command and outcome. Never
infer that a feature works from a connection smoke test or a planned design.
