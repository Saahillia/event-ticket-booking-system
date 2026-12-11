# Current project status

**Updated:** 2026-12-11

This file records verified progress and separates working foundation from
planned functionality. It contains no local environment values or credentials.

## Current phase

**Phase 2 is verified** on `feature/phase-2-auth-abuse-controls`: P2-01 auth
and PostgreSQL persistence, and P2-02 auth-route abuse controls, are complete.
The verified P1-01 migration and test harness were copied into this Phase 2
branch without merging the P1 branch; the original P1 worktree remains intact.
This does not make the application production-ready: the limiter is
single-process in-memory and event/booking routes do not exist yet.

See the [assessment and repository audit](project-audit.md) for a
requirement-by-requirement point-in-time implementation status and prioritized
gaps. The [end-to-end implementation plan](implementation-plan.md) records
the P1/P2 branch boundary, verification evidence, dependencies, and P2-01
execution plan.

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
  generated-client workflow, NestJS database provider, liveness/readiness
  routes, and the versioned initial migration are present in this P2 worktree.
  The original P1 worktree remains preserved separately.
- Auth registration/login persistence is verified against PostgreSQL with
  Argon2id hashes, normalized unique email, safe DTOs, and token issuance.
  The admin seed is implemented but has not been run.
- Routed SPA/session integration remains assigned to P5. Event CRUD/search,
  bookings, concurrency-safe inventory, production shared rate-limit storage,
  and deployment controls are not complete.
- P2-02 applies 5 registration and 10 login requests per 15 minutes per IP,
  validates environment overrides, returns `429`/`Retry-After`, and caps JSON
  bodies at 100 KiB. The in-memory limiter is limited to one API process;
  future public event/booking routes need their own policies.
- `pnpm --filter @event-booking/backend test:postgres` passed on this branch:
  the initial migration applied and all 11 PostgreSQL tests passed (7
  persistence/readiness and 4 auth persistence cases). This does not verify
  booking behavior, production networking, or resilience.
- `pnpm test` passed (36 backend and 10 frontend tests); `pnpm test:e2e`
  passed (14 HTTP tests); `pnpm --filter @event-booking/backend test:postgres`
  passed (11 PostgreSQL tests); lint, typecheck, build, and diff checks passed.
  Exact evidence and pre-existing lint warnings are recorded in the P2-02
  implementation-plan card.

## Next recommended work

1. Begin P3-01 event management with a saved, reviewed work-item plan.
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
