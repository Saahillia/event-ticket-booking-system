# Event Booking Platform

**Project owner:** Saahil Lia · saahilklia22@gmail.com

A full-stack event ticket booking application developed from the Incubyte Event Ticket Booking System assessment. The goal is to deliver a maintainable, testable product—not just the minimum endpoint checklist—with a clear domain model, secure APIs, responsive user experience, and documentation that evolves alongside implementation.

## Project status

Phase 2 and P3-01/P3-02 are verified on `feature/phase-3-events`. P3-01 provides protected event mutation APIs and tested standalone admin form components. P3-02 adds public listing/search with bounded pagination and an owner-reviewed discovery page with accessible filters. P4-01 booking behavior passes HTTP, PostgreSQL, and component tests on `feature/phase-4-bookings`, but remains Implemented—unverified because its required TDD chronology is not inspectable. P4-02's bounded owner-scoped history and generic 404 contract is recorded and its backend implementation is in the separate Phase 4 worktree; PostgreSQL concurrency verification remains blocked on the unavailable isolated test server. P5-01 through P5-03 add routed auth/session, attendee booking/history, and admin event management to the pushed Phase 5 frontend branch; these remain Implemented—unverified because test/implementation commit chronology and a combined live API journey are not available. Frontend lint, typecheck, build, and 84 tests pass. P6 adds a partial CI workflow and API security headers/exact-origin CORS on `feature/phase-6-ci`; a high Prisma toolchain advisory, unavailable local PostgreSQL service, remaining security controls, and remote Actions run are unresolved. Current throttling is single-process only. See [current project status](docs/development/current-status.md) and the [implementation plan](docs/development/implementation-plan.md).

## Product overview

Attendees can discover and search upcoming events, reserve tickets, review their bookings, and cancel eligible bookings. Administrators can manage event listings and inventory. Booking and cancellation operations must keep event inventory correct under concurrent requests, and booking records must retain the price charged at booking time.

## Requirements-first implementation

The assessment's required API, business rules, frontend capabilities, quality expectations, and submission deliverables are captured in [assessment requirements and traceability](docs/requirements/assessment-traceability.md). The [product scope](docs/requirements/product-scope.md) records the user outcomes, acceptance criteria, exclusions, and open product decisions. These documents are the baseline before implementation; planned requirements must not be described as completed features.

The [project audit](docs/development/project-audit.md) maps these requirements
to the inspected repository and records implementation status, evidence,
architecture/design observations, and prioritized improvements. It is a
point-in-time review; update it as features change.

Before starting each feature, we will confirm its acceptance criteria, API contract and access rules, domain/data invariants, failure cases, security controls, and test coverage. We will then document the design and its "why" alongside the code. If an assessment requirement and product interpretation conflict, the conflict must be resolved and recorded before implementation so later phases stay aligned.

## Application structure: SPA does not mean one giant page

The assessment requires a **React single-page application (SPA)**. SPA describes how the browser application is delivered and navigated; it does **not** mean putting the whole product into one page or one oversized component. The frontend uses React Router for route-level pages, feature-focused components, shared navigation, and typed API modules. Its routes and auth/session flow are described in the [domain LLD](docs/architecture/domain-low-level-design.md); P5 verification is recorded in the implementation plan.

The backend is also not a single large controller: the NestJS API will be organized into cohesive modules and layers for HTTP handling, use-case orchestration, domain rules, and persistence. The frontend and backend remain separate applications that communicate through the REST API.

## Technology

- **Workspace/runtime:** pnpm workspaces and Node.js 24 LTS keep the separately organized backend and frontend together while allowing independent commands and deployments.
- **API:** TypeScript and NestJS provide explicit modules, dependency injection, validation, and authorization seams for a layered REST API. NestJS uses its Express adapter here; we chose NestJS's structure rather than building conventions around Express directly.
- **Web:** React, TypeScript, Vite, and Tailwind meet the assessment requirements and support a fast, responsive, modular SPA.
- **Persistence:** PostgreSQL and Prisma are selected for relational integrity, transactional inventory updates, and versioned schema migrations.
- **Quality:** Vitest powers backend and web tests, React Testing Library verifies UI behavior, Oxlint checks code, and Playwright end-to-end coverage is planned for user journeys.
- **Authentication:** P2-01 adds Argon2id hashing, short-lived JWT bearer tokens, API guards, reusable form components, and PostgreSQL-backed registration/login. P2-02 adds auth-route throttling and bounded JSON bodies. P5-01 connects the forms to those APIs and keeps the access token in React memory only; reloading requires another sign-in.
- **Local services:** Docker Compose will provide PostgreSQL for repeatable development and integration testing.

The "why" and alternatives for the initial choices are in [ADR-001](docs/decisions/ADR-001-technology-stack.md). Each later design choice will be explained in its relevant architecture/learning documentation. AI and developer contributors must also follow [AGENTS.md](AGENTS.md), the [Copilot instructions](.github/copilot-instructions.md), and the [security baseline](docs/security/security-baseline.md).

## Repository layout

```text
backend/               NestJS REST API
frontend/              React single-page application
docs/
  architecture/        HLD, domain model, and evolving LLD
  decisions/           Architecture decision records
  development/         Delivery plan and engineering workflow
  learning/             Beginner-first concepts, worked examples, and interview prep
  requirements/        Product scope and acceptance criteria
  security/             Security baseline and feature-level verification expectations
.github/
  copilot-instructions.md  Repository-specific Copilot working rules
AGENTS.md               Repository-wide AI/developer instructions
prompts/               Add the unedited AI chat exports required for submission
```

## Getting started

### Prerequisites

- Node.js 24 or newer
- pnpm 11.24.0
- Docker with Docker Compose

### Install and run

```bash
pnpm install
cp -n .env.example .env
cp -n backend/.env.example backend/.env
docker compose up -d postgres
pnpm dev
```

The web development server is available at `http://localhost:5173`; the API listens on `http://localhost:3000` and exposes process liveness at `http://localhost:3000/api/health` and database readiness at `http://localhost:3000/api/health/ready`. PostgreSQL runs locally on port `5432`. Registration/login persist users through Prisma/PostgreSQL and are covered by migration-backed integration tests. Admin event mutation APIs are implemented. The public event list/search API and discovery page are implemented and browser-reviewed in P3-02; existing filters are grouped behind a disclosure control. P5-01 routes sign-in/registration and keeps the bearer token in memory. P5-02 connects attendee booking and history UI to the API contracts; P5-03 routes administrator event management. The active Phase 5 backend base does not yet include P4-02 history/cancellation routes, so this UI needs that Phase 4 work integrated before a live booking-history journey works.

The root `.env` is for Docker Compose; `backend/.env` is for backend runtime configuration. Both are ignored by Git. The frontend calls the same-origin `/api` path, which Vite proxies to the local backend during development, so it currently needs no frontend environment file. See [environment configuration notes](docs/development/environment-configuration.md) before adding values.

The backend now requires `JWT_SECRET` to start. Generate a unique local value
with `openssl rand -base64 48` and place it in `backend/.env`; never commit it.
`INITIAL_ADMIN_EMAIL` and `INITIAL_ADMIN_PASSWORD` are needed only when
explicitly running the administrator seed. Do not run that seed against a
non-test or production database during local setup.

### Start applications individually

Run each command from the repository root in its own terminal:

```bash
# Terminal 1: NestJS backend
pnpm --filter @event-booking/backend dev

# Terminal 2: React frontend
pnpm --filter @event-booking/frontend dev
```

Or use `pnpm dev` to start both. The backend health endpoint is `http://localhost:3000/api/health`; the frontend is `http://localhost:5173`.

To stop the local PostgreSQL container later, run `docker compose down` from the repository root. This stops the container but preserves its named data volume.

### Quality checks

```bash
pnpm test
pnpm test:e2e
pnpm --filter @event-booking/backend test:postgres
pnpm lint
pnpm typecheck
pnpm build
```

These are not the final assessment test report. P4-01 passed 57 backend unit
tests, 49 HTTP tests, and 20 guarded PostgreSQL integration tests. P5-01
currently passes 60 frontend tests; frontend lint, typecheck, and build pass.
Backend lint retains two pre-existing warnings in `app.controller.spec.ts`.
P4-02 and the complete routed booking/admin journeys remain incomplete, and
production multi-instance rate limiting is not established.

## Engineering approach

- Implement behavior using focused tests first, then make them pass, then refactor.
- Keep domain rules in the API/domain layer rather than relying on UI validation.
- Enforce authorization on the server for every admin-only or user-owned operation.
- Use database transactions and concurrency-safe inventory updates for booking/cancellation.
- Record design decisions and update the relevant HLD/LLD and runbooks as implementation changes.
- For each meaningful implementation, document what it does, why it is needed, why this approach was selected over alternatives, key concepts, trade-offs, verification, and interview talking points.
- Keep commits small and descriptive. AI-assisted commits must include the assessment-required co-author trailer.

## Documentation map

- [Product scope and initial acceptance criteria](docs/requirements/product-scope.md)
- [Assessment requirements and submission traceability](docs/requirements/assessment-traceability.md)
- [High-level architecture and domain model](docs/architecture/architecture-overview.md)
- [Technology stack decision](docs/decisions/ADR-001-technology-stack.md)
- [Current project status](docs/development/current-status.md)
- [Repository and assessment audit](docs/development/project-audit.md)
- [Foundation implementation: what and why](docs/development/foundation.md)
- [Milestones and working agreements](docs/development/roadmap.md)
- [End-to-end implementation plan](docs/development/implementation-plan.md)
- [Environment configuration](docs/development/environment-configuration.md)
- [Security baseline](docs/security/security-baseline.md)
- [Security readiness audit](docs/security/security-readiness-audit.md)
- [Repository-wide AI/developer rules](AGENTS.md)
- [Copilot repository instructions](.github/copilot-instructions.md)
- [Beginner-first learning path](docs/learning/00-learning-path.md)
- [Separate application boundaries lesson](docs/learning/01-application-boundaries.md)
- [OOP and SOLID from first principles](docs/learning/02-oop-and-solid.md)
- [Atomic ticket booking and price snapshots](docs/learning/04-atomic-ticket-booking.md)
- [SPA routing and in-memory sessions](docs/learning/05-spa-routing-and-memory-sessions.md)
- [Attendee and administrator journeys](docs/learning/06-attendee-and-admin-journeys.md)

Each feature walkthrough will explain the problem, why the implementation approach was chosen over alternatives, relevant concepts and trade-offs, verification, and interview talking points. See the roadmap's guided learning format.

## AI usage and assessment evidence

The assessment requires a **“My AI Usage”** section describing tools used, how they were used, and a reflection, as well as complete unedited AI conversation exports in `prompts/`. These are submission deliverables, not something to fabricate: maintain accurate records for every tool/session used, export or save the original conversations in the required format, and complete the reflection based on actual use before submission. Each AI-assisted commit must carry the required co-author trailer; see the assessment PDF for the exact submission requirements.

## Delivery artifacts

Screenshots, a test report, final local setup instructions, and the public repository link or Git bundle will be added when those deliverables exist and have been verified.
