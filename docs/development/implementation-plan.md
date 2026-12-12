# End-to-end implementation plan

**Status:** Proposed delivery plan; no product behavior is implied to be
implemented by this document.
**Starting point:** Foundation stage, as recorded in
[current status](current-status.md) and the
[security readiness audit](../security/security-readiness-audit.md).

## 1. Product goal and boundaries

Deliver an event discovery and ticket reservation platform where attendees can
register, browse events, reserve tickets, review/cancel eligible bookings, and
administrators can manage events and inventory. The system must preserve
booking history and never oversell inventory, including under concurrent
requests.

The first release includes authentication, event discovery and management,
booking/cancellation, PostgreSQL persistence, a responsive React SPA, tests,
security controls, and repeatable setup. Payments, seat maps, waitlists,
messaging, multi-tenant organizers, and analytics remain out of scope. Public
production deployment is an optional assessment deliverable; if the product
is exposed publicly, the release gates in this plan become required.

The accepted architecture remains a pnpm monorepo with separate `frontend/`
and `backend/` applications, a NestJS modular monolith, a REST API, PostgreSQL,
and Prisma. The browser never connects directly to PostgreSQL.

### Scope fence and source-of-truth order

The assessment PDF is authoritative for the required product idea and
assessment deliverables. The
[PDF-derived traceability document](../requirements/assessment-traceability.md)
stores that scope so implementation does not depend on the ignored local PDF.
Security, accessibility, maintainability, and deployment-readiness work may
strengthen delivery quality, but must not silently add or alter product
features. Product additions such as payments, seat maps, waitlists, messaging,
or multi-tenant organizers remain excluded unless the user approves a scoped
change and its impact is documented.

Use this order when instructions disagree: (1) assessment requirements must be
preserved; (2) explicit user-approved product decisions resolve ambiguities;
(3) this plan and requirements docs record those decisions; (4) implementation
must match them. A quality recommendation is not a product decision. If a
requirement cannot be determined, mark its work item **Blocked** and ask rather
than infer likely behavior.

## 2. Delivery principles

- Deliver small vertical slices that can be reviewed, tested, and explained.
- Before starting a new phase or implementation card, enter Plan Mode (or use a
  written equivalent if the tool lacks it), save the actual execution plan and
  rationale in that card, and present the plan before editing implementation.
- A phase is not ready to start until dependencies, acceptance criteria,
  architecture/data/API decisions, UI states, security review, test boundaries,
  documentation, and risks have been planned. A card with a material unresolved
  decision is blocked until the decision is recorded.
  test phase branch and are executed serially; start a new branch for the next
  phase. Keep `main` free of feature work and preserve existing
  uncommitted/untracked work before any branch switch.
- For behavior, write a meaningful failing test first, implement the smallest
  complete change, then refactor with tests passing.
- Use unit tests for isolated rules, API tests for HTTP/auth/validation
  behavior, PostgreSQL integration tests for constraints and transactions, and
  browser end-to-end tests for complete user journeys.
- A plan, mock, or passing unit test does not prove a database or production
  property. Match each claim to evidence from the boundary that enforces it.
- Keep the requirements matrix, current status, API contract, diagrams, and
  setup instructions aligned with the actual code.
- Review every slice against the [security baseline](../security/security-baseline.md)
  and the repository's [AI/developer rules](../../AGENTS.md).
- Do not add speculative features or abstractions. Keep the code understandable
  to a learner and explain relevant trade-offs.
- Do not use “probably,” “likely,” or unstated assumptions as implementation
  requirements. Every material behavior must trace to the PDF, an explicit
  user decision, or a clearly labeled and accepted quality requirement.
- Do not report a button, link, API, test, migration, security control, or
  deployment as working/live without implementation evidence and the relevant
  verification result. Test fixtures must be isolated from production data.

## 3. Decisions to record before dependent work

These are decision prompts, not silent assumptions. Record a short decision or
ADR before implementing the affected endpoint or behavior.

| Decision                    | Current proposal                                                                                                                                                                                                                                                                           | When needed                                                                       |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| Event list/search access    | ADR-002 resolves event listing/search as public and event mutations as admin-only.                                                                                                                                                                                                         | Follow this contract in P3-02.                                                    |
| Browser authentication      | Short-lived JWT bearer token held only in application memory; no refresh token in the first release. A reload may require sign-in again. This avoids persistent browser token storage but has a usability trade-off.                                                                       | Before auth UI/session code.                                                      |
| JWT contract                | Define only required claims, issuer, audience, expiry, signing-key configuration, startup validation, rotation, and logout/revocation behavior. Never use a committed secret or frontend secret.                                                                                           | Before token issuance/verification.                                               |
| Admin provisioning          | Controlled one-time seed/CLI/operational flow; public registration always creates attendee role. Do not put a bootstrap password in source or sample files.                                                                                                                                | Before seed/admin access.                                                         |
| Event code                  | ADR-002 selects trim + uppercase normalization and global uniqueness.                                                                                                                                                                                                                      | Implemented for P3-01; use in P3-02.                                              |
| Event date/time             | ADR-002 and P3-01 select an explicit-offset UTC API timestamp; the admin form interprets `datetime-local` in the administrator's browser timezone.                                                                                                                                         | Implemented for P3-01; retain in P3-02.                                           |
| Event categories            | ADR-002 selects fixed `CONCERT`, `CONFERENCE`, `SPORTS`, `THEATRE`, and `OTHER` values.                                                                                                                                                                                                    | Implemented for P3-01; use in P3-02.                                              |
| Account fields/API payloads | PDF requires registration/login but does not define exact DTO field names, response shape, or validation limits. Specify email/user identifier and password fields, normalization, and response contract in the API LLD.                                                                   | Before auth API/UI.                                                               |
| Price/currency              | ADR-002 selects INR, `Decimal(10,2)` persistence, and decimal-string API values; never use floating point.                                                                                                                                                                                 | Implemented for P3-01; use for P3-02/P4.                                          |
| Search semantics            | P3-02 owner decision: AND-combine filters; case-insensitive partial name/venue; exact category; inclusive date/price bounds; upcoming non-archived events; sort by `startsAt` then `id`; page 1, default 20, max 50 and max page 10,000. Date inputs represent viewer-local calendar days. | Implemented and verified in P3-02.                                                |
| HTTP error contract         | PDF requires clear errors but does not prescribe status/body formats. Document validation, authentication, authorization, duplicate, not-found, inventory-conflict, and rate-limit responses.                                                                                              | Before API implementation.                                                        |
| Event removal               | ADR-002 selects soft archival, idempotent repeat archive, and booking-history preservation.                                                                                                                                                                                                | Implemented and PostgreSQL-tested in P3-01.                                       |
| Inventory model             | Keep available inventory as a nonnegative integer; adding seats increases it. Decide whether a separate total capacity is needed before schema.                                                                                                                                            | Before event/booking schema.                                                      |
| Rate limiting               | P2-02 selects auth limits; P3-01 selects 30 requests per 15 minutes per direct IP per mutation route; P3-02 selects 60 per 15 minutes per direct IP per public read route. Shared storage is required before multi-instance deployment.                                                    | P3-01 and P3-02 implemented/tested; P4 policy and shared storage before replicas. |
| Pagination/search bounds    | P3-02 selects page 1, default limit 20, maximum 50, bounded filter lengths/ranges, and chronological stable ordering.                                                                                                                                                                      | Implemented and verified in P3-02.                                                |
| UI locale                   | Owner selects Indian presentation (`en-IN`, 24-hour event time, INR with ₹) across the product while retaining each viewer's browser timezone.                                                                                                                                             | Implemented in P3-02; preserve for later UI slices.                               |
| Production target           | Assessment permits deployment as optional. Decide hosting and production scope before creating deployment infrastructure; if public, all release gates apply.                                                                                                                              | Before deployment exposure.                                                       |

The event read-access ambiguity is resolved in ADR-002:
`GET /api/events` and `GET /api/events/search` are public. Implement these
routes with the bounded contracts recorded above and in the domain LLD.

## 4. Milestones and acceptance gates

### Current phase status snapshot

Snapshot date: **2026-12-12**. Work-item statuses are based on inspectable
implementation and the test evidence cited in each card. “Partial” means
foundation or documentation exists but the phase's product acceptance criteria
are not satisfied.

| Phase                                           | Current status             | Evidence / remaining work                                                                                                                                                                                                                                                                                              |
| ----------------------------------------------- | -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0. Product, repository, and design readiness    | **Partial**                | Assessment/scope/HLD/security docs, Domain LLD/API specs, and workspace exist. P0-02 clean-checkout setup has not been verified from a fresh clone, and P0-04 licensing/visibility remains blocked.                                                                                                                    |
| 1. Persistence and test foundation              | **Verified**               | P1 migration and guarded test harness are committed on `main` and in the P4/P5 branch ancestry. The former `/tmp` P1 worktree path is absent.                                                                                                                                                                          |
| 2. Authentication, identity, and abuse controls | **Verified**               | P2-01 PostgreSQL-backed authentication and P2-02 auth-route abuse controls are verified on `feature/phase-2-auth-abuse-controls`. P3-01/P3-02 event limits are verified; P4 policy and production multi-instance storage remain.                                                                                       |
| 3. Events API and discovery                     | **Verified**               | P3-01 administrator mutation API and standalone form components, and P3-02 public listing/search with the owner-reviewed discovery page, are verified on `feature/phase-3-events`.                                                                                                                                     |
| 4. Booking transaction and attendee booking     | **Partial**                | P4-01 booking behavior and historical PostgreSQL concurrency evidence exist, but its TDD chronology is unverified. P4-02 history/cancellation is unimplemented and API details remain open.                                                                                                                            |
| 5. Frontend journeys and accessibility          | **Implemented—unverified** | P5-01 through P5-03 are committed on `feature/phase-5-frontend` (`a088374`), pushed to origin, and frontend lint/typecheck/build plus 84 tests pass. P4-02 backend code remains in the separate Phase 4 worktree; no combined history/cancellation API journey was verified, and TDD commit chronology is incomplete.  |
| 6. Hardening, CI, and release readiness         | **In progress**            | P6-01 is Partial: API headers/CORS, safe errors/logs/request IDs, request receive timeouts, and an OWASP evidence map are implemented; deployment/DB controls and P4-02 integration remain open. P6-02 remains Partial: high Prisma-transitive audit finding, unavailable local PostgreSQL, and no remote Actions run. |
| 7. Deployment and live operations               | **Not started**            | No deployment configuration, production environment, live URL, operational monitoring, or restore drill is documented. Deployment is optional in the assessment.                                                                                                                                                       |
| 8. Assessment submission                        | **Not started**            | No verified final screenshots, final test report, original prompt exports folder, or verified bundle is documented.                                                                                                                                                                                                    |

Allowed status values for individual work items: **Not started**, **In
progress**, **Blocked**, **Partial**, **Implemented—unverified**, **Verified**,
**Deferred**, or **Cancelled**. **Partial** means some foundation exists while
the card's acceptance criteria remain incomplete. Change a status only with
repository evidence. A feature is not “Verified” until the acceptance checks
named on its card have actually passed; record exact commands,
environment/boundary, and results in the verification notes. A deployed URL or
screenshot is evidence only for the behavior it visibly proves.

### Assessment-to-work-item traceability

This is the coverage check against the supplied PDF. The detailed acceptance
wording remains in [assessment traceability](../requirements/assessment-traceability.md).

| Assessment PDF requirement                                                                                                                                                                    | Board work item(s)                                     | Coverage note                                                                                               |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| Objective: design/build/test full-stack event ticket booking system; API, database, frontend, testing, AI-supported workflow                                                                  | P0-01 through P8-01                                    | Full delivery; AI transparency and integrity are in P8-01 and repository rules.                             |
| Allowed Node.js/TypeScript + Express/NestJS and persistent database; React SPA with HTML5, CSS3, Tailwind                                                                                     | P0-02, P0-03, P1-01, P5-01                             | Existing accepted stack is retained. In-memory database is never the application persistence.               |
| `POST /api/auth/register`, `POST /api/auth/login`, token authentication                                                                                                                       | P2-01                                                  | Exact assessment routes; password hashing and hardening are project security requirements.                  |
| `POST /api/events` admin create; `GET /api/events` upcoming; `GET /api/events/search` filters; `PUT /api/events/:id`; `DELETE /api/events/:id`; `POST /api/events/:id/add-seats` admin        | P3-01, P3-02                                           | Delete preserves history; ADR-002 resolves public list/search access, with protected admin mutations.       |
| `POST /api/events/:id/book` with `{ "tickets": number }`                                                                                                                                      | P4-01                                                  | Server-authenticated attendee; inventory decreases only on success.                                         |
| `GET /api/bookings/me`; `POST /api/bookings/:id/cancel` owner only                                                                                                                            | P4-02                                                  | Must not return another user's bookings; cancellation before start and once only.                           |
| Event ID, unique event code, name, venue, category, date/time, price, available seats                                                                                                         | P0-03, P1-01, P3-01                                    | Exact required information; normalization and schema representation are decisions to record, not guessed.   |
| Unique event code on create/update; positive whole ticket count; no oversell; no past-event booking; booking record and status; owner/pre-start/one-time cancellation with ticket restoration | P3-01, P4-01, P4-02                                    | PostgreSQL-backed tests prove persistence/transaction/concurrency behavior.                                 |
| Registration/login forms, upcoming-events dashboard, search/filter, book/count and sold-out/started disabled state, My Bookings/cancel, admin event and seat forms                            | P2-01, P3-01, P3-02, P4-01, P4-02, P5-01 through P5-03 | Every control must perform its named behavior; no decorative fake actions or fake success.                  |
| Visually appealing, responsive SPA                                                                                                                                                            | P5-01 through P6-03                                    | WCAG 2.2 AA is an additional proposed quality target, not a PDF feature requirement.                        |
| TDD with Red-Green-Refactor, meaningful/high-coverage testing, clean/readable/maintainable code, SOLID, docs/comments/naming                                                                  | Every implementation card; P6-02                       | Commit/test evidence is required; do not fabricate history or coverage.                                     |
| Frequent descriptive Git commits and AI co-author trailer on each AI-assisted commit                                                                                                          | P0-02, P8-01 and `AGENTS.md` Git rules                 | One feature per branch is the user's additional workflow rule. Commit/push still requires explicit request. |
| README project/setup/screenshots/My AI Usage; actual test report; original AI exports in root `prompts/`                                                                                      | P8-01                                                  | Do not create screenshots/reports/exports until genuine and verified.                                       |
| Fresh repository, first commit after receipt, no reused assessment project; no plagiarism                                                                                                     | P0-02, P8-01                                           | Verify against receipt and Git history; do not rewrite dates/history.                                       |
| Optional deployed live link                                                                                                                                                                   | P7-01                                                  | Optional in assessment; if selected, production security/reliability gates are mandatory.                   |
| Payments, assigned seats, waitlists, messaging, imports, multi-tenancy, analytics                                                                                                             | Excluded from all first-release cards                  | Remain out of scope unless separately approved.                                                             |

### Milestone 0 — Confirm plan and domain decisions

**Work:** use this plan, assessment traceability, product scope, and HLD to
confirm acceptance criteria and record decisions that block the first schema
or API slices. Write the event/user/booking LLD and update UML only where it
clarifies real boundaries or rules.

**Done when:** every first-release requirement maps to an API/UI flow and a
verification boundary; access, time, code, deletion, money, and inventory
semantics are explicit; diagrams are labeled conceptual/planned or match real
code; no assessment conflict is hidden.

### Milestone 1 — Persistence and test foundation

**Work:** configure Prisma for the selected PostgreSQL setup, define the
initial schema and constraints, create a migration, connect NestJS through a
managed lifecycle provider, and establish isolated PostgreSQL integration-test
configuration. Keep migration credentials separate from the runtime role where
the environment supports it. Add readiness distinct from process liveness.

**Acceptance:** application starts with valid configuration and fails clearly
with invalid required configuration; migration applies to a clean test
database; the integration test connects to PostgreSQL; readiness reports
dependency state without leaking details; liveness remains independent of the
database. Document setup/reset behavior and ensure destructive test commands
cannot target a developer/production database accidentally.

**Security/operations:** no credentials in code/logs; local Compose defaults
remain local-only; use bounded connection settings and graceful shutdown; test
data is isolated and deterministic.

### Milestone 2 — Authentication, identity, and abuse controls

**Work:** registration, login, user persistence, Argon2id password hashes,
JWT issue/verification, validation DTOs, role authorization, admin bootstrap,
and configured route-specific rate limiting. Implement the selected frontend
session approach only after its decision is recorded.

**Acceptance:** valid attendee can register/sign in; duplicate/invalid
registration is safely rejected; public registration cannot select admin;
passwords are never returned or logged; login errors do not reveal account
existence; invalid/expired/wrong-audience tokens fail safely; unauthorized and
wrong-role requests fail; admin bootstrap is controlled; configured abuse
limits return 429 and suitable retry information. Test both success and
negative cases.

### Milestone 3 — Events API and discovery UI

**Work:** P3-01 delivers admin create/update/archive and add inventory plus
standalone form components. P3-02 adds event list/search by name, venue,
category, date range, and price; bounded pagination; safe public event
responses; and attendee discovery. Routed admin management remains in P5.

**Acceptance:** unique event code remains unique on create/update; input is
bounded and validated; only admins mutate event data/inventory; listing/search
follow the recorded access decision; archived events are hidden from discovery
but remain available to historical bookings; UI communicates loading, empty,
validation, and API failure states accessibly.

### Milestone 4 — Booking transaction and attendee booking view

**Work:** attendee booking with a positive integer ticket count, inventory
reservation, booking-time price snapshot, personal booking list, and one-time
owner cancellation before event start. Keep transaction orchestration in the
application layer and enforce essential invariants in PostgreSQL.

**Acceptance:** invalid, past-event, and insufficient-inventory bookings do
not mutate inventory; a successful booking and inventory decrement commit
together; simultaneous requests cannot oversell; owner can cancel once before
start; another user cannot cancel; repeated/late cancellation does not restore
inventory again; booking total remains based on the recorded price snapshot.
Use PostgreSQL integration/concurrency tests, not mocks alone.

### Milestone 5 — Frontend user journeys and accessibility

**Work:** complete registration/login, event search, booking, My Bookings,
cancellation, and admin management flows using the REST API. Add route-level
pages and reusable UI only where useful; never treat hidden UI controls as
authorization.

**Acceptance:** attendee and admin journeys work through the browser against
the API; forms have labels and keyboard operation; errors are announced and
preserve user input where safe; sold-out/started events cannot be booked from
the UI; responsive layouts are reviewed; target WCAG 2.2 AA success criteria
are checked manually and with suitable automated tools. Automated scans alone
do not establish conformance.

### Milestone 6 — Hardening, CI, and pre-deployment readiness

**Work:** production-appropriate TLS/proxy/CORS/security headers/CSP, redacted
structured logs and request IDs, graceful shutdown, readiness, timeouts,
monitoring/alerts, dependency and secret scanning, CI checks, migration runbook,
least-privilege DB roles, backup/restore procedure, and incident/credential
rotation notes. Use OWASP ASVS 5.0 Level 2 as the scoped security verification
baseline and review applicable OWASP Top 10:2025 risks; record exclusions and
evidence rather than claiming certification. Add shared rate-limit storage
before multiple API replicas.

**Acceptance:** build/lint/typecheck/unit/API/DB/e2e checks run in CI; sensitive
values are absent from logs/artifacts; migration and recovery procedures are
documented and tested where a deployment exists; release blockers and remaining
risks are explicit. This phase prepares the release; it does not itself imply
that the app is deployed or live.

### Milestone 7 — Deployment and live operations (optional assessment deliverable)

**Work:** deploy only after pre-deployment gates pass. Configure frontend/API
origins, TLS, secret management, database networking and roles, migrations,
rate-limit storage, health checks, logs/alerts, backup and recovery.

**Acceptance:** deployment is reproducible from a reviewed commit; real public
flows pass smoke checks; no test fixtures or debug controls are exposed; health
and readiness are accurate; logs are safe; rollback and restore procedures are
tested and recorded. Do not call the system production-ready without evidence
for these controls.

### Milestone 8 — Assessment submission

**Work:** final README/setup, verified screenshots, truthful test report, “My
AI Usage” reflection, complete original AI session exports under `prompts/`,
and public repository or verified Git bundle.

**Acceptance:** all claims are verified; assessment provenance/first-commit
requirements are checked against actual receipt and Git history; every
AI-assisted commit has the required truthful co-author trailer; bundle passes
`git bundle verify` if used. Never fabricate or reconstruct evidence.

## 5. Jira-style work-item register

Each phase owns one feature branch; implement that phase's cards serially on
the same branch, then create a new branch for the next phase. The status shown
is the current evidence-based status; update it as work progresses. Every UI
action described below must be wired to real navigation or API behavior. No
decorative control may imply a successful action that does not happen. Fake
success responses and production hard-coded event data are not acceptable;
fixtures are allowed only in isolated tests or clearly identified local demo
seed data.

Before implementation starts on a card, add an **Execution plan and rationale**
record to that card. It must name the selected requirements and decisions,
planned files/layers and sequence, UI/API/data flow, security controls, tests,
documentation updates, realistic alternatives and why they were not selected,
trade-offs, risks, and migration/rollback impact when applicable. Link a
separate LLD/ADR for decisions that must outlive the task. Present this plan
before editing code. Update it if evidence changes the design; never backfill
the original plan after the implementation and represent it as pre-planning.

### P0-01 — Product decisions and acceptance register

- **Status:** [x] Verified / Completed
- **Outcome:** resolve assessment/product questions before dependent routes or
  schema behavior are fixed.
- **UI:** maintain a screen inventory and navigation map; do not design
  unapproved flows as final.
- **API/data:** record access policy, request/response contracts, domain rules,
  money/time/inventory and archive semantics in the LLD/API contract.
- **Security:** decide event read access, auth storage/JWT contract, admin
  bootstrap, rate-limit policy, and data retention boundaries at the relevant
  phase.
- **Verification/done:** [x] every assessment row has an owner phase, test boundary,
  and status; no assessment conflict or product decision is silently assumed.
- **Evidence:** `assessment-traceability.md`, `product-scope.md`, HLD, ADR-001, ADR-002 (`ADR-002-product-and-domain-decisions.md` accepted).

### P0-02 — Repository, local setup, and developer quality gates

- **Status:** Implemented—unverified
- **Outcome:** a contributor can safely install, configure, run, test, and
  understand both applications from a clean checkout.
- **UI:** no product UI; developer commands and environment setup are the
  interface.
- **API/data:** verify workspace scripts, environment validation, local
  PostgreSQL startup, migrations, and reset instructions as those features
  arrive.
- **Security:** keep environment files ignored, placeholders non-secret, local
  DB defaults local-only; scan changes before staging.
- **Verification/done:** Workspace scripts and Prisma build approvals are
  present. A clean-clone setup walkthrough has not been evidenced, so that
  acceptance criterion remains unverified.
- **Current gaps:** CI workflows and automated secret/dependency checks are
  absent. Origin and feature branches exist; the previous claim that project
  files were untracked and implementation branches absent was stale.

### P0-03 — Domain LLD, API contract, and screen design

- **Status:** [x] Verified / Completed
- **Outcome:** implement from explicit domain behavior rather than guessing at
  persistence or endpoint semantics.
- **UI:** define attendee/admin routes, page purpose, primary action, fields,
  validation, responsive behavior, loading/empty/error/success states, keyboard
  focus, and confirmation for destructive actions.
- **Design deliverable:** [x] provide a screen/navigation map, wireframes or
  equivalent reviewable layouts, and a small design-token sheet for colors,
  typography, spacing, focus/disabled/error states, and responsive breakpoints.
  These are proposed product design decisions, not requirements quoted from
  the PDF; mark them approved before implementing the screens.
- **API/data:** [x] define DTO allowlists, response shapes, HTTP status/error
  semantics, pagination, constraints, indexes, relations, and event/booking
  lifecycle before implementation.
- **Security:** [x] define caller and access rule for every endpoint; map protected
  assets and abuse/failure cases.
- **Verification/done:** [x] diagrams match the intended design and are labeled
  planned; API contract covers every required endpoint and negative case. Completed in `docs/architecture/domain-low-level-design.md`.

### P0-04 — Repository visibility and license decision

- **Status:** Blocked
- **Block reason:** Awaiting copyright-holder name and repository visibility
  choice.
- **Outcome:** make the project's reuse terms and assessment sharing method
  deliberate and truthful.
- **UI:** no product UI.
- **API/data:** no application behavior; decide whether the GitHub repository
  is private or public and choose public link versus Git bundle for submission.
- **Security/integrity:** identify the actual rights holder; do not promise that
  a public repository prevents viewing or forking. GitHub documents that
  public repositories can be viewed and forked under its platform terms. An
  all-rights-reserved notice does not make public source inaccessible.
- **Verification/done:** correct root license/notice (if selected), README
  terms, repository visibility, and assessment delivery option agree; no
  placeholder copyright owner remains.
- **Reference:** [GitHub licensing guidance](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository).

### P1-01 — PostgreSQL and Prisma persistence foundation

- **Status:** Verified on `feature/p1-01-persistence-foundation`; persistence
  files are also integrated as uncommitted changes on the P2 branch.
- **Branch boundary:** The owner initially deferred this card while Docker was
  unavailable, then asked to resume it before proceeding with P2. The isolated
  test service is now available and the migration/integration checks pass.
  P1's original source changes remain uncommitted and unchanged in its
  separate worktree. The reviewed migration/test files have since been copied
  into P2 without a branch merge or commit.
- **Execution plan for this publishing slice (2026-12-11):** Correct the
  Prisma 7 configuration so client generation uses `DATABASE_URL` from a
  Prisma config file; align the schema and LLD bounds for event codes; remove
  unsupported claims about XSS prevention and an undecided default currency;
  ensure database failures do not leak connection details in logs; and repair
  the status documentation so only completed checks are marked complete. Then
  generate the client and run backend/frontend checks that do not require a
  real database. Do not apply migrations or claim PostgreSQL behavior from
  mocked health tests.
- **Rationale:** The initial implementation could not generate its Prisma
  client because Prisma 7 rejects `datasource.url` in the schema. Publishing
  the current snapshot without fixing that would leave a non-buildable
  persistence slice. The code/doc mismatches also need correction before the
  PR can accurately describe its decisions and verification.
- **Affected layers:** backend Prisma config/schema and database health
  boundary; requirements/architecture/current-status/implementation-plan docs.
- **Security and failure boundaries:** keep connection strings out of logs;
  liveness must describe the process and readiness the database dependency;
  no migration or destructive database command is part of this slice.
- **Verification plan:** Prisma client generation, backend unit and E2E mock
  tests, frontend tests, lint, typecheck, and builds. Report any command that
  cannot run. PostgreSQL migrations/integration remain open acceptance work.
- **Verification results (2026-12-11):** `pnpm --filter
@event-booking/backend prisma:generate` passed; `pnpm test` passed (backend
  3 tests, frontend 1 test); `pnpm test:e2e` passed (3 mocked HTTP tests;
  required execution outside the sandbox because local socket binding was
  denied); `pnpm lint` passed with two existing `unbound-method` warnings in
  `backend/src/app.controller.spec.ts`; `pnpm typecheck` and `pnpm build`
  passed. These checks do not verify a real PostgreSQL connection or schema
  migration.
- **Outcome:** NestJS uses a real, testable database boundary and safe migration
  workflow.
- **UI:** no product screen; health/readiness behavior is operational API
  behavior.
- **API/data:** Prisma schema (`backend/prisma/schema.prisma`), managed DB
  provider/lifecycle (`backend/src/prisma/prisma.service.ts`,
  `prisma.module.ts`), and separate liveness/readiness routes exist. Client
  generation and live DB connectivity are not verified yet. Baseline models
  are `User`, `Event`, and `Booking`.
- **Security:** validate config at startup; isolate test DB; least privilege;
  do not expose connection data; migration/runtime roles separated where
  practical.
- **Verification/done:** Unit and E2E mock tests exist for liveness and
  readiness failure states. Still required: clean database migration and
  PostgreSQL-backed tests; verify DB outage readiness and liveness against an
  actual database boundary; ensure destructive test commands reject
  non-test targets. Mock tests alone do not complete this card.
- **Depends on:** P0-01 and P0-03.

### P2-01 — Registration, login, JWT, and role authorization

- **Status:** Verified on `feature/phase-2-auth-abuse-controls`
- **Execution plan and rationale (2026-12-11):**
  - **Scope:** Deliver registration and login API behavior, token validation,
    role authorization, controlled admin bootstrap, and reusable accessible
    registration/login form components with focused UI tests. P5-01 owns SPA
    routing, API-client/session wiring, and presenting these forms as routed
    pages; P5-02 owns complete attendee journeys. Do not add fake success or
    submit behavior before the API client exists. Do not implement P2-02 rate
    limiting, events, bookings, or other deferred features in this work item.
  - **Approved decisions:** Follow ADR-002 for Argon2id, signed bearer JWTs
    held in frontend memory, attendee-only public registration, and controlled
    admin seeding. A page reload requiring sign-in is the accepted trade-off.
  - **Data flow:** validated DTO → auth use case → user lookup/create through
    the existing Prisma service boundary → password hashing/verification →
    signed token and allowlisted user response. The SPA keeps the access token
    in memory and sends it as a bearer token; it does not persist the token in
    local or session storage.
  - **Persistence boundary:** At the start of this card, P1-01 was verified
    separately and its migration was absent here. The completion plan below
    records the approved uncommitted transfer and PostgreSQL verification.
    Public exposure remains gated by P2-02 and release-readiness controls.
  - **Security:** reject role injection; bound email to 254 characters and
    passwords to 128 characters; hash passwords with Argon2id using OWASP's
    minimum baseline (19,456 KiB memory, two iterations, parallelism one);
    require a JWT secret of at least 32 bytes without a source-code fallback;
    sign and verify HS256 tokens with a one-hour expiry and fixed
    `event-ticket-booking-api` issuer / `event-ticket-booking-client` audience;
    use the same safe login error for unknown email and wrong password; return
    allowlisted user DTOs; enforce identity and roles in backend guards. The
    admin seed must require explicit environment credentials and contain no
    sample/default password or email identity in logs.
  - **Verification:** inspect existing preserved tests first; add focused
    failing tests for JWT configuration/claims, unknown-email verification,
    concurrent duplicate handling, DTO size limits, seed credential
    requirements, and form accessibility/validation before corresponding
    implementation changes. Then run backend unit and mocked HTTP tests,
    frontend UI tests, lint, typecheck, and build. Record actual results. Mock
    tests do not satisfy PostgreSQL integration requirements and must be
    labelled accordingly.
  - **Documentation and rollback:** update setup/environment, API, status, and
    security docs. Do not run the admin seed. This card adds auth code and
    dependencies but no database migration; revert only on this feature branch
    if rollback is needed.
  - **Dependency scripts reviewed:** the locked Argon2 package uses
    `node-gyp-build` to load its packaged N-API binary, with the expected
    native-source build fallback. The existing frontend dependency esbuild
    selects its platform binary and verifies its SHA-256 against package
    metadata. Explicitly permit only these reviewed package build hooks in the
    workspace policy; do not approve arbitrary scripts interactively.
  - **Initial verification before PostgreSQL integration (2026-12-11):**
    `pnpm test` passed (27 backend and
    8 frontend tests); `pnpm test:e2e` passed (13 mocked HTTP tests);
    `pnpm lint`, `pnpm typecheck`, `pnpm build`, and `git diff --check` passed.
    Lint retains two existing `unbound-method` warnings in
    `backend/src/app.controller.spec.ts`. These checks did not verify real
    PostgreSQL auth persistence.
- **P2-01 completion plan and rationale (2026-12-11, owner authorized):**
  - **Scope:** Complete only P2-01 by bringing the verified P1-01 persistence
    foundation into this P2 worktree as uncommitted changes, preserving the
    original P1 worktree unchanged, then verify registration and login against
    PostgreSQL. Do not merge branches, commit, run the admin seed, or start
    P2-02 in this slice.
  - **Why this approach:** P2 auth already uses Prisma, but unit and mocked
    HTTP tests cannot prove the user table, unique-email constraint, password
    hash persistence, or token issuance against the real adapter. Copying only
    the reviewed P1 code/test/config changes avoids a merge commit and keeps
    both original uncommitted worktrees recoverable. P2-specific docs and
    package changes will be reconciled, not overwritten with P1 snapshots.
  - **Acceptance:** P1 migration/test guard is present on P2; the guarded
    integration command applies migrations only to the loopback test database;
    real HTTP registration persists an attendee with a hash (never plaintext),
    login returns a valid token, duplicate registration is safely rejected,
    and no password hash is returned. Existing P1 constraints/readiness tests,
    P2 unit/mock/UI tests, lint, typecheck, and build continue to pass.
  - **Affected layers/files:** backend migration and test harness
    (`backend/prisma/migrations/`, `backend/scripts/test-postgres.mjs`,
    `backend/test.env.example`, `backend/vitest.config.integration.ts`,
    `docker-compose.test.yml`); P2 auth PostgreSQL integration test; merged
    `backend/package.json`, `backend/src/main.ts`, and
    `backend/src/prisma/prisma.service.ts`; current P2 README/status/security
    documentation.
  - **Security/data boundaries:** never read or print `.env` or
    `.env.test`; rely on the guarded test script's exact loopback host, port,
    database, and username checks. The isolated test may clear rows only in
    `event_booking_test`; no production or developer database URL is allowed.
    Preserve safe database logging, auth DTO bounds, and the 32-byte JWT
    configuration requirement. Do not run seed credentials or expose secrets.
  - **Verification:** add the auth integration tests first and run their
    guarded, single-file test against the empty isolated test database to
    observe the expected missing-schema failure. Then let the guarded script
    apply the reviewed migration and rerun the auth tests plus the P1
    persistence suite. Finally rerun `pnpm test`, `pnpm test:e2e`, `pnpm lint`,
    `pnpm typecheck`, `pnpm build`, and `git diff --check`. Record actual
    results and any existing lint warnings. No claim of production readiness
    follows from test-database verification.
  - **Alternatives/trade-offs:** leaving P1 separate preserves branch
    isolation but prevents P2-01 verification; merging/committing would
    rewrite the requested uncommitted workflow and is unnecessary. The
    approved uncommitted copy keeps the user-owned P1 worktree intact, at the
    cost of carrying equivalent P1 changes in both worktrees until an
    explicitly requested commit/merge.
  - **Rollback:** if integration fails, preserve both worktrees and remove
    only the P1-derived files/edits introduced on the P2 worktree after
    reviewing their diffs; do not reset, clean, or discard either worktree.
- **Completion evidence (2026-12-11):** The P1 migration, guarded test runner,
  isolated test Compose config, and persistence tests are present in this P2
  worktree; the original P1 worktree was preserved. Added
  `backend/test/auth.persistence.integration-spec.ts` with four real HTTP /
  PostgreSQL cases: hashed attendee persistence and safe response, login from
  the persisted hash with a valid token, sequential duplicate rejection, and
  concurrent duplicate handling. `pnpm --filter @event-booking/backend
test:postgres` passed: one migration applied and all 11 PostgreSQL tests
  passed (7 persistence/readiness plus 4 auth). `pnpm test` passed (27
  backend, 8 frontend); `pnpm test:e2e` passed (13 mocked HTTP tests);
  `pnpm lint` passed with two pre-existing `unbound-method` warnings in
  `backend/src/app.controller.spec.ts`; `pnpm typecheck`, `pnpm build`, and
  `git diff --check` passed. The test target was the guarded
  `event_booking_test` database on loopback port 55432. The admin seed was not
  run. This verifies P2-01, not production readiness.
- **Phase 2 branch policy (owner decision, 2026-12-11):** Keep all Phase 2
  work items on the single branch `feature/phase-2-auth-abuse-controls`, but
  execute only one card at a time. P2-02 and later Phase 2 work must not be
  started until P2-01 is completed to its recorded status.
- **Outcome:** attendees authenticate; admins are provisioned safely; server
  determines identity and permissions.
- **UI:** register and login forms with fields specified by the approved auth
  contract. The PDF does not prescribe exact field names or require a password
  confirmation field. Include a show/hide password control, field-level
  validation, generic auth failure, loading/disabled submit, accessible status
  and focus handling. Never show an admin-role field on public registration.
- **API:** `POST /api/auth/register`, `POST /api/auth/login`; safe response DTO;
  auth guard validates JWT claims/signature; role guard for admin; use cases
  own account rules.
- **Data:** normalized unique email, password hash, role, timestamps; no
  plaintext password/token persistence. Admin bootstrap is controlled and
  documented.
- **Security:** Argon2id, generic login error, bounded DTO input, signing key
  from validated secret configuration, issuer/audience/expiry checks, chosen
  browser token storage, logout behavior, no refresh token without a reason.
- **Verification/done:** positive/negative API tests for duplicate email,
  invalid credentials, privilege escalation, expired/tampered/wrong-audience
  tokens, unauthenticated route, wrong role, safe response/log fields; UI tests
  for labels, validation, and errors.
- **Depends on:** P1-01 schema/client foundation and auth decisions in P0-01.
  The verified P1 migration/test harness is copied into the P2 worktree and
  the PostgreSQL-backed auth tests below pass against it. The original P1
  worktree remains separate and uncommitted; event/booking persistence and
  public-exposure release gates are still outside this card.

### P2-02 — Route-specific rate limiting and input-abuse boundaries

- **Status:** Verified on `feature/phase-2-auth-abuse-controls`
- **Execution plan and rationale (2026-12-11, owner-approved policy):**
  - **Scope:** Apply separate request limits to the existing public
    registration and login routes; make the JSON body bound explicit; return
    a generic `429` with `Retry-After`; and let the existing auth forms show a
    retry error without clearing entered credentials. Do not add event,
    search, booking, or admin endpoints in this card. Those routes do not yet
    exist and must adopt explicit policies in their own feature cards.
  - **Approved limits:** Registration: 5 requests per 15 minutes per client
    IP. Login: 10 requests per 15 minutes per client IP. Both limits/windows
    are runtime configurable through backend environment settings and have
    these defaults. Do not key by account identity; that could enable
    account-lockout denial of service and reveal account existence.
  - **Architecture/data flow:** Use `@nestjs/throttler` 6.8.0, which declares
    compatibility with this NestJS 12 stack and uses an in-memory store by
    default. Bind its guard only to `AuthController`, with distinct route
    decorators resolving their limit/window functions from validated runtime
    configuration. Use the unnamed default throttle so responses carry the
    standard `Retry-After` header, not a suffixed named-policy header. Express
    `req.ip` is the tracker; `trust proxy` remains disabled, so untrusted
    `X-Forwarded-For` values do not select a different limit bucket.
  - **Body/input boundary:** Explicitly cap JSON request bodies at 100 KiB.
    This is above the bounded auth DTO payloads while stopping oversized
    bodies before validation/hash work. No search/query/pagination endpoint
    exists; their bounds remain required in P3/P4.
  - **UI/API contract:** The backend emits `429 Too Many Requests`, generic
    feedback, and `Retry-After`. Login/register components already accept an
    error string; tests will prove a retry message is announced and typed
    values survive a re-render. P5-01 remains responsible for translating the
    real API response into that form prop because these forms are not routed
    or API-wired yet.
  - **Security and operations:** The built-in in-memory store is suitable
    only for a single local API process. It is not a shared production limit;
    multi-instance release remains blocked until a shared store and trusted
    proxy configuration are selected and tested. Add no account lockout,
    credential logging, or secret configuration. No database migration or
    seed operation is in scope.
  - **Verification:** Focused tests cover env defaults/overrides and invalid
    settings, route-specific counters, positive `Retry-After`, window reset,
    ignored spoofed forwarded-IP headers, service non-invocation on rejected
    requests, 100 KiB `413`, and form retry/error state with retained input.
    Final results are recorded below.
  - **Documentation:** Record the accepted defaults and rationale in ADR-002;
    update environment setup, README, project/current status, and the security
    readiness audit. State that event/search/booking routes must add their
    own limits in P3/P4, and that this local limiter does not make the service
    production-ready.
  - **Alternatives/trade-offs:** A bespoke map would duplicate expiry,
    IPv6/client-key, header, and memory-management logic; a global guard would
    throttle health checks and unrelated routes. Per-controller Nest
    throttling is narrower and reuses the supported framework integration.
    Redis/shared storage is deferred because no multi-instance deployment is
    in scope; this leaves an explicit release gate rather than a false
    production claim.
  - **Dependency review:** `@nestjs/throttler@6.8.0` peer dependencies allow
    NestJS 12; package metadata reports no install/build lifecycle scripts.
    Review the locked artifact after installation. `pnpm peers check` reports
    a pre-existing incompatibility warning: installed `@nestjs/jwt@11.0.2`
    declares `@nestjs/common` support only through 11, while this workspace
    uses NestJS 12. Auth tests pass, but upstream support must be verified or
    the dependency updated before production exposure; this warning is not
    caused by the throttler change.
  - **Rollback:** No data migration. Remove the auth guard/config/body-parser
    change and dependency only on this feature branch if focused tests reveal
    an unacceptable behavior; preserve the P1 persistence integration.
- **Outcome:** reduce brute force and resource-exhaustion risk without
  arbitrarily locking out legitimate users.
- **UI:** show a clear retry message on 429 without losing safe form input.
- **API:** per-route policies for registration, login, search, booking, and
  other expensive/public actions; this card implements registration/login.
  P3/P4 must add policies when their event/search/booking routes are created.
  Responses include 429 and `Retry-After`.
- **Data/operations:** local single-process limiter may be in-memory; select a
  shared store before multiple production instances. Define trusted-proxy/IP
  handling before using client IP for keys.
- **Security:** avoid account-existence leaks and trivial account-lockout
  denial-of-service; bound body size, pagination and query complexity.
- **Verification/done:** deterministic tests prove auth limits, window reset,
  response headers, and that forwarded headers cannot bypass the local IP
  tracker. This does not verify shared-store or multi-instance behavior.
- **Depends on:** P0-01; must be in place before public exposure.
- **Completion evidence (2026-12-11):** Added validated auth rate-limit
  configuration, controller-scoped Nest throttling, explicit 100 KiB JSON
  parser limit, disabled proxy trust, and retry-error form tests. The
  PostgreSQL persistence fixture uses a higher test-only auth limit so its
  duplicate/concurrency assertions remain independent; P2 rate behavior is
  tested separately. `pnpm test` passed (36 backend, 10 frontend tests);
  `pnpm test:e2e` passed (14 tests); `pnpm --filter @event-booking/backend
test:postgres` passed (11 PostgreSQL tests); `pnpm lint`, `pnpm typecheck`,
  `pnpm build`, and `git diff --check` passed. Lint reports two pre-existing
  `unbound-method` warnings in `backend/src/app.controller.spec.ts`.
  Multi-instance enforcement and future event/booking route limits remain
  unverified and explicitly out of scope. After the initial push, a secret
  scanner flagged the oversized-body test's password-shaped filler (not a
  real credential). The fixture now uses an unrelated padding field; the body
  limit still rejects it before DTO validation or auth service invocation.

### P3-01 — Administrator event management

- **Status:** Verified on `feature/phase-3-events`
- **Execution plan and rationale (2026-12-11):**
  - **Scope:** Implement the admin event write API (`POST /api/events`,
    `PUT /api/events/:id`, `DELETE /api/events/:id` as archive, and
    `POST /api/events/:id/add-seats`) plus accessible create/edit, add-seats,
    and archive-confirmation components. Do not implement public
    search/list filters (P3-02), an admin-only list endpoint, booking
    transactions (P4), or routed API/session journeys (P5) in this card.
  - **Acceptance:** An authenticated admin can create, edit, archive, and add
    inventory to events; an attendee or anonymous caller cannot mutate them.
    Runtime DTO validation enforces field allowlists and bounds. Event codes
    are normalized and unique across active/archived records; prices are
    INR fixed-decimal strings at the API boundary and persist as Decimal;
    browser-local event times are converted to UTC instants; archiving
    preserves historical booking references. Duplicate, invalid, missing,
    and forbidden requests return safe API errors. Components expose pending,
    validation, duplicate-code, failure, and archive-confirmation states;
    server authorization remains authoritative.
  - **Dependencies/evidence:** P0-01 decisions, P1-01 PostgreSQL schema and
    migration, and P2-01 authentication/role guards are verified. The current
    Prisma `Event` model already contains the event fields, archive state,
    unique code, decimal price, and database inventory constraints; reuse it
    unless an approved decision demonstrates a schema gap. No schema migration
    is assumed. The `@nestjs/jwt` peer-range warning remains a pre-production
    item, not an event API design choice.
  - **Affected layers/files:** Add an `EventsModule` and thin controller,
    validated request/response DTOs, an application service using the existing
    Prisma boundary, admin role guards, PostgreSQL and HTTP tests, and focused
    frontend event-form components/tests. Update ADR-002, the event API/LLD,
    status, README, and security audit. Keep full route/session integration
    in P5.
  - **API/data contract:** Owner decisions: one project currency, INR; admin
    date/time inputs use the administrator's browser-local timezone and are
    converted to an explicit UTC ISO instant; `ticketPrice` is a decimal
    string (for example `"99.50"`); no currency column is needed while v1
    uses one currency. The admin table/list endpoint is deferred to P3-02/P5
    and uses the public upcoming list; no new admin list endpoint is added
    here. Non-archived past events may be corrected, but inventory cannot be
    added after start; archived events are immutable and repeated archive
    requests are idempotent. Each event mutation route uses a configurable
    limit of 30 requests per 15 minutes per direct client IP. Use the existing
    code/category/archive rules and Decimal(10,2). `PUT` requires the full set of editable fields;
    inventory is changed only through add-seats. Never accept role, archive
    metadata, or audit identity from the client.
  - **UI states/interactions:** Create/edit fields, fixed category selection,
    browser-local date/time input, exact decimal price input, initial
    inventory on create, add-seats action, duplicate-code feedback,
    recoverable server errors, and a two-step archive confirmation. The
    current frontend has no router or API session; P3 delivers accessible,
    callback-driven components and tests, while P5 wires authenticated
    journeys. The list/table is deferred as selected; the public upcoming list
    will not expose past or archived events, so those records have no admin
    list path in this slice.
  - **Security/privacy:** Protect event mutation routes with
    `JwtAuthGuard` and `RolesGuard(Role.ADMIN)`; validate UUID path IDs and
    every DTO at runtime; parameterize persistence; prevent mass assignment;
    use clear 400/401/403/404/409 failures; do not log secrets or unnecessary
    personal data. Apply the selected 30-per-15-minute-per-route IP limit after
    authentication and admin-role checks, using direct peer IP because
    Express proxy trust remains disabled. This avoids anonymous callers
    consuming an administrator's route quota. The in-memory limiter is
    local/single-process only; shared storage and trusted proxy configuration
    remain production requirements.
    Test PostgreSQL uniqueness and archive/history behavior, not just mocks.
  - **Verification:** Add failing tests first. Cover valid and invalid DTOs,
    unauthenticated/attendee/admin access, duplicate codes on create/update,
    route throttling and `Retry-After`, inventory bounds, archive behavior
    with existing bookings, and expected HTTP responses. Use the guarded
    PostgreSQL suite for real uniqueness, check/FK constraints, and history
    preservation; test form accessibility, local-time conversion, validation,
    confirmation, and failure states. Run focused tests, the PostgreSQL
    suite, lint, typecheck, build, and diff review.
  - **Alternatives/trade-offs:** Keep the existing NestJS modular-monolith
    boundary instead of a separate service. Follow the local `UsersService`
    pattern with orchestration in an application service and `PrismaService`
    persistence; avoid an unused generic repository layer. Preserve the
    agreed archive behavior rather than hard deletion. Do not add a new
    timezone or money dependency until the corresponding contract and need
    are approved.
  - **Migration/rollback:** The current Event schema appears sufficient, so
    the planned path is migration-free. If implementation reveals a needed
    schema change, stop and update this plan/LLD before generating a guarded
    additive migration. Roll back only P3-01 changes on this phase branch;
    never reset the database or discard user data.
  - **Approved decisions:** INR currency; administrator browser-local time
    entry converted to UTC; decimal-string price contract; list/table deferred
    to P3-02/P5 without an admin-only endpoint; corrections allowed on
    non-archived past events but no seat additions after start; archived
    events immutable with idempotent archive; configurable 30 requests per
    15 minutes per direct client IP per mutation route. These decisions are
    recorded in ADR-002 and the domain LLD.
- **Verification evidence (2026-12-11):** The initial HTTP test observed the
  expected red state (event route returned 404 instead of 401); after
  implementation, backend unit tests passed (44), frontend tests passed
  (19), backend HTTP tests passed (32), and PostgreSQL integration tests
  passed (15). The guarded PostgreSQL runner applied the initial migration and
  verified exact decimal persistence, concurrent duplicate-code conflict
  mapping, inventory addition, archive idempotency, and booking-history
  preservation. Backend/frontend typechecks, both builds, and frontend lint
  passed. Backend lint passed with two pre-existing `unbound-method` warnings
  in `backend/src/app.controller.spec.ts`. `git diff --check` passed.
  The admin components are tested but are not routed or connected to an API
  session; that remains P5. No schema migration was needed.
- **Phase 3 branch policy (owner decision, 2026-12-11):** Keep P3-01 and
  P3-02 on the single local branch `feature/phase-3-events`, executing cards
  serially. Use one new branch per later phase as well; do not branch for each
  card within a phase.
- **Outcome:** admins create, update, archive, and add inventory to event
  listings.
- **UI:** callback-driven accessible create/edit, add-inventory, and archive
  confirmation components. Create includes initial inventory; edit does not
  modify inventory. The admin list/table is deferred to P3-02/P5 and uses the
  public upcoming list; no admin-only list endpoint is introduced here.
- **API:** `POST /api/events`, `PUT /api/events/:id`, `DELETE /api/events/:id`,
  `POST /api/events/:id/add-seats` with the assessment's `{ "seats": number }`
  request; admin checks on every mutation. Create/update DTOs use the agreed
  event fields and are specified in the API contract.
- **Data:** unique normalized event code; nonnegative inventory; INR
  fixed-precision money; browser-local entry converted to UTC instant;
  archive/delete policy preserving referenced bookings.
- **Security:** DTO allowlists/bounds, role guard, no client-supplied audit/user
  identity, safe conflict/not-found errors, parameterized persistence.
- **Verification/done:** API tests cover valid/invalid inputs, duplicates on
  create/update, wrong role, archive history; DB tests prove unique/check/FK
  constraints; admin UI tests cover form/error/confirm flows.
- **Depends on:** P1-01, P2-01, P0-01 decisions.

### P3-02 — Event discovery and search

- **Status:** Verified on `feature/phase-3-events` (2026-12-11)
- **Execution plan and rationale (2026-12-11; owner decisions recorded before implementation):**
  - **Scope:** Add public `GET /api/events` and `GET /api/events/search`,
    validated query contracts, bounded database-backed pagination, a
    responsive API-backed discovery/search page at `/`, and a focused
    browser feedback checkpoint. Use the existing React/Vite app root; do
    not add a router or UI/data dependency for this single public page.
  - **Exclusions:** Admin mutation form routing/session integration remains
    P5-01/P5-03. Booking and complete attendee journeys remain P4/P5. No
    admin-only list endpoint, payment, user-supplied SQL ordering, or
    speculative filtering is added here.
  - **Acceptance:** Anonymous visitors can browse upcoming, non-archived
    events; optional filters are AND-combined; name/venue are
    case-insensitive partial matches; category is exact; start/end timestamps
    and price bounds are inclusive. Results are ordered by `startsAt` ascending
    then `id` ascending, with page default 1 and maximum 10,000, limit default
    20, and maximum 50.
    Sold-out events remain visible with a clear state. The UI provides
    loading, populated, empty/no-match, validation, and recoverable error
    states; keyboard-accessible filters and event cards display date/time in
    `en-IN`, 24-hour format, in the viewer's local timezone, and ticket prices
    as INR without binary floating-point calculations.
  - **Dependencies:** P0-01 public-read decision and P1-01 event persistence
    are verified; P3-01 event schema/DTO patterns are verified on the current
    phase branch. Branch is `feature/phase-3-events`. No schema migration is
    planned: the existing `[startsAt, isArchived]` index matches the primary
    upcoming-event predicate/order; category already has an index.
  - **Affected layers/files:** Add public controller/query DTOs and shared
    read/query orchestration in the backend events module; add independently
    configurable public-read throttling; add frontend event API, search/list
    UI, date/price format helpers only where useful, and focused UI tests.
    Update the API LLD, ADR-002, requirements/scope, status, README, security
    audit, and a P3-02 learning note after verification.
  - **API/data contract:** `GET /api/events?page=1&limit=20` lists upcoming
    events. `GET /api/events/search` accepts optional `name`, `venue`,
    `category`, `startDate`, `endDate`, `minPrice`, `maxPrice`, `page`, and
    `limit`. Page numbers are bounded to 1–10,000; limit is 1–50. Filters
    combine with AND; strings are bounded; timestamps require
    an explicit offset; price values are bounded decimal strings; invalid
    reversed ranges return 400. Response uses `{ data, meta: { total, page,
limit, totalPages } }` with the existing safe event fields and exact
    decimal-string price. Date inputs in the UI define complete calendar days
    in the viewer's local timezone and are converted to offset-bearing UTC
    instants before the request.
  - **Rate-limit/security contract:** Public read routes are limited to 60
    requests per 15 minutes per direct peer IP per route. Express proxy trust
    remains disabled; forwarded headers are not treated as client identity.
    Use a separately configurable policy from the P3-01 mutation limit.
    Current in-memory counters are local-development/single-process only.
    Validate query DTOs at runtime; use typed Prisma filters, no raw SQL or
    user-controlled ordering; return allowlisted public DTOs with no user or
    credential fields. Public access does not expose bookings or admin data.
  - **Data flow:** Browser form state builds a bounded query through a small
    typed API boundary; Nest validates and rate-limits the public request;
    EventsService applies upcoming/archive predicates and AND filters using
    Prisma, executes bounded count/page queries, and returns a safe page DTO;
    React renders the response or an explicit loading/empty/error state.
  - **Verification:** Add failing HTTP tests first for public access, filters,
    ranges, pagination, sort stability, archived/past exclusion, response
    allowlist, and `429`/`Retry-After`. Add PostgreSQL integration coverage for
    actual filters/order/count and archived/past behavior; mocks alone do not
    prove database query behavior. Add UI/API-client tests for filter
    serialization, date boundaries, exact INR display, loading/empty/error,
    accessible keyboard use, and real response rendering. Run focused tests,
    PostgreSQL suite, typechecks, lint, builds, and `git diff --check`.
  - **Interactive testing:** Once the first API-backed listing page has
    loading/empty/error states, start the local app and pause for the owner to
    test it in a browser before implementing the remaining filter/polish
    work. Incorporate reported issues, rerun focused checks, then resume the
    card. Do not mark the card verified until implementation checks pass and
    user feedback has been addressed or explicitly declined.
  - **Browser-feedback checkpoint (2026-12-11):** The first full vertical slice
    is running at `http://localhost:5173/` through the existing Vite server and
    the local API on port 3000, using the guarded loopback PostgreSQL test
    database. The live page rendered a sample event. The API-backed UI now
    includes filters, inclusive viewer-local date conversion, exact INR
    formatting, loading/results/empty/error states, retry, sold-out status,
    and bounded pagination. Pause here for owner feedback; P3-02 remains
    **In progress** until feedback is addressed and the final review is done.
  - **Owner feedback and revised visual plan (2026-12-11):** The owner
    confirmed the page is an initial working iteration and approved polishing
    the existing P3-02 discovery scope in a warm-editorial direction. Keep the
    API contract, filters, pagination, and future P4/P5 boundaries unchanged.
    Add a more intentional hero and page hierarchy, a subtle locally-authored
    CSS gradient/abstract backdrop instead of a remote image, a restrained
    translucent filter surface with readable contrast, clearer event cards,
    and subtle CSS transitions/entrance effects that respect
    `prefers-reduced-motion`. Keep event cards mostly solid for legibility.
    Add only a working in-page “Browse events” jump; do not add dead links,
    booking/auth/admin behavior, external image assets, or new dependencies.
    Affected files are the discovery page, shared frontend CSS, focused UI
    tests, and the P3-02 learning note. No API, schema, or migration changes
    are planned.
  - **Refinement acceptance and verification:** Existing search, clear,
    pagination, loading/empty/error/retry, local-date, INR, sold-out, and
    response-validation behavior must remain. Keep semantic controls,
    keyboard focus, contrast, responsive layout, and reduced-motion behavior.
    Re-run frontend tests, lint, typecheck, and build, then re-open the local
    browser preview for a second owner feedback checkpoint. Use local CSS
    rather than third-party imagery to avoid external requests, licensing
    uncertainty, and image-loading/performance regressions. Visual-only
    rollback is limited to the discovery page/CSS; no data or API migration is
    involved.
  - **Visual iteration result (2026-12-11):** Implemented the warm-editorial
    hero, local CSS illustration/ambient gradients, readable glass-style
    filter surface, revised event cards, in-page browse anchor, responsive
    layout, and reduced-motion-aware transitions. No external images or
    dependencies were added. `pnpm --dir frontend test` passed (32 tests);
    frontend lint, typecheck, and production build passed. The revised page was
    reopened in the integrated browser and rendered the sample event. A
    follow-up owner visual/interaction review was requested at this point; the
    subsequent feedback and resulting filter-panel refinement are recorded
    below. P3-02 remained **In progress** at that point.
  - **Second owner feedback and filter presentation plan (2026-12-11):** The
    owner asked to make useful event filters easier to find and selected
    organizing the existing filters behind a **Filters** control. Keep the
    current name, venue, category, viewer-local date, and min/max price
    criteria and their API query semantics unchanged; do not add new criteria,
    sorting, API fields, or dependencies. Start with the panel collapsed so
    the discovery page stays compact, expose an accessible toggle with
    `aria-expanded`/`aria-controls`, and preserve draft values when it is
    collapsed and reopened. Search and Clear retain their current explicit
    behavior, including the same backend validation and bounded API request.
    Add focused UI tests first for disclosure, draft retention, and submitting
    the existing filters; then verify frontend tests, lint, typecheck, build,
    diff checks, and the live browser interaction. This is frontend-only:
    event data remains public, query validation/rate limits stay server-side,
    and no persistence, migration, API, or security-boundary change is needed.
    If needed, rollback is limited to the discovery-page control and its tests;
    no data or API migration is involved.
  - **Arrow indicator refinement plan (2026-12-11):** Follow-up owner feedback
    requested a directional arrow cue on the Filters control. Replace the
    plus/minus mark with a downward-pointing arrow when collapsed and rotate it
    upward when expanded; use a short transform transition and disable it for
    `prefers-reduced-motion`. Keep the arrow decorative (`aria-hidden`) because
    `aria-expanded` already exposes the state. No search behavior, dependency,
    API, or data changes are in scope. Verify both disclosure states in the
    live browser and retain the existing automated toggle coverage.
  - **Checkpoint verification:** `pnpm --dir backend test` passed (51 tests);
    `pnpm --dir backend test:e2e` passed (40 tests);
    `pnpm --dir backend test:postgres` passed (17 tests across 3 files, with
    the guarded test migration applied); `pnpm --dir frontend test` passed
    (31 tests). Backend/frontend typechecks and builds passed. Frontend lint
    passed. Backend lint passed with two existing `unbound-method` warnings in
    `backend/src/app.controller.spec.ts`. The live browser preview was verified
    through the integrated browser; owner visual/interaction feedback is not
    yet received. The walkthrough and rationale are in
    `docs/learning/03-public-event-discovery.md`.
  - **Filter disclosure outcome (2026-12-11):** Added focused tests first; the
    initial run failed because the Filters control did not exist, and the tests
    passed after adding the accessible disclosure while preserving the current
    search query behavior. `pnpm --dir frontend test` passed (33 tests),
    frontend lint, typecheck, and build passed. In the integrated browser, the
    Filters control opened the existing criteria and an event-name search
    returned the matching sample event from the local API. The final arrow
    points down when collapsed and up when expanded; both states were checked
    visually. The transition uses Tailwind's reduced-motion variant, but
    reduced-motion browser emulation was not run. No backend checks were rerun
    because backend code/contracts did not change. The owner reviewed the
    final filter/arrow behavior and approved it. P3-02 is **Verified**.
  - **P3-02 changed files:** Backend: `backend/.env.example`,
    `backend/src/events/public-events.controller.ts`,
    `backend/src/events/dto/event-pagination-query.dto.ts`,
    `backend/src/events/dto/search-events-query.dto.ts`,
    `backend/src/events/events-rate-limit.config.ts`,
    `backend/src/events/events-rate-limit.config.spec.ts`,
    `backend/src/events/events.module.ts`, `backend/src/events/events.service.ts`,
    `backend/test/events.discovery.e2e-spec.ts`,
    `backend/test/events.discovery.rate-limit.e2e-spec.ts`, and
    `backend/test/events.persistence.integration-spec.ts`. Frontend:
    `frontend/src/App.tsx`, `frontend/src/App.test.tsx`,
    `frontend/src/events/EventDiscoveryPage.tsx`,
    `frontend/src/events/events.api.ts`, `frontend/src/events/events.api.test.ts`,
    `frontend/src/events/date-range.ts`, `frontend/src/events/date-range.test.ts`,
    `frontend/src/events/event-formatting.ts`,
    `frontend/src/events/event-formatting.test.ts`, `frontend/src/index.css`,
    and `frontend/vite.config.ts`. Documentation: `README.md`,
    `docs/architecture/domain-low-level-design.md`,
    `docs/decisions/ADR-002-product-and-domain-decisions.md`,
    `docs/development/current-status.md`,
    `docs/development/environment-configuration.md`,
    `docs/development/implementation-plan.md`,
    `docs/development/project-audit.md`, `docs/learning/03-public-event-discovery.md`,
    `docs/requirements/product-scope.md`, and
    `docs/security/security-readiness-audit.md`.
  - **Final automated verification (2026-12-11):** `pnpm test` passed (51
    backend, 33 frontend); `pnpm test:e2e` passed (40 HTTP tests);
    `pnpm --filter @event-booking/backend test:postgres` passed (17
    PostgreSQL tests); `pnpm lint`, `pnpm typecheck`, and `pnpm build` passed.
    Backend lint retains two pre-existing `unbound-method` warnings in
    `backend/src/app.controller.spec.ts`. `git diff --check` passed. The local
    preview returned HTTP 200 at the frontend and API health endpoints, and
    `GET /api/events` returned the expected paginated sample event response.
    The owner-approved filter/arrow interaction evidence is recorded above;
    this HTTP probe does not claim a new visual browser review.
  - **Alternatives/trade-offs:** Keep read endpoints public as accepted in
    ADR-002. Use two REST endpoints with shared service/query logic rather
    than a new generic search framework. Reuse the existing database index
    rather than adding an unmeasured migration. Do not add a routing or query
    library for one page; P5 can introduce shared route/session architecture
    when multiple journeys exist. Browser-local date filtering aligns with
    the displayed event time but means different viewers may search different
    instants for the same calendar date.
  - **Risks/rollback:** Query DTO bounds and maximum page size constrain
    database work; public read throttling is not distributed and is not
    production protection. No schema migration is planned. Roll back only
    P3-02 code/docs on this phase branch; preserve P3-01 and all user changes.
  - **After P3:** A complete booking journey cannot be wired yet because P4
    booking APIs do not exist. Follow the dependency board: implement P4
    booking/cancellation first, then P5 API/session and attendee/admin
    journeys on their respective phase branches. The owner wants browser
    feedback during frontend delivery and a complete-process browser test
    after those prerequisites are implemented.
- **Outcome:** visitors/attendees find upcoming events and understand whether
  tickets can be booked.
- **UI:** responsive home/list page with search; filters for name, venue,
  category, date range, and price range; event cards show name, date/time,
  venue, category, price, and available/sold-out state; no
  dead links. Loading, empty, invalid filter, and server error states are
  designed explicitly.
- **API:** `GET /api/events` and `GET /api/events/search`; bounded filters and
  pagination; sort order documented; access policy follows recorded decision.
- **Data:** indexes justified by actual query shape; archive and past events
  excluded according to acceptance criteria; safe public event DTO only.
- **Security:** runtime query DTO validation; max page size/ranges; no SQL
  interpolation; avoid leaking user/credential fields.
- **Verification/done:** API tests for each filter/boundary/pagination and
  public access rule; DB query behavior checked; UI tests verify real API states
  and keyboard use.
- **Depends on:** P1-01, P0-01 access decision.

### P4-01 — Atomic ticket booking and price snapshot

- **Status:** Implemented—unverified (behavior tests pass; assessment-required
  TDD chronology is not inspectable)
- **Outcome:** authenticated attendee reserves available tickets exactly once
  without overselling. The reusable booking form is tested but remains
  unmounted until P5 provides the in-memory session and route wiring.
- **UI:** ticket-count form shows current price/total, disables booking for
  sold-out/already-started events with a clear explanation, and shows a
  confirmed result or recoverable conflict; UI availability is convenience
  only. P5 mounts it from the authenticated attendee journey.
- **API:** `POST /api/events/:id/book` with `{ tickets }`; attendee identity
  comes from verified auth, never body; returns a safe booking receipt.
- **Data:** booking stores user/event/count, booking instant, status, unit-price
  snapshot and total (`unit price at booking × ticket count`); status is
  `confirmed` or `cancelled`; transaction atomically conditionally decrements
  inventory and inserts booking; decimal arithmetic only.
- **Security:** positive bounded integer; verify event start/inventory inside
  transaction; ownership from token; clear errors with no partial state.
- **Verification/done:** PostgreSQL-backed boundary and concurrent request
  test prove no oversell, failed operations preserve inventory, and total uses
  booking-time price. Frontend component/API tests cover form behavior. Unit
  mocks alone cannot satisfy the database acceptance criteria.
- **Depends on:** P1-01, P2-01, P0-03 LLD.

#### Execution plan (recorded before implementation)

- **Selected work item:** P4-01 only. P4-02 follows serially after P4-01 has
  passed its PostgreSQL-backed acceptance checks, on the same
  `feature/phase-4-bookings` branch.
- **Branch/dependencies:** the clean P4 branch is based on verified P3 commit
  `e735cf5`. P1-01 persistence, P2-01 authentication, and P0-03 domain LLD
  are implemented; the existing `Booking` model and database constraints
  avoid a schema migration for this slice.
- **Scope/exclusions:** implement attendee booking at
  `POST /api/events/:id/book`, exact booking-price snapshot, atomic inventory
  decrement, request throttling, and reusable booking form/API pieces.
  Payments, assigned seats, waitlists, idempotency keys, session/token
  persistence, and routing/auth lifecycle remain out of scope. The booking UI
  will receive an explicit bearer token from its caller; P5 mounts it after
  the in-memory session flow exists. Do not invent browser token storage or a
  fake login flow.
- **Acceptance criteria:**
  1. Reject unauthenticated callers and non-attendee roles; take user identity
     only from the verified JWT subject. The body allowlist contains only a
     positive integer `tickets`, bounded by PostgreSQL's integer range.
  2. In one Prisma transaction, conditionally decrement only an active,
     future event with sufficient inventory, capture its current price from
     that same database update, and create the booking. Compute the total with
     `Prisma.Decimal`; reject totals that cannot fit `DECIMAL(10,2)`.
  3. Return only a safe receipt. Missing/archived events are indistinguishable
     (`404`); invalid count, started event, or unrepresentable total are
     `400`; insufficient stock is `409`. Every failure leaves inventory and
     bookings unchanged.
  4. Apply an independent configurable write limit of 10 requests per 15
     minutes per direct peer IP, with `429`/`Retry-After`. This is a local
     single-process baseline, not a production multi-instance guarantee.
  5. Add an accessible ticket-count form with exact price preview and
     submitting, success, validation, and recoverable error states. The typed
     API function accepts a bearer token explicitly and never reads browser
     storage. Keep the component unmounted until P5 provides session wiring.
- **Affected layers/files:** add a bookings Nest module/service/controller and
  bounded DTO; reuse `PrismaService`, `JwtAuthGuard`, `RolesGuard`, and the
  existing `Booking` schema. Add booking rate-limit configuration and tests.
  Add a typed frontend booking API and callback/session-aware form component
  with focused tests. Update the domain/API LLD, ADR-002, security readiness
  audit, current status, and a P4 learning note.
- **Data flow:** validated path/body and bearer token pass through guards;
  verified `sub` and ticket count go to the booking service; a conditional
  Prisma update returns the event price while reserving inventory; the booking
  row is inserted in the same transaction; an allowlisted receipt returns to
  the caller. The frontend preview is convenience only; PostgreSQL-backed
  checks remain authoritative.
- **Security/privacy:** no client-supplied owner or price, no raw SQL, and no
  response containing persistence internals or another user's data. Keep
  invalid and wrong-role requests from changing state. Keep proxy trust
  disabled; document that the in-memory IP limiter must be replaced with
  shared storage and a trusted proxy boundary before multi-instance exposure.
- **Test-first verification:** add failing HTTP/service cases for auth, role,
  DTO bounds, event state, insufficient stock, exact decimal totals, and safe
  receipts. Add PostgreSQL integration cases for booking-time price snapshot,
  rollback, and concurrent requests whose combined successful quantity never
  exceeds inventory. Test the form/API success, validation, loading, and
  conflict states. Run focused unit/HTTP tests, the guarded PostgreSQL suite,
  frontend tests, lint, type-check, builds, and `git diff --check`.
- **Additional P4-01 UI acceptance gap (2026-12-11):** Events beyond the
  browser's maximum reliable `setTimeout` delay must remain bookable until
  their actual start time. `BookTicketsForm` now schedules bounded timer
  rechecks, and the component tests cover a far-future event and a timer
  interval beyond the browser limit. `pnpm --dir frontend test` passed
  (45 tests across 12 files). The focused
  timer test was added after the timer implementation was present, so this is
  regression verification only; a genuine Red result for this specific fix
  was not recorded. Backend start/inventory checks remain authoritative.
- **TDD evidence checkpoint (2026-12-11):** The session summary records that
  the initial booking HTTP test and, after the test database was healthy,
  PostgreSQL booking cases received `404` before the booking route existed.
  However, the exact original command, test name, and failure output were not
  retained in the implementation card or retrievable session history. The
  initial database connection failure is setup failure and is not Red. The
  evidence is therefore not sufficient to claim an inspectable
  Red-Green-Refactor sequence or matching commit chronology for existing
  P4-01 work. Preserve the implementation and report this gap; do not
  manufacture a failure or rewrite history. Apply the full test-first process
  and record exact commands, test names, expected behavioral failure, Green,
  and refactor evidence before any further behavior edits.
- **Alternatives/trade-offs:** a read-then-write inventory check can oversell,
  so use a conditional database update inside a transaction. Prefer Prisma's
  typed `updateManyAndReturn` over custom SQL because it atomically returns the
  price needed for the snapshot; use parameterized SQL only if the installed
  client cannot express the accepted operation. Explicit token injection
  keeps the UI testable without pulling P5 session state into P4. IP throttling
  is simple and consistent with existing routes, but NAT users may share a
  quota and in-memory counters do not protect multiple API instances.
- **Migration/rollback:** no migration is planned because the `Booking` model,
  foreign keys, and checks already exist. Revert the additive route/module and
  UI files if needed; there is no data rewrite or destructive database action.
- **Decision record:** booking write throttling and its rationale are recorded
  in [ADR-002, Decision 15](../decisions/ADR-002-product-and-domain-decisions.md#decision-15-booking-write-rate-limit).

#### Implementation and verification evidence

- **Backend:** added an attendee-only `POST /api/events/:id/book` route,
  validated DTO, independent booking rate limit, and Prisma transaction using
  `updateManyAndReturn`. The transaction conditionally decrements inventory,
  snapshots the returned event price, and inserts the booking with
  `Prisma.Decimal` arithmetic. Missing/archived events return the same `404`;
  started events and totals outside `DECIMAL(10,2)` return `400`; insufficient
  stock returns `409`.
- **Frontend:** added a typed booking API function with explicit bearer-token
  input, runtime receipt validation, exact BigInt-based INR total preview, and
  an accessible reusable ticket-count form. It is not mounted in `App.tsx`;
  P5 owns session and route integration. No frontend token storage was added.
- **Persistence:** no schema migration was required; the existing `Booking`
  model and PostgreSQL constraints are reused.
- **Security closeout:** JWT and attendee role enforcement are HTTP-tested;
  DTO bounds, unknown-field rejection, UUID validation, and safe receipt shape
  are tested. The Prisma update and insert are atomic, and PostgreSQL tests
  prove no oversell, preserved inventory after rejected/overflow operations,
  and booking-time price snapshots. The write limit defaults to 10 per 15
  minutes per direct peer IP and its `429`/`Retry-After` behavior is tested.
  The in-memory limiter remains single-process only; shared storage and
  trusted-proxy deployment configuration remain open. No production exposure
  or full browser booking journey was tested.
- **Verification:** `pnpm --dir backend test` passed (57); `pnpm --dir backend
test:e2e` passed (49); `pnpm --dir backend test:postgres` passed (20);
  `pnpm --dir frontend test` passed (46). Backend lint, typecheck, and build
  passed; backend lint retains two pre-existing `unbound-method` warnings in
  `backend/src/app.controller.spec.ts`. Frontend lint, typecheck, and build
  passed. `git diff --check` passed.

### P4-02 — My Bookings and one-time cancellation

- **Status:** Blocked
- **Outcome:** attendee sees only their own history and can cancel eligible
  reservations once before event start.
- **UI:** My Bookings page shows event, ticket count, price total, booking time,
  and status; cancel appears/enables only when eligible; confirmation and
  loading/error/empty states; refreshed inventory/booking state after success.
- **API:** `GET /api/bookings/me`; `POST /api/bookings/:id/cancel`; identity
  and ownership enforced in backend.
- **Data:** atomic confirmed-to-cancelled transition with event inventory
  restoration once; preserve event and price history.
- **Security:** IDOR/wrong-owner and repeated-cancel protection; event-start
  check inside transaction; safe errors without revealing another user's data.
- **Verification/done:** PostgreSQL tests for owner, non-owner, repeated,
  concurrent cancellation and started event; browser tests for all visible
  states.
- **Depends on:** P4-01, P2-01.

#### Blocking API decisions before planning or implementation

1. The LLD currently specifies an unpaginated array for
   `GET /api/bookings/me`, while the security baseline requires bounded list
   work. Choose a bounded page/limit contract matching event discovery
   (`page=1`, `limit=20`, maximum `50`, `{ data, meta }`) or provide another
   bounded response contract.
2. The cancellation LLD returns `403` for a booking owned by another user,
   which confirms that the booking exists. P4-02 also requires safe errors
   without exposing another user's data. Choose between a generic `403`
   response (preserving the LLD status) and `404` (hiding existence).

No P4-02 execution plan or implementation is started until these API/security
choices are resolved. P4-01 is complete and remains on the same phase branch.

### P5-01 — Frontend routing, API client, and session integration

- **Status:** Implemented—unverified on `feature/phase-5-frontend`
- **Outcome:** real pages communicate with the REST API through one typed,
  testable boundary.
- **UI:** route-level pages, shared header/navigation, page titles, responsive
  content container, consistent form/alert/loading components; each nav link
  resolves to a real route or is omitted.
- **API:** typed API client, base URL config, safe error mapping, auth/session
  integration with chosen token storage; never connect browser to PostgreSQL.
- **Security:** no secrets in Vite/public environment; no unsafe HTML rendering;
  session cleared on logout/expiry; do not trust client-side role visibility.
- **Verification/done:** component/API-client tests cover success, 401/403,
  validation, network failure and 429; route smoke test verifies links resolve.
- **Depends on:** P2-01 and API contract decisions.

#### Execution plan and rationale (2026-12-12; before implementation)

- **Selected scope:** P5-01 only. P5-02 attendee journeys and P5-03 admin
  journeys remain separate serial cards on this P5 branch. P5-02 is dependent
  on P4-02's unfinished booking-history/cancellation contracts and behavior;
  this card will not mock or invent those endpoints.
- **Evidence and decisions:** Existing `App.tsx` mounts only the working event
  discovery page. Registration/login components are callback-driven and are
  not connected to the API. `AuthController` returns `{ user: { id, email,
role }, accessToken }` for registration/login. ADR-002 already selects an
  in-memory bearer token, no refresh token, and reauthentication after reload.
  This slice will implement that accepted decision, not change it.
- **Acceptance criteria:** (1) `/` and `/events` render live public event
  discovery; `/login` and `/register` render the existing accessible forms.
  (2) Form submissions call real auth APIs through a typed client with
  runtime-validated response shapes; no fake success or hardcoded user.
  (3) Valid auth stores token/user only in React memory and exposes the token
  to API calls; reload loses the session; logout clears it. (4) Errors,
  pending state, invalid response, 401/409, network errors, and 429 remain
  visible and recoverable; passwords/tokens are never put in URLs, persistent
  browser storage, logs, or telemetry. (5) Navigation links resolve; unknown
  routes show a real not-found page with a working return link. (6) Direct
  protected-data/API access remains governed by backend guards; client role
  state is presentation only.
- **Scope/exclusions:** No booking history/cancel UI or API, booking submit
  flow, admin management journey, refresh tokens, persistent browser storage,
  cookie auth, route-level authorization as a security boundary, or API schema
  changes. Those belong to P4-02/P5-02/P5-03 or later approved decisions.
- **UI states/interactions:** Public discovery remains the existing home page.
  Sign-in and registration reuse current forms and link to each other. During
  submit, controls are disabled and progress labels are shown; safe API/network
  errors render in the existing alert region; successful auth navigates to the
  discovery route. Header exposes Sign in/Register when anonymous and the
  in-memory user's email plus Sign out when authenticated. Keyboard navigation,
  labels, focus visibility, and narrow layouts remain required.
- **API/data contract:** `POST /api/auth/register` and `/api/auth/login` accept
  the existing allowlisted `{email,password}` request. Validate the returned
  allowlisted user ID/email/role and non-empty access token at runtime. Map
  server message arrays/strings to safe client errors, with status preserved
  for UI decisions. The event API remains public and does not receive a token;
  the authenticated booking client will receive the in-memory bearer token in
  its later P5-02 caller.
- **Architecture/data flow:** Route tree -> page/form -> typed auth API client
  -> same-origin `/api` endpoint -> Nest auth DTO/service; validated response
  -> in-memory SessionProvider/context -> auth-aware shared navigation.
  Never connect the browser to PostgreSQL. Use React Router for history,
  direct-link, and not-found behavior instead of hand-rolling `pushState` and
  back/forward handling; add only the required runtime dependency.
- **Security/privacy review:** Assets are account credentials and the bearer
  access token; callers are anonymous registrants/sign-ins; trust boundary is
  browser to API. Threats include credential exposure, token persistence,
  XSS misuse, role spoofing, response-shape confusion, and auth endpoint abuse.
  Preserve HTTPS deployment expectation, backend DTO/rate-limit/role controls,
  React escaping, allowlisted runtime parsing, no storage or credential logs,
  no client-side authorization claims, and explicit logout/expiry handling.
  Cookies/CSRF are not applicable to the accepted bearer-only design. In-memory
  storage reduces persistence exposure but cannot prevent active same-origin
  XSS; CSP/security headers remain P6 work.
- **Test-first sequence:** Add focused failing tests before implementation for
  route resolution, API request/response validation, session-only memory
  lifecycle (including reload), sign-in/register success, safe errors and
  navigation, logout, and access-aware navigation. Run each focused test and
  capture genuine behavioral Red output, then implement the minimum slice,
  capture Green, refactor and rerun focused tests. Run full frontend tests,
  lint, typecheck, build, accessibility-relevant assertions, and `git diff
--check`. Record exact commands/test names/results below after execution.
- **Affected files/layers:** `frontend/src/App.tsx`, route/page and shared
  navigation components, auth API/client, session provider/context, existing
  auth form props only as needed, associated frontend tests,
  `frontend/package.json` and lockfile for React Router, README run/feature
  description, HLD/LLD route and data-flow diagrams, the P5 learning note,
  security readiness audit, and this card/current status. No backend, schema,
  migration, or secret changes expected.
- **Alternatives/trade-offs:** Native History API avoids a dependency but would
  duplicate routing, focus, nested-route, and back/forward behavior. React
  Router adds a maintained dependency and clearer route boundaries; review its
  package scripts/version and pin via the workspace lockfile. In-memory token
  means reload requires login, as accepted by ADR-002; persistent convenience
  is intentionally not selected due to increased token exposure.
- **Risks/rollback:** Auth API same-origin dev proxy must remain aligned with
  deployment base URL. Avoid accidental API calls during route tests with
  deterministic mocks. Rollback is limited to additive frontend routing/client
  files and dependency/lockfile; no data migration or backend contract change.
- **Dependencies/branch:** P2-01 auth APIs and forms, P3-02 discovery, and
  accepted ADR-002 token policy are present. New phase branch
  `feature/phase-5-frontend` is based on `feature/phase-4-bookings` at
  `1baa08f`; P5 cards will be executed serially here.
- **Decision links:** [ADR-002 Decision 2](../decisions/ADR-002-product-and-domain-decisions.md)
  and [security baseline](../security/security-baseline.md).

#### Implementation and verification evidence

- **Route/auth journey Red (2026-12-12):** Added direct-route, registration,
  login, response-validation, error, logout, and non-persistence assertions
  before changing production behavior. Command (the extra `--` caused Vitest
  to run the full frontend suite, which also exposed the focused missing-page
  assertion failures):
  `pnpm --dir frontend test -- src/App.test.tsx -t 'renders the sign-in page|renders the registration page|working not-found route|registers through the API|signs in using the API|keeps the user signed out' --reporter=dot`.
  Result: 8 new P5 tests failed and the other 46 frontend tests passed. The genuine
  behavior failure was `renders the sign-in page when its route is opened
directly`: expected heading `Welcome back` was absent because every URL
  still rendered `EventDiscoveryPage`; auth journey tests likewise could not
  find the email field on `/login`. Vitest loaded and ran the tests normally;
  this was not a compile, missing dependency, or environment failure.
- **Initial Green (2026-12-12):** Implemented the route tree, shared navigation,
  register/login API calls, in-memory session, safe response checks, logout,
  and unknown-route page. `pnpm --dir frontend test -- src/App.test.tsx
--reporter=dot` passed (12 files, 54 tests; the extra `--` meant Vitest ran
  the full suite). One initial run exposed an
  ambiguous test query because Sign in appears in both the header and form;
  narrowed the assertion to the form link and reran the focused App tests
  successfully. This is a test assertion correction, not a product behavior
  change. Session expiry handling is still part of the acceptance criteria and
  will receive its own test-first Red/Green cycle before calling this slice done.
- **Session expiry Red (2026-12-12):** Added a focused test using a synthetic
  JWT-shaped token expiring one second after receipt.
  `pnpm --dir frontend exec vitest run src/App.test.tsx -t 'clears the in-memory session when its access token expires' --reporter=dot`
  ran one selected test (18 skipped) but the fixture expired while the user
  was still entering credentials. The test did not establish a behavioral Red
  for an already-authenticated session and is not counted as Red evidence.
  The fake-timer attempt did not produce a result and is also not counted.
- **Allowlist response Red (2026-12-12):** Added
  `src/auth/auth.api.test.ts` before changing the response mapping. Command:
  `pnpm --dir frontend exec vitest run src/auth/auth.api.test.ts --reporter=dot`.
  The one selected test failed because the returned session retained unexpected
  `user.passwordHash` and `internalSessionId` fields. This was an assertion
  failure against a valid API response containing extra fields.
- **Allowlist response Green and refactor (2026-12-12):** The auth client now
  constructs a fresh session from only `user.id`, `user.email`, `user.role`,
  `accessToken`, and parsed `expiresAt`. The same focused command passed (1
  test). The session hook/context was separated from the provider component,
  the error status is an explicit property, and expiration timers clamp to a
  zero delay for already-expired values. Reverification passed the full
  frontend suite (14 files, 60 tests), lint, typecheck, build, and
  `git diff --check`.
- **Additional focused coverage:**
  `pnpm --dir frontend exec vitest run src/App.test.tsx src/auth --reporter=dot`
  passed (5 files, 33 tests), covering direct routes, sign-in/registration,
  logout, in-memory reload behavior, token expiration, malformed response,
  HTTP errors including 401/403/409/429, and network failure. The standalone
  expiration behavior test verifies `SessionProvider` with controlled timers;
  it was added after the session implementation existed and does not establish
  a Red-Green sequence for expiry. Existing route/auth test behavior also has
  no separate test-only/implementation commit history. Preserve the status as
  Implemented—unverified; do not claim complete assessment TDD evidence.
- **Final check commands (2026-12-12):** `pnpm --dir frontend test` passed
  (14 files, 60 tests); `pnpm --dir frontend lint` passed with no warnings;
  `pnpm --dir frontend typecheck` passed; `pnpm --dir frontend build` passed;
  `git diff --check` passed. No coverage command, live API/browser journey,
  dependency scan, or deployment check was run.

### P5-02 — Attendee user journeys

- **Status:** Implemented—unverified on `feature/phase-5-frontend`
- **Outcome:** attendee can register/sign in, discover events, book tickets,
  view history, and cancel eligible bookings end-to-end.
- **UI:** polished event listing, search/filter state, auth forms, booking
  confirmation, My Bookings; usable on narrow/wide screens and keyboard-only.
- **API/data:** call actual auth/events/bookings endpoints; show server result
  as source of truth; never fabricate success or locally invent inventory.
- **Security:** no unauthorized data cached/shared between users; handle token
  expiry and 401 safely; never expose credentials in URLs/logs.
- **Verification/done:** end-to-end attendee path against API and PostgreSQL,
  including sold out, conflict, error recovery and cancel flow.
- **Depends on:** P2-01, P3-02, P4-01, P4-02.

#### Recorded execution plan (2026-12-12; before P5-02 implementation)

- **Scope:** connect attendee event discovery and booking to the in-memory
  session; add attendee booking history and cancellation pages/actions. Do not
  change API/schema, payment behavior, or event discovery semantics.
- **Acceptance:** (1) anonymous users can discover events but see no booking
  action/data; sign-in links to `/login`. (2) attendees can submit a bounded
  ticket quantity to the existing booking API, see the server receipt, and see
  a useful safe error on conflicts/network failures. (3) `/my-bookings` fetches
  only while a session exists and uses `Authorization: Bearer <token>`; loading,
  empty, error/retry, confirmed, and cancelled states are accessible. (4) cancel
  requires explicit confirmation, disables while pending, shows API errors, and
  refreshes history after success. (5) session expiry/logout removes booking
  data and no token/booking is stored in browser storage. (6) navigation and
  keyboard interaction work at narrow and wide layouts.
- **API/data contract:** reuse `POST /api/events/:id/book` and P4-02's recorded
  `GET /api/bookings/me?page=&limit=` and
  `POST /api/bookings/:id/cancel`. Booking history is `{data,meta}` with the
  explicitly documented fields and decimal strings. Do not pass owner IDs;
  caller identity is the session token. Cancellation response is displayed
  only after success, then history is re-fetched from the server.
- **Architecture/data flow:** route/page -> API client validates JSON shape and
  maps HTTP errors -> bearer token from SessionContext -> Nest endpoints; all
  persistent state remains in PostgreSQL. The page aborts stale requests and
  clears state when the user/session changes. The server remains authoritative
  for inventory, ownership, and cancellation eligibility.
- **Security review:** assets are access token, booking history, and inventory;
  callers are anonymous/attendee browsers. Threats include IDOR, stale data
  crossing sessions, malicious/invalid response fields, expired token, unsafe
  action retries, XSS, and credential leakage. Mitigate with role-aware UI as
  usability only, no caller-supplied owner ID, token-only authenticated
  requests, explicit allowlisted parsing, React escaping, no storage/logging,
  abort cleanup, safe errors, confirmation, and backend authorization/limits.
- **Tests:** test-first API parsing/error behavior and route journeys for
  booking, session gating, history loading/empty/error, cancellation confirm,
  success refresh, and logout/expiry clearing. Run frontend suite, lint,
  typecheck, build, and diff check. Mocked UI tests prove rendering/wiring only;
  they do not prove API ownership or PostgreSQL transactions. Live API/browser
  integration requires the isolated test DB, currently unavailable.
- **Affected layers:** frontend bookings API, discovery card action, history
  page, routes/navigation, page tests, README, HLD/LLD route diagram, learning
  note, implementation-plan/status/audits. No migration or dependency is
  planned.
- **Alternatives/trade-offs:** use the existing booking form instead of
  duplicating input/price validation; simple paginated list instead of fetching
  all history; browser confirmation before cancellation is lightweight and
  native-accessible, with a server refresh after success. Client hiding is not
  treated as authorization.
- **Failure/rollback:** API errors leave server-derived state intact and permit
  retry; aborted page requests do not update unmounted components. Rollback is
  additive frontend code and does not transform data.
- **Dependencies/branch:** P5-01 is implemented—unverified on
  `feature/phase-5-frontend`; P4-01 booking contract is present. P4-02 endpoint
  implementation is isolated on the Phase 4 worktree, so this slice targets
  its recorded contract; end-to-end integration remains blocked until backend
  work is carried onto the same phase branch.
- **Decision links:** [P4-02 API contract](../architecture/domain-low-level-design.md#43-bookings-endpoints),
  [ADR-002 session policy](../decisions/ADR-002-product-and-domain-decisions.md),
  and [security baseline](../security/security-baseline.md).

#### Implementation and verification evidence

- **Route/session Red (2026-12-12):** Added tests for a private booking-history
  URL redirecting anonymous users to sign-in and anonymous event cards linking
  to sign-in before reservation. Command:
  `pnpm --dir frontend exec vitest run src/App.test.tsx -t 'requires sign-in before showing private booking history|offers anonymous visitors a sign-in path to reserve tickets' --reporter=dot`.
  Result: both selected tests failed behaviorally: `/my-bookings` rendered the
  not-found page and event cards had no booking sign-in action.
- **Allowlist Red (2026-12-12):** Added the booking-history API client test
  before adding the DTO mapping. Command:
  `pnpm --dir frontend exec vitest run src/bookings/booking-history.api.test.ts --reporter=dot`.
  Result: 1 failed, 2 passed. The response included unexpected `userId`,
  `passwordHash`, `internalRequestId`, and `meta.internal` fields in the client
  result. This was a valid-response assertion failure, not a setup failure.
- **Green/refactor:** The routes, session gate, anonymous CTA, existing booking
  form wiring, booking API, history page, strict response parsing/allowlisting,
  cancellation confirmation and refresh were implemented. API/page tests passed
  (2 files, 9 tests), and the complete frontend suite passed (16 files, 71
  tests) before a further started-event visibility test was added. After that
  test and final cleanup, `pnpm --dir frontend lint`,
  `pnpm --dir frontend typecheck`, `pnpm --dir frontend build`, and
  `pnpm --dir frontend test` passed (16 files, 72 tests). `git diff --check`
  passed. No coverage report was generated.
- **Boundary/security limitations:** This branch has the frontend contract and
  mocks only; the P4-02 backend implementation is in the separate Phase 4
  worktree. The isolated PostgreSQL service is unavailable. Therefore this is
  not a verified live attendee journey and does not establish ownership or
  transaction behavior. No frontend test can prove those server controls.
  There is no P5-02 test-only/implementation commit sequence; keep the status
  Implemented—unverified.

### P5-03 — Administrator user journeys

- **Status:** Implemented—unverified on `feature/phase-5-frontend`
- **Outcome:** authorized admin manages event lifecycle and inventory without
  weakening API authorization.
- **UI:** admin navigation only for admin session; event list/create/edit/add
  inventory/archive interactions with validation and destructive-action
  confirmation; accessible errors.
- **API/data:** use actual admin event endpoints; refresh data after mutations;
  preserve archive/history semantics.
- **Security:** backend role checks remain authoritative; test direct endpoint
  calls by attendee/anonymous user.
- **Verification/done:** browser admin journey plus API wrong-role tests; no
  fake admin mode or hard-coded privileged account.
- **Depends on:** P2-01 and P3-01.

#### Recorded execution plan (2026-12-12; before P5-03 implementation)

- **Scope:** add an admin-only routed event management page using the existing
  event forms and mutation API contracts. Manage active upcoming events shown
  by `GET /api/events`; support create, edit, add inventory, archive, safe
  refresh, and loading/empty/error states. Do not add an admin-wide list or
  expose archived/past events because P3-01 explicitly deferred that API; no
  new backend endpoint, schema, role, or admin credential is added.
- **Acceptance:** (1) only an authenticated ADMIN gets the admin navigation and
  management page; anonymous/attendee access redirects away and makes no
  mutation request. (2) admin can create and edit with existing validated
  forms, add positive bounded inventory, and archive only after explicit
  confirmation. (3) every write includes the in-memory bearer token and uses
  the existing REST method/path/body. (4) show safe errors and refresh the
  server list after success; no optimistic success or client-owned event
  state. (5) handle 401 by clearing session, 403 with access-denied state, and
  409 validation conflict without losing entered form data where feasible.
- **API/data contract:** use public paginated `GET /api/events`, protected
  `POST /api/events`, `PUT /api/events/:id`, `POST /api/events/:id/add-seats`
  with `{seats}`, and `DELETE /api/events/:id` archive semantics. Map form
  callbacks to `CreateEventFormData`/`EventFormFields`; authorization always
  comes from backend guards, not the route.
- **Architecture/data flow:** page -> typed event management API -> Bearer JWT
  from SessionContext -> Nest EventsController/DTO/EventsService -> PostgreSQL;
  on success, re-read events. Existing event form components remain reusable
  and own input validation; the page owns orchestration and server state.
- **Security review:** assets are administrator capability and event/inventory
  data; callers are anonymous/attendee/admin browsers. Risks include client
  role spoofing, leaked token, unauthorized direct route, malformed mutation
  payload, duplicate retries, stale counts, accidental archive, and unsafe
  errors. Mitigate with session role gate only for navigation/usability,
  no token persistence/logging, allowlisted API mapping, backend guard/DTO/rate
  limit as actual controls, server refresh after mutations, explicit archive
  confirmation, and React text escaping. Treat 401 as session end and 403 as
  denied; don't retry mutations automatically.
- **Verification:** add failing route authorization and request-shape tests
  before implementation; test each mutation, refresh, confirmation, and 401/
  403/409 failures with deterministic frontend tests. Run all frontend tests,
  lint, typecheck, build, and diff check. Existing P3-01 HTTP tests establish
  backend role enforcement; frontend mocks do not.
- **Trade-offs/alternatives:** reuse public upcoming list instead of adding an
  admin list endpoint; this means past and archived events are not editable in
  this UI. Reuse standalone forms instead of duplicating validation. Keep
  admin route guard simple and server-authored; do not invent a client-only
  admin mode or recovery path.
- **Failure/rollback:** mutation errors retain displayed data and report safe
  server messages; successful writes re-fetch. Rollback is additive frontend
  code with no persistence migration.
- **Dependencies/branch:** P2-01 auth, P3-01 protected mutation API/forms, and
  P5-01 session are present. P5-02 was completed serially on this Phase 5
  branch before starting this card.
- **Decision links:** [P3-01 event API contract](../architecture/domain-low-level-design.md#42-event-endpoints),
  [ADR-002 admin provisioning](../decisions/ADR-002-product-and-domain-decisions.md),
  and [security baseline](../security/security-baseline.md).

#### Implementation and verification evidence

- **Route authorization Red (2026-12-12):** Added a direct `/admin/events`
  test requiring anonymous callers to be redirected to sign-in before the
  route existed. Command:
  `pnpm --dir frontend exec vitest run src/App.test.tsx -t 'requires an admin session before showing event management' --reporter=dot`.
  Result: expected the sign-in heading but got the not-found page, a behavioral
  failure.
- **Implementation:** Added role-aware admin navigation and route, reused
  `EventForm`, `AddSeatsForm`, and `ArchiveEventControl`, and added the typed
  mutation client for create/update/add-seats/archive. Every success re-fetches
  public upcoming events; 401 ends the session; 403/conflict messages remain
  visible; archive requires confirmation. The list is paginated at 50/page.
- **Focused verification (2026-12-12):**
  `pnpm --dir frontend exec vitest run src/events/event-management.api.test.ts src/events/AdminEventsPage.test.tsx src/App.test.tsx --reporter=dot` passed 3 files / 33 tests. Final `pnpm --dir frontend lint`, `pnpm --dir frontend typecheck`, `pnpm --dir frontend build`, `pnpm --dir frontend test` (18 files, 84 tests), and `git diff --check` all passed after the final edits.
- **Limitations/TDD evidence:** API/page regression assertions were added after
  the initial route Red and implementation; no test-only/implementation commit
  chronology exists. Mutations are mocked at the browser boundary. Backend
  role enforcement is covered by existing P3-01 evidence, but no live admin
  browser/API or PostgreSQL flow was run in this card. Keep the card
  Implemented—unverified until final checks are repeated and phase integration
  evidence is available. The list intentionally excludes archived/past events;
  an admin-wide endpoint remains deferred.

### P6-01 — Application security hardening

- **Status:** Implemented—unverified on `feature/phase-6-ci`
- **Outcome:** protect the shipped flows against common web/API risks.
- **UI:** accessible security feedback, safe rendering, no leaked server
  internals or secrets.
- **API/data:** security headers/CSP, strict CORS, safe exception filter,
  structured redacted logs/request IDs, explicit limits/timeouts, safe health
  and readiness; DB constraints/roles reviewed.
- **Security:** map applicable OWASP ASVS 5.0 Level 2 requirements and OWASP Top
  10:2025 risks; document verification/exclusions, not a claim of certification.
- **Verification/done:** negative security test matrix, secret/dependency scans,
  config review, error/log redaction checks; no critical/high finding left
  unexplained before public exposure.
- **Depends on:** all user-facing features; do incrementally, then release pass.

#### Execution plan and rationale (2026-12-12; before P6-01 code changes)

- **Selected first slice:** enforce API security response headers and exact
  configured browser origin policy. This addresses the currently absent
  security headers and verifies the existing single-origin CORS boundary.
  Keep safe exception mapping, redacted request logging/IDs, endpoint timeout
  policy, database role review, and full OWASP mapping as remaining P6-01 work;
  this slice must not imply the broader card is complete.
- **Acceptance:** (1) API responses include a restrictive API-appropriate
  Content Security Policy and standard anti-sniffing/frame/referrer headers.
  (2) CORS permits only the configured exact `WEB_ORIGIN`, denies wildcard or
  malformed configuration, and does not enable credential cookies. (3) A
  preflight from the configured SPA origin succeeds while an unrelated origin
  receives no allow-origin grant. (4) Existing request-size limits, route
  throttles, liveness/readiness behavior, authentication, and event/booking
  contracts remain unchanged. (5) Focused HTTP tests prove the emitted headers
  and origin behavior; broader checks run after Green.
- **Dependencies/branch:** P2 auth and P3/P4-01 API routes are in this branch;
  the P5 UI is committed on its parent. P4-02 history/cancellation routes are
  absent from the branch, so this slice only verifies the current API boundary
  and leaves those routes unverified. Continue on Phase 6 branch
  `feature/phase-6-ci`.
- **Affected layers/files:** backend bootstrap/security configuration,
  security configuration tests and HTTP e2e tests; backend dependency and
  lockfile only if the chosen header middleware is added; implementation plan
  and security readiness audit. No frontend page, API DTO, database schema,
  or product data is changed.
- **Flow:** `WEB_ORIGIN` environment value -> runtime allowlist validation ->
  Nest/Express bootstrap installs security header middleware and exact-origin
  CORS -> browser/API HTTP response. Requests still pass existing bounded body
  parsing, DTO validation, throttles, JWT/role guards, and application logic.
- **Security review:** protected assets are access tokens, attendee accounts,
  bookings, event inventory, and browser/API trust. Callers include browsers
  from the approved SPA and arbitrary internet clients; trust boundaries are
  CORS, Nest/Express, guards, and PostgreSQL. Risks include wildcard CORS,
  malformed origin config silently widening access, MIME sniffing, framing,
  and inline script execution. Use a single exact origin, reject wildcard and
  path-bearing values, set a restrictive CSP for API responses, and do not
  add cookie credentials. CORS is defense-in-depth, not authorization.
- **UI/API/data:** no UI behavior or API payload/status change is planned.
  The expected interaction is browser preflight allow/deny and consistent
  response headers; data remains unchanged. Safe error mapping is explicitly
  deferred to a later P6-01 slice and must not expose stack/database details.
- **Alternatives/trade-offs:** a maintained security-header middleware is
  preferred over hand-maintaining many headers, directive defaults, and
  browser compatibility details. The dependency adds code to the API supply
  chain, so review its version and lockfile and run the existing audit. A
  same-origin reverse-proxy-only model would avoid CORS but is not the current
  local/deployment API contract; no product contract change is needed.
- **Verification:** first add focused negative/positive HTTP assertions for
  CSP and CORS, run them to observe assertion failures against current
  behavior, then implement the smallest bootstrap change and rerun. Refactor
  only after Green; rerun the full HTTP/unit, typecheck/lint/build checks.
  PostgreSQL behavior is unaffected and needs no new transaction claim.
- **Failure/rollback:** invalid `WEB_ORIGIN` fails startup with a safe config
  error rather than opening access. Rollback removes the security middleware,
  config helper, tests, and dependency; no migration or persistent state is
  involved. Ensure local default remains `http://localhost:5173`.
- **Documentation:** record exact test command/name, genuine Red assertion,
  Green result, and refactor verification below; update security readiness
  status. Do not mark the full P6-01 card Verified from this initial slice.
- **Decision source:** existing `WEB_ORIGIN` single-origin setting and the
  security baseline; this quality control does not alter product behavior.

#### P6-01 focused-slice evidence

- **Red (2026-12-12):** added focused HTTP assertions before wiring the
  bootstrap. `pnpm --filter backend exec vitest run --config
./vitest.config.e2e.ts test/app.e2e-spec.ts -t 'security headers|configured
SPA origin'` failed behaviorally: `content-security-policy` was undefined,
  and the preflight path returned 404 instead of a successful allowed preflight.
  The unrestricted-origin assertion then exposed that passing a fixed CORS
  origin string emits that header even for unrelated request origins; the
  implementation now uses an exact-origin callback.
- **Implementation:** added Helmet 9.0.0 (zero runtime dependencies), a
  restrictive API CSP and anti-sniffing/framing/referrer headers, plus runtime
  validation of `WEB_ORIGIN` as one exact HTTP(S) origin. CORS allows only the
  matching request origin, disables cookies, permits the required
  Authorization/Content-Type headers, and exposes `Retry-After`. The same
  helper is called from production bootstrap and HTTP test setup.
- **Green:** the focused HTTP test passed (2 selected tests); the config unit
  test passed (6 tests: default, valid HTTPS, wildcard, malformed URL, path,
  and credentials). One test assertion was corrected to expect the normal 404
  from an unhandled disallowed preflight, while also asserting that no
  allow-origin header is present. That is a response-contract correction, not
  a production behavior failure.
- **TDD limitation:** the initial route/header behavior has genuine Red-Green
  evidence. The additional `WEB_ORIGIN` malformed/wildcard startup validation
  assertions were added after the helper existed; do not claim a separate Red
  for that sub-control. No test-only/implementation commit sequence exists.
- **Refactor/broader verification:** after correcting the HTTP test's Nest
  application type and formatting it, `pnpm lint`, `pnpm typecheck`,
  `pnpm build`, `pnpm test` (10 backend files / 63 tests and 18 frontend
  files / 84 tests), and the final authorized `pnpm test:e2e` (9 files / 51
  tests) passed. Backend lint retains two pre-existing
  `typescript(unbound-method)` warnings in `app.controller.spec.ts`.
  Prettier checks for the security source/tests and CI workflow, plus
  `git diff --check`, passed. `pnpm audit --prod --audit-level high` still
  fails on the previously documented Prisma `effect@3.20.0` advisory.
- **Control status:** exact-origin CORS and API response headers are
  implemented and focused-HTTP verified. HSTS/TLS, production proxy trust,
  database role review, P4-02 routes, and full verification against the OWASP
  map remain open.
  (This statement records the first slice's completion; later P6-01 slices
  implement safe exception handling, request IDs, receipt timeouts, and an
  OWASP evidence map.)
- **Files:** `backend/package.json`, `pnpm-lock.yaml`,
  `backend/src/http/security-config.ts`,
  `backend/src/http/security-config.spec.ts`, `backend/src/main.ts`,
  `backend/test/app.e2e-spec.ts`, `docs/development/environment-configuration.md`,
  learning notes, this plan, and the security readiness audit.

#### P6-01 next slice plan: safe errors and request IDs (2026-12-12)

- **Scope:** continue the same P6-01 card. Add a server-generated request ID
  response header, a safe global exception filter for unexpected failures,
  and structured error logs without request bodies, query strings, exception
  messages, or stack traces. Keep known `HttpException` response
  bodies/statuses unchanged. No new package or API fields, database changes,
  frontend changes, trusted-proxy changes, or deployment-specific claims.
- **Acceptance:** (1) every response receives a UUID `X-Request-Id`; untrusted
  client-supplied values are ignored. (2) unexpected exceptions return only
  the established generic 500 contract and never include secret markers,
  query strings, or stack details. (3) an emitted structured log includes the
  generated request ID, method, path without query, and status, while omitting
  request body, authorization header, exception message, and stack. (4) known
  validation/authorization HTTP errors preserve their documented status/body
  and also carry the request ID.
- **Architecture/data flow:** middleware creates the ID and stores it in
  response locals before routing; the global exception filter reads that
  context, keeps known HTTP errors intact, maps unknown errors to a generic
  500, and emits a JSON log with only allowlisted metadata. No data reaches
  persistence because of the logging/error boundary.
- **Security review:** assets include passwords, JWTs, user email, booking
  ownership, inventory, and service availability. Callers include arbitrary
  unauthenticated clients and authenticated attendees/admins. Entry points
  are all HTTP requests and thrown errors at controllers/services/database
  boundaries. Abuse cases include attacker-controlled request IDs, query/body
  secrets, SQL/connection error leakage, log injection, and stack exposure.
  Generate IDs server-side, log fixed JSON keys and query-free paths only, keep
  the existing body cap, and use generic 500 output. HTTP timeout work is
  deferred to a later P6-01 slice.
- **Affected files:** `backend/src/main.ts`; new request-context middleware
  and safe exception filter; `backend/test/app.e2e-spec.ts` and focused
  filter tests; implementation plan, current status, security readiness audit,
  and a beginner learning note. No dependency/migration/API schema impact.
- **Verification:** add focused HTTP tests for generated/overridden IDs,
  generic unexpected error output, and error-log redaction; run against the
  current Nest app and capture behavioral Red. Then wire middleware/filter,
  rerun focused Green, refactor only after Green, and rerun full unit/HTTP/
  lint/typecheck/build and diff checks. PostgreSQL tests do not prove log
  redaction and are not a substitute for these HTTP assertions.
- **Alternatives/trade-offs:** use built-in Node/Nest/Express capabilities to
  avoid another dependency. Generate correlation IDs server-side instead of
  accepting arbitrary trace headers, avoiding unbounded/log-injected values.
  Preserve typed 4xx response bodies rather than flattening all errors;
  unknown 5xx errors are generic. Timeout configuration will be planned and
  verified separately; no downstream operation cancellation is implied.
- **Failure/rollback:** request ID middleware/filter are removable without
  persistent state. No schema or migration rollback is needed.
- **Documentation/security controls:** update readiness status with observed
  test evidence. Remaining P6-01 work includes HTTP timeouts, TLS/HSTS
  deployment edge, production proxy trust/shared rate limits, DB role review,
  P4-02 integration, and planned OWASP mapping; this slice does not certify
  production safety.

#### P6-01 second-slice TDD evidence

- **Red (2026-12-12):** added response-ID, generic-500, and structured-log
  HTTP assertions before middleware/filter implementation. Command:
  `pnpm --filter backend exec vitest run --config
./vitest.config.e2e.ts test/app.e2e-spec.ts -t 'generated request ID|generic
500|known client errors'`. It failed because success/error responses had no
  `X-Request-Id`, and Nest's error log contained
  `SENSITIVE_EXCEPTION_MARKER`. A separate CORS assertion failed because the
  exposed header list contained only `retry-after`, not `x-request-id`.
- **Implementation:** generated UUIDs server-side in request middleware;
  installed a global safe exception filter that preserves 4xx HTTP response
  bodies, maps all 5xx/unexpected errors to a generic body, and logs one JSON
  object with request ID/method/query-free path/status only. CORS exposes
  `X-Request-Id` to the configured SPA. Client-supplied request IDs are ignored.
- **Green:** focused HTTP selection
  `'generated request ID|generic 500|known client errors|exposes the server request ID'`
  passed 4 tests; `pnpm --filter backend exec vitest run
src/http/security-config.spec.ts` passed 6 tests. Assertions verify
  authorization/body/query/error markers do not appear in logs or responses,
  safe logs carry method/path/status/ID, known 400s remain intact, and CORS
  exposes the generated ID.
- **Middleware ordering refinement:** a new test asserted that an allowed
  browser CORS preflight also receives an ID. The focused command
  `pnpm --filter backend exec vitest run --config ./vitest.config.e2e.ts test/app.e2e-spec.ts -t 'allows only the configured SPA origin'`
  first failed because the CORS handler short-circuited before request
  context. Moving the ID middleware before body parsing and CORS made that
  assertion pass. The combined focused selection then passed 6 HTTP tests.
- **TDD limitations:** one early attempt failed on a missing test import and
  was a setup failure, not Red; after correcting it, the behavioral Red above
  was observed. Assertions for exact JSON log metadata fields were added after
  implementation, so do not claim a separate Red for those fields. The initial
  safe-error/request-ID implementation does not have a separate test-only
  commit. The later CORS-preflight ordering refinement does: Red commit
  `8779074` contains only the failing assertion; Green commit `a9d252c` applies
  the middleware ordering fix. The focused Green command
  `pnpm --filter backend exec vitest run --config ./vitest.config.e2e.ts test/app.e2e-spec.ts -t 'allows only the configured SPA origin'`
  passed 1 selected test. No history is fabricated.
- **Refactor/broader verification:** `pnpm lint`, `pnpm typecheck`,
  `pnpm build`, and `pnpm test` passed (backend 63 tests, frontend 84 tests).
  `pnpm test:e2e` initially failed because sandbox localhost binding returned
  `listen EPERM`; after the approved out-of-sandbox rerun, all 56 HTTP tests
  passed. Prettier checks for changed source and learning/current/audit docs,
  and `git diff --check`, passed. Lint retains two pre-existing
  `typescript(unbound-method)` warnings in `backend/src/app.controller.spec.ts`.
- **Security controls:** unexpected errors no longer expose details, IDs are
  server-generated before body parsing/CORS, and logs omit secrets/query/body/
  stack. HTTP receive deadlines are implemented; application and database
  timeouts remain open.

#### P6-01 third slice plan: bound HTTP request receipt time (2026-12-12)

- **Scope:** configure Node's HTTP `headersTimeout` to 10 seconds and
  `requestTimeout` to 30 seconds before listening. The current 100 KiB JSON
  body cap remains. This is a server-side resource-abuse control for slow
  headers/bodies; it does not cancel a controller, database query, or booking
  transaction after the request has been received.
- **Acceptance:** (1) the actual Nest HTTP server is configured with the
  documented 10s header and 30s full-request receive limits before listen.
  (2) existing 100 KiB body rejection, route throttles, response contracts,
  and booking transaction behavior are unchanged. (3) tests inspect the Node
  server's configured timeout values rather than relying on timing-sensitive
  network sleeps. (4) docs state scope and trade-off; no latency SLA is
  invented.
- **Flow/security:** untrusted client -> Node HTTP parser -> header/body
  receive deadline and body byte cap -> Express JSON parser -> DTOs and
  application code. Limits protect file descriptors/request buffers and
  reduce slow-client availability abuse. These timeouts are not a database
  statement timeout or end-to-end handler deadline.
- **Affected files:** new `backend/src/http/http-server-timeouts.ts`,
  `backend/src/main.ts`, `backend/test/app.e2e-spec.ts`, security baseline or
  environment/runbook documentation, implementation plan/current status.
  No package, UI/API contract, schema, or migration changes.
- **Alternatives/trade-offs:** retain Node's defaults (five minutes for full
  request receipt) or use a generic socket inactivity timeout. The defaults
  leave slow uploads open longer; socket inactivity timeouts can kill active
  long operations and are not the intended boundary. Select explicit receive
  deadlines because request bodies are already bounded to 100 KiB. Ten/30
  seconds are local operational safeguards, not product performance targets.
- **Verification/TDD:** first assert the Nest server exposes the chosen
  deadlines before app startup; the existing default values should fail those
  assertions behaviorally. Then add the small configuration function and
  wire it before listen; rerun the same focused test and body-size HTTP tests.
  No timing/sleep-based socket test is required to prove values are applied.
- **Rollback/failure:** remove the config call/helper to return to Node
  defaults. Very slow legitimate clients may get HTTP 408; retain the body cap
  and document the conservative receive window. No persistent or database
  impact.

#### P6-01 third-slice TDD evidence

- **Red (2026-12-12):**
  `pnpm --filter backend exec vitest run --config ./vitest.config.e2e.ts test/app.e2e-spec.ts -t 'bounds time allowed'`
  failed the behavioral assertion: expected `headersTimeout` 10000 but the
  actual Node server retained its 60000 ms default. The request-timeout
  assertion was not reached in that run.
- **Implementation and Green:** `configureHttpServerTimeouts` applies the
  10-second header and 30-second full-request receipt values to the Nest Node
  server before listen. The same focused test then passed. A combined focused
  selection covering timeout configuration, request IDs, safe 500s, client
  errors, and CORS preflight passed 6 selected HTTP tests.
- **Refactor verification:** `pnpm test:e2e` passed all 56 HTTP tests after
  localhost binding was permitted; `pnpm test` passed 63 backend and 84
  frontend tests; lint/typecheck/build, targeted Prettier checks, and
  `git diff --check` passed. The focused timeout assertion inspects server
  configuration rather than relying on slow socket sleeps. PostgreSQL-backed
  tests remain blocked by unavailable local server `127.0.0.1:55432` (P1001).
- **Evidence boundary:** no downstream controller cancellation, PostgreSQL
  statement timeout, connection timeout, or production proxy timeout is
  claimed. No separate TDD commits exist; chronology is recorded honestly.

#### P6-01 OWASP evidence map

- Added [OWASP security mapping](../security/owasp-security-mapping.md), a
  working evidence/gap map for ASVS 5.0.0 Level 2 and OWASP Top 10:2025. It
  links claims to current controls and records missing verification; it is not
  a certification or a security test. This is documentation-only, so
  behavior-change Red-Green testing does not apply.

### P6-02 — CI, test strategy, and supply-chain checks

- **Status:** Partial on `feature/phase-6-ci`
- **Outcome:** every branch receives repeatable automated quality feedback.
- **UI:** CI status/checks visible on pull request; no product screen.
- **API/data:** CI runs format/lint/typecheck/build/unit/API tests; isolated
  PostgreSQL service runs integration tests; migrations are applied in a
  controlled test step.
- **Security:** dependency review/audit, secret scanning, pinned/locked
  dependencies and reviewed workflow permissions; no production secrets in CI
  logs/artifacts.
- **Verification/done:** workflow passes on clean branch and fails for a
  deliberately failing check during workflow validation; concurrency tests run
  against PostgreSQL, not only mocks.

#### Execution plan and rationale (2026-12-12; before workflow implementation)

- **Selected slice:** P6-02 only. Add a pull-request/push GitHub Actions
  workflow that installs the locked pnpm workspace, generates the Prisma
  client, runs lint/typecheck/build and unit/API suites, and starts an isolated
  PostgreSQL service for the guarded migration-backed integration suite. Do not
  add deployment, release publishing, dependency upgrades, or unrelated
  application hardening in this card.
- **Acceptance:** (1) GitHub Actions runs for pull requests and pushes to
  implementation branches. (2) It uses Node 24 and the repository-pinned pnpm
  version with frozen lockfile installation. (3) CI runs backend/frontend
  lint, typecheck, builds, unit/API tests, and PostgreSQL integration tests
  after migration against a dedicated ephemeral database. (4) Workflow token
  permissions are read-only, third-party actions are pinned to reviewed full
  commit SHAs, and no repository secrets or production services are needed.
  (5) CI configuration is syntax-checked locally and its constituent commands
  are run locally where the environment permits; an actual GitHub run remains
  unverified until the branch is pushed and Actions executes it.
- **Dependencies/branch:** base is the pushed P5 commit `a088374`; P6-02 is
  separable from P6-01 application hardening. P6-01 remains partial because
  P4-02 history/cancellation has not been integrated and verified in the P5
  checkout. Work is on `feature/phase-6-ci`.
- **Affected layers/files:** `.github/workflows/ci.yml`, workspace scripts
  only if an existing script cannot express a required check, and this plan's
  verification/status notes. No UI/API/data/schema behavior is intended to
  change. PostgreSQL is an ephemeral CI service container; migrations use the
  test database connection only.
- **Flow:** GitHub push/PR event -> read-only workflow token -> Node/pnpm
  toolchain -> frozen workspace install and Prisma client generation ->
  static checks and tests -> isolated PostgreSQL readiness -> guarded test
  migration and DB-backed suite -> final status check. No artifact or secret
  is published.
- **Security review:** assets are source code, dependency integrity, and test
  database data; callers are pull-request/push events, including contributions
  that may be untrusted. Risks include workflow-token abuse, compromised
  actions, dependency lifecycle scripts, accidental production DB access, and
  leaked credentials in logs. Mitigate with read-only permissions, full-SHA
  action pins, lockfile/frozen install, ephemeral throwaway DB credentials,
  existing guarded test script, no secrets, and no privileged pull-request
  triggers. PostgreSQL test data must remain isolated and disposable.
- **Alternatives/trade-offs:** use a PostgreSQL service container because the
  transaction and constraint suite must exercise a real PostgreSQL boundary;
  mocks or SQLite are insufficient. Keep separate sequential CI steps for
  readable failures rather than hiding checks in an opaque wrapper. Action
  SHA pins improve reproducibility but require deliberate updates.
- **Risks/rollback:** CI may expose existing environment-dependent failures
  (including the P4-02 integration gap) and slower DB startup. No production
  migration or data impact exists; removing the workflow is a straightforward
  rollback. Do not mark P6-02 Verified until an actual GitHub run succeeds and
  the deliberate-failure behavior is evidenced.
- **Documentation:** update this card and current status with exact commands
  and real results. Red-Green-Refactor does not apply to workflow wiring as
  application behavior; validate the workflow itself and report the absent
  remote-run evidence accurately.
- **Source/review basis:** existing root/backend package scripts and guarded
  `backend/scripts/test-postgres.mjs`; GitHub's security guidance recommends
  explicit least-privilege token permissions and pinning actions to full SHAs,
  while its PostgreSQL service guide documents health checks for service
  startup. See [GitHub secure-use reference](https://docs.github.com/en/actions/reference/security/secure-use)
  and [PostgreSQL service container guide](https://docs.github.com/en/actions/tutorials/use-containerized-services/create-postgresql-service-containers).

#### P6-02 implementation and verification evidence (2026-12-12)

- Added `.github/workflows/ci.yml`: Node 24 from `.nvmrc`, frozen pnpm 11.24.0
  install, full-SHA pinned checkout/setup-node actions, read-only workflow
  permissions, lint/typecheck/build, unit/UI/HTTP tests, a PostgreSQL 17
  service, guarded migration-backed tests, and a high-severity dependency
  audit. No GitHub Actions run has occurred yet.
- Documentation-only/workflow configuration: application-behavior TDD is not
  applicable. `pnpm --filter @event-booking/backend exec prettier --check
../.github/workflows/ci.yml` and `git diff --check` passed.
- `pnpm lint` passed with the two pre-existing
  `typescript(unbound-method)` warnings in `backend/src/app.controller.spec.ts`;
  `pnpm typecheck`, `pnpm build`, and `pnpm test` passed (backend 57 tests,
  frontend 84 tests). `pnpm test:e2e` initially failed because sandbox socket
  binding was denied (`listen EPERM`); the authorized rerun passed all 49 tests.
- PostgreSQL check used the guarded test-only URL
  `127.0.0.1:55432/event_booking_test`; migration did not run because no server
  was listening (`P1001`). The temporary ignored `backend/.env.test` copied
  from the placeholder template was removed afterward.
- `pnpm audit --audit-level high` reported one low and one high advisory;
  `pnpm audit --prod --audit-level high` reported the high advisory through
  `@prisma/client > prisma > @prisma/config > effect@3.20.0` (GHSA-7589-6fvf-x4pw).
  The advisory states versions through 3.22.0 are affected and 3.22.1 is
  patched, while this `@prisma/config@7.10.1` declares an exact 3.20.0 pin.
  Do not suppress the audit finding or apply an unreviewed override; track
  remediation and verify Prisma compatibility before treating the gate as
  green. The full dependency chain remains in P6-02/P6-01 security review.
- **Result:** Partial, not Verified. The workflow syntax and constituent
  non-DB checks pass locally; PostgreSQL cannot be exercised locally, the
  advisory makes the audit step fail, and the remote workflow has not run.
- **Latest P6 branch rerun:** backend 63 unit tests and frontend 84 tests
  passed with `pnpm test`; all 56 HTTP tests passed with `pnpm test:e2e` after
  the authorized localhost-capable rerun. `pnpm lint`, `pnpm typecheck`,
  `pnpm build`, targeted Prettier, and `git diff --check` passed. The guarded
  PostgreSQL test returned P1001 at `127.0.0.1:55432`; the production audit
  still reports one high advisory; no GitHub Actions run exists. P6-02 remains
  Partial.

### P6-03 — Accessibility, compatibility, and performance review

- **Status:** In progress on `feature/phase-6-ci`
- **Outcome:** make discovery, sign-up, and event administration clear and
  trustworthy across supported devices while improving accessibility.
- **UI:** give Create account and Admin portal visible actions; route admins to
  their portal after login; refresh login/register hierarchy, event discovery,
  empty/error/loading states, and footer; show event times and calendar filters
  in India Standard Time (IST); preserve keyboard/focus, labels, contrast,
  zoom/reflow, error announcements, and reduced-motion behavior.
- **API/data:** keep existing public event, registration/login, and protected
  event mutation contracts. Verify admin event creation and INR price behavior
  through the current API tests. No schema/data migration or new API field in
  this card.
- **Security:** admin link is navigation only; backend role checks remain the
  authorization boundary. Registration remains attendee-only. Do not expose
  bootstrap credentials, tokens, private user data, or fabricated booking
  success.
- **Dependencies:** P5 routes/forms and P6 security controls are present in the
  current branch. P6-02 audit/PostgreSQL gates remain blocked externally but do
  not affect this frontend contract slice. Real/demo event seeding and the
  past-event photo gallery are explicitly deferred to the next card.

#### Execution plan and rationale (2026-12-12; before P6-03 code changes)

- **Scope:** improve the public landing/discovery, login/register pages,
  navigation, admin entry, event management date entry/display, booking
  history timestamps, and footer. Use a single explicit `Asia/Kolkata`
  timezone for event entry, event presentation, history presentation, and
  date-filter boundaries. Keep persisted/API instants in UTC and prices in
  exact INR decimal strings. The user explicitly superseded the older
  browser-local presentation decision; record that change in ADR-002, product
  scope, and the domain LLD before changing behavior.
- **Exclusions:** no payment integration, official ticket issuance, account
  recovery, self-service admin registration, event-image database field,
  real/past event seed data, or photo gallery in this card. These require no
  new API contract here and belong to a separate following content card.
- **Acceptance:** (1) anonymous navigation has visually distinct Sign in,
  Create account, and Admin portal actions at desktop/mobile widths. (2)
  Admin portal enters the existing protected route; after a valid ADMIN login,
  the browser opens `/admin/events`; attendee login still opens discovery.
  (3) the admin page shows event name, date/time in IST, available inventory,
  and INR price, and can open Create event with an INR price field. (4) login
  and registration retain runtime/API validation, loading/error feedback,
  accessible labels, and session semantics while receiving a cohesive visual
  redesign. (5) event, admin, and booking-history timestamps render with the
  `Asia/Kolkata` time zone; filter date boundaries and admin `datetime-local`
  inputs mean IST calendar time regardless of the viewer's OS zone. (6) the
  footer has useful navigation/brand content and states “All times IST
  (UTC+05:30) · Prices INR”, with no browser-local-time claim. (7) loading,
  empty, error/retry, success, unauthorized, and sold-out states remain
  accessible and truthful. (8) reduced-motion and narrow viewport layouts
  remain usable.
- **Architecture/data flow:** React routes -> existing API clients -> current
  Nest auth/events/bookings APIs -> PostgreSQL. No data contract changes. A
  small timezone utility converts validated IST wall-clock/date inputs to UTC
  instants at the UI boundary; the server continues validating and storing
  explicit UTC instants. Formatter instances explicitly use
  `timeZone: 'Asia/Kolkata'`.
- **Security review:** protected assets are admin capabilities, attendee
  credentials/sessions, booking records, and ticket inventory. Entry points
  are public auth/discovery routes and `/admin/events`. Threats include
  confusing public users into believing they have admin access, accidental
  privilege claims, lost credentials on visual refactor, unsafe event text,
  stale session data, incorrect timezone conversion, and false success. Keep
  backend guards/DTOs unchanged, use the current session token only, render
  server strings as text, keep explicit API error states, and test conversion
  across browser time zones.
- **Tests/TDD:** add focused failing tests first for prominent links/admin
  redirect, fixed-zone rendering/filter boundaries, and admin date conversion;
  run them against the current implementation for behavioral Red, implement,
  rerun the same tests for Green, then refactor. Verify event create route/API
  tests including price shape, plus frontend suite, lint, typecheck/build, and
  `git diff --check`. No browser automation tool is available in this session;
  do not claim a real browser/device visual review. No PostgreSQL claim is
  made for the admin form/API mocks.
- **Affected files/layers:** frontend `AppNavigation`, `AuthPage`,
  `EventDiscoveryPage`, `AdminEventsPage`, `MyBookingsPage`, `EventForm`,
  timezone/date utility and tests; ADR-002, product scope, domain LLD, learning
  note, implementation plan/current status. Backend event/auth contracts and
  schema/migrations are not changed in this slice.
- **Alternatives/trade-offs:** retain browser-local time (rejected by the
  owner's latest direction); adding venue-specific timezones is broader than
  the current one-country UI and is not needed for the explicit India-only
  display requirement. Keep one shared login form instead of a second admin
  authentication path; the Admin portal link improves discovery without
  changing authorization. Use existing API operations rather than adding a
  parallel admin mock flow.
- **Risks/rollback:** DST does not affect Asia/Kolkata currently, but conversion
  must use an explicit fixed `+05:30` offset and strict calendar validation.
  Revert timezone utility/formatter setting and ADR update to restore the old
  browser-local policy; no data migration is needed because UTC instants do not
  change. Visual components can be reverted independently without touching
  stored events or sessions.
- **Documentation:** explain why IST is fixed, how form/filter values map to
  UTC, the distinction between Admin portal visibility and server permission,
  and how to verify create-event/INR. Add beginner examples and practice
  questions to the selected learning note before calling the card complete.
- **Security review evidence:** Admin navigation remains public, while the
  existing `/admin/events` API calls use the current bearer token and server
  role guard (verified in HTTP tests); attendee registration remains the only
  public registration role. UI strings render as text, price remains an INR
  decimal string, and no credential/session persistence was added. Request
  limits and backend DTO bounds are unchanged. No new persistence or
  transaction behavior is claimed. Manual keyboard/contrast/reflow review is
  still open, so this card is not marked Verified.
- **Changed files:** `frontend/src/india-time.ts`, `AppFooter.tsx`,
  `AppNavigation.tsx`, auth page/forms/password field, event discovery/admin
  pages and form/date-range utility, booking history page, their focused tests,
  `frontend/src/index.css`, ADR-002, product scope, domain LLD, this plan,
  `docs/learning/09-india-time-and-admin-entry.md`, and current status.
- **TDD evidence:** Before production edits, ran
  `TZ=UTC pnpm --filter frontend exec vitest run src/App.test.tsx src/events/date-range.test.ts src/events/EventForm.test.tsx src/events/AdminEventsPage.test.tsx src/bookings/MyBookingsPage.test.tsx`.
  Red was behavioral: 8 expected behaviors failed, including browser-local
  event time, missing entry links/redirect, browser-local date bounds, and
  form conversion. After implementation and assertion refinement, the same
  focused tests passed: 5 files, 45 tests. The intermediate correction of
  duplicate header/footer link queries and the invalid-calendar error is part
  of test refinement, not claimed as a separate production behavior cycle.
- **Verification:** the focused test command above (with `--reporter=dot`)
  passed 5 files/45 tests under `TZ=UTC`; `pnpm --filter frontend test -- --reporter=dot`
  passed 18 files/86 tests; `pnpm --filter frontend typecheck`,
  `pnpm --filter frontend lint`, and `pnpm --filter frontend build` passed.
  `pnpm --filter backend exec vitest run --config ./vitest.config.e2e.ts test/events.e2e-spec.ts`
  passed 1 file/17 tests, including admin create, attendee denial, and exact
  decimal-string price behavior through the HTTP test boundary. It uses an
  in-memory persistence double; PostgreSQL create persistence was not verified.
  No manual browser/device review was available. Red-Green commit chronology is
  being recorded in separate commits; this worktree is not pushed.

### P6-04 — Curated event listings and past-event gallery

- **Status:** Not started
- **Outcome:** prevent an empty discovery page and give attendees a concrete,
  visually rich catalog across event categories.
- **Scope:** add 5–8 accurately sourced events taking place in India to the
  existing event catalog and a separate past-event showcase with licensed,
  attributed photographs. Preserve the current API schema and booking flow.
- **Product truth:** event names/dates/venues must match primary or reliable
  sources. Because this platform is not an organizer/ticket-provider API, any
  seeded inventory and INR price are clearly labeled as demonstration
  reservations and are not represented as official event tickets or live
  organizer availability. Past gallery cards are informational and never
  bookable.
- **Dependencies/decision:** validate event facts and image licenses before
  adding assets; use the existing category allowlist. No payment integration,
  external booking, or fabricated social proof. The content can be local seed
  data only if it is safe, repeatable, and does not run automatically against
  production.
- **Verification:** tests for catalog parsing/seed repeatability and correct
  public listing/category/date/price presentation; verify image attribution and
  exact event source links. A live PostgreSQL run remains required to claim
  seeded persistence; do not claim live inventory or official ticketing.

### P7-01 — Deployment and live operations

- **Status:** Not started
- **Scope decision:** deployment is optional in the PDF; the user has asked to
  include a deployment phase. Hosting and actual public release remain undecided.
- **Outcome:** safely expose the verified product and operate it responsibly.
- **UI:** production frontend uses HTTPS, correct API origin, no development
  banner, dead links, test fixture data or debug controls.
- **API/data:** production API, managed PostgreSQL, controlled migration job,
  runtime least-privilege role, liveness/readiness, graceful shutdown and
  bounded resource use.
- **Security:** TLS, managed secrets, strict CORS/proxy trust, shared rate-limit
  store for replicas, headers/CSP, backups, monitoring/alerts, incident and
  credential rotation runbooks. Confirm data region/privacy requirements for
  intended users before choosing a host.
- **Verification/done:** deploy from a clean commit; smoke-test real public
  flows; verify logs contain no secrets; execute restore drill and document
  achieved recovery evidence; rollback/migration procedure rehearsed.

### P8-01 — Assessment handover and evidence

- **Status:** Not started
- **Outcome:** reviewer can reproduce, inspect, and understand the real project.
- **UI:** capture genuine screenshots only after verified feature completion.
- **API/data:** document setup, env variables by name (never values), migrations,
  seed/admin procedure, and exact test commands/results.
- **Security/integrity:** truthful My AI Usage, original unedited session
  exports, correct co-author trailers, fresh repository/first-commit timing;
  no fabricated reports or history.
- **Verification/done:** clean clone follows README; full suite report matches
  actual run; repository link or verified Git bundle is available.

## 6. Suggested first implementation slice

Start with **Milestone 0's focused domain LLD, then Milestone 1's smallest
PostgreSQL/Prisma foundation**. This is a useful starting point because the
API needs persistent users/events/bookings, and later auth/booking correctness
depends on a real database boundary. It does not require resolving the public
event-read decision yet.

First slice acceptance criteria:

1. Record initial data model and constraints for `User`, `Event`, and
   `Booking`, including money precision, UTC timestamps, event-code uniqueness,
   booking-history preservation, and inventory invariants.
2. Add a PostgreSQL integration-test setup that uses an explicitly isolated
   test database and cannot silently point at a non-test database.
3. Configure Prisma schema/migrations and a NestJS database lifecycle
   provider; do not add auth or booking routes in this slice.
4. Add a database readiness signal separate from process liveness and test
   failure behavior without returning secrets.
5. Add a meaningful failing integration test first; implement only what is
   required to pass it, then refactor.
6. Document the concepts, request/configuration flow, alternatives, risks,
   commands/results, and interview explanation in the relevant learning/LLD
   note.

Do not run destructive database commands until the target is confirmed as the
isolated test database. Do not install/approve dependencies or alter migrations
without explaining the need and reviewing the impact.

## 7. Per-slice definition of done

- The slice is on its own correctly based branch, or on an owner-approved
  phase branch whose cards are executed serially; no unrelated phase is mixed
  into it.
- A pre-implementation plan and rationale were saved in its card and shown
  before coding; material design decisions are linked to an LLD/ADR.
- Acceptance criteria and affected requirements are linked.
- Relevant product decisions are recorded; unresolved decisions are listed.
- Code follows the application/domain/infrastructure boundaries without
  speculative abstractions.
- Behavior has test-first evidence at the right boundary; database/concurrency
  claims have PostgreSQL evidence.
- Security/reliability controls are marked implemented+verified, open, or not
  applicable with a reason.
- Relevant docs, API contract, UML, README, status, and setup instructions
  match the implementation.
- Focused tests/lint/typecheck/build were run as applicable; exact commands and
  results are reported. Unrun checks are not presented as passed.
- Changed files and full worktree state were reviewed. No commit/push occurs
  without an explicit user request.

## 8. Delivery tracking

Use [current status](current-status.md) for completed evidence and next work;
use [assessment traceability](../requirements/assessment-traceability.md) for
assessment coverage; use the [security readiness audit](../security/security-readiness-audit.md)
for control status. This plan is not a test report or implementation claim.

## 9. External quality references

- [OWASP Application Security Verification Standard (ASVS)](https://asvs.owasp.org/)
  provides testable requirements for web applications and services. Its
  current stable release is 5.0.0; this plan selects Level 2 as the proposed
  release verification baseline, subject to scope review and documented
  exceptions.
- [OWASP Top 10:2025](https://top10.owasp.org/) is an awareness and threat-review
  input, not a complete security test plan or certification.
- [W3C WCAG 2.2](https://www.w3.org/TR/WCAG22/) is the proposed accessibility
  target at Level AA for user-facing flows. Report evaluated pages, methods,
  known exceptions, and results; do not claim conformance without a complete
  conformance evaluation.
