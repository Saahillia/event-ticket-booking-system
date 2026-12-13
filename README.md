# Event Booking Platform

**Project owner:** Saahil Lia · saahilklia22@gmail.com

A full-stack event ticket booking application developed from the Incubyte Event Ticket Booking System assessment. The goal is to deliver a maintainable, testable product—not just the minimum endpoint checklist—with a clear domain model, secure APIs, responsive user experience, and documentation that evolves alongside implementation.

## Project status

This checkout contains the attendee/admin SPA, NestJS REST API, Prisma/PostgreSQL persistence, authentication, event discovery/management, ticket booking, booking history/cancellation, and archived-event history. The P7 deployment configuration and shared PostgreSQL rate limiter are prepared locally; the P7 HTTP and PostgreSQL checks pass as recorded in the implementation plan. Earlier GitHub Actions run [48992705590](https://github.com/Saahillia/event-ticket-booking-system/actions/runs/48992705590) passed the Phase 6 workflow, but does not cover P7. The project is **not ready for public deployment**: no Vercel/Neon resources, production secrets/roles, live deployment, smoke test, or backup/restore drill exists. See [current project status](docs/development/current-status.md), the [implementation plan](docs/development/implementation-plan.md), and the [assessment audit](docs/development/project-audit.md) for evidence and remaining work.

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
- **Local services:** Docker Compose or Podman provides PostgreSQL for repeatable development and integration testing.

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

## Run it on a new computer

The following setup is for local development on Linux, macOS, or Windows via
WSL2. Use a supported Node.js 24 release and the pinned pnpm version. Do not
copy a developer's `.env` files; create your own local values from the tracked
templates.

## Getting started

Follow these commands from the repository root. They work on Linux, macOS, and
Windows with WSL; use a terminal that has Node.js, pnpm, and your container
runtime on `PATH`.

### 1. Install prerequisites

- Node.js 24 or newer
- pnpm 11.24.0 (`corepack enable` then `corepack prepare pnpm@11.24.0 --activate`)
- Docker Engine with the Compose plugin, or Podman
- OpenSSL, to generate the local JWT signing secret

Clone the public repository after it has been published (replace the URL if
the repository name changes), then enter its root directory:

```bash
git clone https://github.com/Saahillia/event-ticket-booking-system.git
cd event-ticket-booking-system
```

Check the installed versions:

```bash
node --version
pnpm --version
docker --version
docker compose version
```

If pnpm is not installed, activate the version pinned in this repository:

```bash
corepack enable
corepack prepare pnpm@11.24.0 --activate
```

If you use Podman instead of Docker, check it with `podman --version` and
`podman info`. The app's guarded backend command prefers a running Docker
Engine, then falls back to Podman. PostgreSQL is bound to loopback only.

### 2. Install packages and create local configuration

```bash
pnpm install --frozen-lockfile
cp -n .env.example .env
cp -n backend/.env.example backend/.env
openssl rand -base64 48
```

Copy the last command's output into the `JWT_SECRET` value in `backend/.env`.
Keep it private and do not commit either `.env` file. On PowerShell, use
`Copy-Item -Path .env.example -Destination .env` and
`Copy-Item -Path backend/.env.example -Destination backend/.env` only when the
destination files do not already exist. Set `JWT_SECRET` in
`backend/.env` using the output of `openssl rand -base64 48`.

On Windows, run the commands in WSL2 for the closest match to the documented
shell and container workflow. The PowerShell file-copy commands above are
provided for users who create the two files outside WSL.

The root `.env` configures the local container. `backend/.env` configures the
API. The guarded dev runner overrides only `DATABASE_URL` for its own local
startup, leaving both files untouched; the browser calls same-origin `/api`
through Vite, so no frontend `.env` is needed.

### 3. Start the database and apply migrations

**Recommended: let the backend command do this automatically.** The command
starts Docker Compose when Docker Engine is available, or starts/creates the
`incubyte-postgres` Podman container otherwise. It checks the exact loopback
database target, retries PostgreSQL startup, deploys the checked-in Prisma
migrations, and only then launches Nest. If startup or migration fails, the
backend exits before accepting API requests.

To start Docker PostgreSQL yourself first (optional):

```bash
docker compose up -d postgres
docker compose ps
```

For Podman, an existing container can be started with:

```bash
podman start incubyte-postgres
podman ps
```

On a first Podman run, the backend dev command creates the container and its
persistent `incubyte_postgres_data` volume automatically.

### 4. Start the backend and frontend

**One command:**

```bash
pnpm dev
```

This starts both applications in parallel. For separate terminals, run from
the repository root:

```bash
# Terminal 1: local database, migrations, then NestJS API
pnpm --filter @event-booking/backend dev
```

```bash
# Terminal 2: React/Vite frontend
pnpm --filter @event-booking/frontend dev
```

Open <http://localhost:5173>. The API listens on <http://localhost:3000>.
Check process liveness at <http://localhost:3000/api/health> and database plus
schema readiness at <http://localhost:3000/api/health/ready>. Readiness must
return `200` with `"schema":"ready"` before database-backed actions can work.

Public registration creates attendee accounts only. Passwords are stored in
PostgreSQL as Argon2id hashes and are never returned by the API. Visitors
cannot create admin accounts. Admins are provisioned explicitly with the
controlled seed; do not run it against a remote or production database.

### 5. (Optional) Add demo events or provision a local admin

The demo catalog seed accepts only the loopback `event_booking` database. Run
it after the backend has applied migrations:

```bash
DATABASE_URL='postgresql://event_booking:local-only-change-me@127.0.0.1:5432/event_booking?schema=public' pnpm --filter @event-booking/backend seed:demo-events
```

For a local admin, first set a private `INITIAL_ADMIN_EMAIL` and a unique
`INITIAL_ADMIN_PASSWORD` in `backend/.env`. Then explicitly target the known
local database with this command so `.env` cannot send the seed to a remote
host:

```bash
DATABASE_URL='postgresql://event_booking:local-only-change-me@127.0.0.1:5432/event_booking?schema=public' pnpm --filter @event-booking/backend exec prisma db seed
```

The checked-in template leaves both admin credential values blank. Set an
operator-controlled email and a unique password in your ignored
`backend/.env` before explicitly running the seed. It creates that account as
an ADMIN or, when deliberately rerun, synchronizes (resets) the password for
that same existing ADMIN. It refuses to promote an existing attendee with the
same email. Keep the actual password in `.env` only; do not paste it into
README, source, or screenshots, and never run this local provisioning command
against production. Public registration always creates an attendee and cannot
access the admin portal.

### Stop local services

Stop the app terminals with `Ctrl+C`. Stop the database container when you no
longer need it:

```bash
# Docker Compose
docker compose down
```

```bash
# Podman
podman stop incubyte-postgres
```

These commands preserve the named database volume. To remove local data as
well, use `docker compose down --volumes` or `podman volume rm
incubyte_postgres_data` only when you intend to delete that data.

### Troubleshooting

```bash
# Confirm database container state
docker compose ps
# Or, when using Podman:
podman ps -a

# Check API liveness and database/schema readiness
curl -i http://localhost:3000/api/health
curl -i http://localhost:3000/api/health/ready

# Check that the public event endpoint is responding
curl -i http://localhost:3000/api/events
```

If the backend reports `EADDRINUSE`, another process already owns the API
port; stop that process before restarting. If readiness reports a missing
schema, stop the old direct Nest watcher and start the backend with
`pnpm --filter @event-booking/backend dev` so the guarded migration runs.
Never fix a local error by pointing development at a production database.
See [environment configuration notes](docs/development/environment-configuration.md)
for the database, migration, and secret boundaries.

### Quality checks

The PostgreSQL integration suite uses a separate disposable database on
loopback port `55432`; it must never point to a developer or production
database. With Docker Compose available, start that isolated service and create
its ignored connection file before running the integration suite:

```bash
docker compose -f docker-compose.test.yml up -d --wait postgres-test
cp backend/test.env.example backend/.env.test
pnpm --filter @event-booking/backend test:postgres
```

When finished, remove only the disposable test service and its test volume:

```bash
docker compose -f docker-compose.test.yml down --volumes
```

Then run the workspace checks:

```bash
pnpm test
pnpm test:e2e
pnpm --filter @event-booking/backend test:postgres
pnpm lint
pnpm typecheck
pnpm build
```

**Latest local verification (2026-12-13):** `pnpm test` passed (backend unit
79/79; frontend 103/103), `pnpm test:e2e` passed (74/74), and
`pnpm --filter @event-booking/backend test:postgres` passed (29/29; no pending
migrations). `pnpm lint`, `pnpm typecheck`, and `pnpm build` passed. The last
full dependency audit on 2026-12-12 reported no known vulnerabilities; it was
not rerun for this checkpoint. GitHub Actions run `48992705590` passed the
Phase 6 workflow, but there is no P7 CI result, full browser-to-API-to-database
journey, or production smoke test. This is the current test result summary;
the separately packaged final assessment report is not yet delivered. Genuine
application screenshots are included below and in
[`docs/assessment/screenshots/`](docs/assessment/screenshots/).

## Deployment status: Vercel readiness work is in progress

The owner selected Vercel after the code, documentation, and GitHub branch
work. Deployment preparation is now the active phase. No Vercel project,
production database, or live URL has been created or verified yet.

Vercel documents separate project roots for monorepos and a NestJS deployment
as a function ([monorepos](https://vercel.com/docs/monorepos),
[NestJS on Vercel](https://vercel.com/kb/guide/ship-a-nestjs-app-on-vercel)).
The browser API clients now accept `VITE_API_BASE_URL`; local development keeps
using relative `/api/...` paths and the Vite proxy. Local Vercel configuration
is prepared for separate `frontend/` and `backend/` project roots, with React
Router deep-link fallback and the NestJS API in Singapore. The owner selected
Neon Singapore for PostgreSQL and will configure Vercel manually. Follow the
[Vercel and Neon runbook](docs/deployment/vercel-neon-runbook.md) for exact
dashboard values and manual migration steps.

Before any public deployment, resolve and verify all of the following:

- The pushed `feature/phase-6-ci` branch passed GitHub Actions run
  `48992705590`; rerun CI after any deployment-related change. This does not
  verify deployment, live browser flows, or production operations.
- Merge and verify the Vercel config and configurable API origin. Set the exact
  `VITE_API_BASE_URL` and `WEB_ORIGIN` after Vercel assigns project domains.
- Recheck the committed workspace overrides and lockfile on the Prisma/Nest
  CLI toolchain upgrades; the current audit is clean, but upstream package
  releases may supersede the overrides.
- Create the selected Neon Singapore project. Configure separate
  least-privilege migration and runtime roles, backups, and a tested restore
  procedure. Do not use the local Compose database in Vercel.
- Configure deployment secrets (`DATABASE_URL`, `JWT_SECRET`, exact
  `WEB_ORIGIN`, and reviewed rate-limit values) in the hosting secret manager;
  never put them in source, browser-visible `VITE_*` variables, or logs.
- Set `RATE_LIMIT_STORAGE=postgres` in Vercel. The API now has a PostgreSQL
  shared store and uses Vercel's platform-forwarded client IP header. Verify
  this across separate live function invocations before public release.
- Run the protected main-only migration workflow with the Neon migration role,
  then verify readiness,
  liveness, registration/login, event discovery, booking, cancellation,
  admin authorization, redacted logs, and rollback against the actual hosted
  services before promoting a public production deployment.

No deployment URL or live application is claimed. Vercel can host the web/API
compute, but PostgreSQL remains an external managed service. This checklist is
not evidence of a live deployment; production provider and operations gates
must be completed before public production exposure.

## Source reuse and copyright

Original project materials are © 2026 Saahil Lia, all rights reserved. No
open-source license is granted. Third-party assets retain their own license
and attribution terms. The repository is public for recruiter review; GitHub's
platform terms govern repository viewing and forking. See [LICENSE](LICENSE).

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

## My AI Usage

**Recorded in this README update:** OpenAI Codex (GPT-6) was used to inspect
the supplied assessment PDF and repository documentation, compare the
requirements with current test results, review backend/frontend changes, and
draft setup and deployment-readiness notes. This work included five read-only
Codex review-agent sessions for deployment, assessment/docs, backend, and
frontend checks. The repository owner remains responsible for reviewing the
changes, understanding the implementation, and verifying every claim before
submission.

**Owner's reflection:** Complete this paragraph from your own experience
before submission. Describe what AI assistance changed in your workflow, what
you reviewed or corrected, and what you learned. This reflection is deliberately
not written on your behalf.

The assessment also requires an original, unedited export of every AI session
used for this project under the root `prompts/` directory. No `prompts/`
directory or complete set of exports is present in this checkout at the time of
this audit. Export the original conversations from each tool; do not recreate
or summarize missing history. For every AI-assisted commit, use the truthful
tool identity in the required co-author trailer.

## Assessment delivery artifacts

- **Screenshots:** genuine application captures are included in this README
  and saved in [`docs/assessment/screenshots/`](docs/assessment/screenshots/).
- **Test report:** not delivered. The latest exact command results are recorded
  above and in [current status](docs/development/current-status.md); produce a
  final report only after the release checks pass.
- **Repository link:** [public GitHub repository](https://github.com/Saahillia/event-ticket-booking-system);
  GitHub metadata readback confirmed `PUBLIC` visibility and `main` as default
  branch on 2026-12-13.
- **Deployment:** no Vercel project or live URL exists yet; see the blockers
  above and [P7-01](docs/development/implementation-plan.md).
- **Local setup:** instructions are in [Run it on a new computer](#run-it-on-a-new-computer).

### Application screenshots

These are captures of the running application with clearly labeled demo
reservation data.

<details>
<summary>View application screenshots</summary>

![Event discovery home page](docs/assessment/screenshots/hero.png)

![Upcoming event exploration](docs/assessment/screenshots/explore_events.png)

![Past events gallery](docs/assessment/screenshots/Past_events.png)

![User registration](docs/assessment/screenshots/User_register.png)

![User sign in](docs/assessment/screenshots/User_login.png)

![Administrator sign in](docs/assessment/screenshots/Admin_Login.png)

![Administrator event management](docs/assessment/screenshots/Admin_manage_events.png)

![Administrator creates an event](docs/assessment/screenshots/Admin_create_events.png)

![Administrator edits an event](docs/assessment/screenshots/Admin_event_edits.png)

</details>

The assessment's complete requirements and delivery rules are mapped in
[assessment traceability](docs/requirements/assessment-traceability.md). The
fresh-repository/first-commit timing criterion still needs verification against
the actual assessment receipt date and genuine Git history.
