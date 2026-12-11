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

- **Strict sequence:** keep exactly one phase active at a time and work its
  cards sequentially. Do not begin a dependent later phase until the current
  phase's applicable acceptance gate is closed with evidence. A blocker stops
  dependent work; unrelated blockers may be deferred only with the reason and
  user approval recorded.
- **Branch before work:** create and check out a fresh branch for every phase
  or independent feature before editing. Keep one phase/feature per branch.
  Use the latest approved integration branch (normally `main`) unless an
  explicitly approved prerequisite branch is needed. If existing changes
  cannot be isolated safely, stop and ask; never silently carry, stash, or
  discard them.
- **Evidence over assumptions:** label assessment requirements, approved
  decisions, recommendations, planned work, implementation, and verification
  separately. Cite the source or inspectable evidence. Mark unknown or
  conflicting behavior **Blocked**; do not invent specifics.
- **Why:** overlapping phases create conflicting API/domain assumptions, stale
  status, mixed branches, and unsupported claims. Serial phase gates keep work
  tied to one approved scope and make review and verification traceable.
- Deliver small vertical slices that can be reviewed, tested, and explained.
- Before starting a new phase or implementation card, enter Plan Mode (or use a
  written equivalent if the tool lacks it), save the actual execution plan and
  rationale in that card, and present the plan before editing implementation.
- A phase is not ready to start until dependencies, acceptance criteria,
  architecture/data/API decisions, UI states, security review, test boundaries,
  documentation, and risks have been planned. A card with a material unresolved
  decision is blocked until the decision is recorded.
- Give every feature or independently reviewable change slice its own branch;
  never mix a second feature into that branch or implement feature work on
  `main`. Use a clear name such as `feature/<short-name>` and preserve existing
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

| Decision | Current proposal | When needed |
|---|---|---|
| Event list/search access | Product scope proposes public browsing; assessment labels event routes “Protected.” Keep reads public only after explicitly recording the resolution. | Before event read routes. |
| Browser authentication | Short-lived JWT bearer token held only in application memory; no refresh token in the first release. A reload may require sign-in again. This avoids persistent browser token storage but has a usability trade-off. | Before auth UI/session code. |
| JWT contract | Define only required claims, issuer, audience, expiry, signing-key configuration, startup validation, rotation, and logout/revocation behavior. Never use a committed secret or frontend secret. | Before token issuance/verification. |
| Admin provisioning | Controlled one-time seed/CLI/operational flow; public registration always creates attendee role. Do not put a bootstrap password in source or sample files. | Before seed/admin access. |
| Event code | Proposed trim + uppercase normalization and case-insensitive uniqueness. | Before event schema/API. |
| Event date/time | Accept an ISO-8601 timestamp with an explicit offset, normalize to UTC for storage, display in the user's locale. | Before event forms/API. |
| Event categories | PDF examples include concert, conference, sports, and theatre; decide whether v1 uses a fixed list or admin-configurable values. Do not invent categories. | Before event schema/form/search. |
| Account fields/API payloads | PDF requires registration/login but does not define exact DTO field names, response shape, or validation limits. Specify email/user identifier and password fields, normalization, and response contract in the API LLD. | Before auth API/UI. |
| Price/currency | PDF requires ticket price and booking total but does not define currency or decimal scale. Select and document both before schema/forms; never use floating point. | Before event/booking schema/UI. |
| Search semantics | Define partial/exact matching, case handling, date-range inclusivity, combined-filter behavior, sort order, and pagination contract. | Before search API/UI. |
| HTTP error contract | PDF requires clear errors but does not prescribe status/body formats. Document validation, authentication, authorization, duplicate, not-found, inventory-conflict, and rate-limit responses. | Before API implementation. |
| Event removal | Preserve historical bookings; archive/unlist an event when referenced by bookings. | Before delete endpoint/schema constraints. |
| Inventory model | Keep available inventory as a nonnegative integer; adding seats increases it. Decide whether a separate total capacity is needed before schema. | Before event/booking schema. |
| Rate limiting | Route-specific configurable limits. Local single-process development may use in-memory storage; use shared storage before multi-instance deployment. Choose values from threat/traffic needs and verify 429 behavior. | Before exposing public endpoints; shared store before replicas. |
| Pagination/search bounds | Use bounded pagination and filter lengths/ranges; select defaults and maximums in the API contract, then tune from realistic usage. | Before event listing/search. |
| Production target | Assessment permits deployment as optional. Decide hosting and production scope before creating deployment infrastructure; if public, all release gates apply. | Before deployment exposure. |

The event read-access ambiguity is already called out in
[assessment traceability](../requirements/assessment-traceability.md). Do not
implement those reads until the decision is recorded.

## 4. Milestones and acceptance gates

### Current phase status snapshot

Snapshot date: **2026-12-11**. This is based on repository inspection, not a
test run. “Partial” means foundation or documentation exists but the phase's
product acceptance criteria are not satisfied.

| Phase | Current status | Evidence / remaining work |
|---|---|---|
| 0. Product, repository, and design readiness | **Verified** | Assessment/scope/HLD/security docs and workspace exist. Open decisions resolved in ADR-002; Domain LLD & API specs created in `docs/architecture/domain-low-level-design.md`; pnpm workspace build approvals configured. |
| 1. Persistence and test foundation | **In progress** | Prisma schema created for `User`, `Event`, `Booking`; NestJS `PrismaService` lifecycle and separate liveness (`/api/health`) and readiness (`/api/health/ready`) routes implemented and tested. Remaining: run migrations and PostgreSQL integration tests. |
| 2. Authentication, identity, and abuse controls | **Blocked** | Auth-related changes exist in the uncommitted worktree but are not accepted as verified. P2-01 is paused because its P1-01 dependency remains open; preserve the files and do not continue Phase 2 in parallel. |
| 3. Events API and discovery | **Not started** | No event routes, persistence, search, or event UI. |
| 4. Booking transaction and attendee booking | **Not started** | No booking routes, transaction, price snapshot, owner cancellation, or concurrency evidence. |
| 5. Frontend journeys and accessibility | **Partial foundation only** | Static React/Tailwind starter screen and render test exist; no functional routes or user journeys. |
| 6. Hardening, CI, and release readiness | **Partial documentation only** | Security baseline, audit, and AI/developer rules exist; application controls, CI, scans, and operational runbooks are not implemented. |
| 7. Deployment and live operations | **Not started** | No deployment configuration, production environment, live URL, operational monitoring, or restore drill is documented. Deployment is optional in the assessment. |
| 8. Assessment submission | **Not started** | No verified final screenshots, final test report, original prompt exports folder, or verified bundle is documented. |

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

| Assessment PDF requirement | Board work item(s) | Coverage note |
|---|---|---|
| Objective: design/build/test full-stack event ticket booking system; API, database, frontend, testing, AI-supported workflow | P0-01 through P8-01 | Full delivery; AI transparency and integrity are in P8-01 and repository rules. |
| Allowed Node.js/TypeScript + Express/NestJS and persistent database; React SPA with HTML5, CSS3, Tailwind | P0-02, P0-03, P1-01, P5-01 | Existing accepted stack is retained. In-memory database is never the application persistence. |
| `POST /api/auth/register`, `POST /api/auth/login`, token authentication | P2-01 | Exact assessment routes; password hashing and hardening are project security requirements. |
| `POST /api/events` admin create; `GET /api/events` upcoming; `GET /api/events/search` filters; `PUT /api/events/:id`; `DELETE /api/events/:id`; `POST /api/events/:id/add-seats` admin | P3-01, P3-02 | Delete behavior must preserve history per product decision; list/search access ambiguity stays blocked until decided. |
| `POST /api/events/:id/book` with `{ "tickets": number }` | P4-01 | Server-authenticated attendee; inventory decreases only on success. |
| `GET /api/bookings/me`; `POST /api/bookings/:id/cancel` owner only | P4-02 | Must not return another user's bookings; cancellation before start and once only. |
| Event ID, unique event code, name, venue, category, date/time, price, available seats | P0-03, P1-01, P3-01 | Exact required information; normalization and schema representation are decisions to record, not guessed. |
| Unique event code on create/update; positive whole ticket count; no oversell; no past-event booking; booking record and status; owner/pre-start/one-time cancellation with ticket restoration | P3-01, P4-01, P4-02 | PostgreSQL-backed tests prove persistence/transaction/concurrency behavior. |
| Registration/login forms, upcoming-events dashboard, search/filter, book/count and sold-out/started disabled state, My Bookings/cancel, admin event and seat forms | P2-01, P3-01, P3-02, P4-01, P4-02, P5-01 through P5-03 | Every control must perform its named behavior; no decorative fake actions or fake success. |
| Visually appealing, responsive SPA | P5-01 through P6-03 | WCAG 2.2 AA is an additional proposed quality target, not a PDF feature requirement. |
| TDD with Red-Green-Refactor, meaningful/high-coverage testing, clean/readable/maintainable code, SOLID, docs/comments/naming | Every implementation card; P6-02 | Commit/test evidence is required; do not fabricate history or coverage. |
| Frequent descriptive Git commits and AI co-author trailer on each AI-assisted commit | P0-02, P8-01 and `AGENTS.md` Git rules | One feature per branch is the user's additional workflow rule. Commit/push still requires explicit request. |
| README project/setup/screenshots/My AI Usage; actual test report; original AI exports in root `prompts/` | P8-01 | Do not create screenshots/reports/exports until genuine and verified. |
| Fresh repository, first commit after receipt, no reused assessment project; no plagiarism | P0-02, P8-01 | Verify against receipt and Git history; do not rewrite dates/history. |
| Optional deployed live link | P7-01 | Optional in assessment; if selected, production security/reliability gates are mandatory. |
| Payments, assigned seats, waitlists, messaging, imports, multi-tenancy, analytics | Excluded from all first-release cards | Remain out of scope unless separately approved. |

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

**Work:** admin create/update/archive and add inventory; event list/search by
name, venue, category, date range, and price; bounded pagination; safe event
response DTOs; attendee event browsing and admin event forms.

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

Each card owns one reviewable feature/change and one branch. Derive a unique
branch name from its ID, for example `feature/p1-01-prisma-persistence` or
`docs/p0-03-api-design`; no two cards share a feature branch. The status shown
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

- **Status:** [x] Verified / Completed
- **Outcome:** a contributor can safely install, configure, run, test, and
  understand both applications from a clean checkout.
- **UI:** no product UI; developer commands and environment setup are the
  interface.
- **API/data:** verify workspace scripts, environment validation, local
  PostgreSQL startup, migrations, and reset instructions as those features
  arrive.
- **Security:** keep environment files ignored, placeholders non-secret, local
  DB defaults local-only; scan changes before staging.
- **Verification/done:** [x] clean-clone setup works; lint/typecheck/build/test
  scripts are accurate; Prisma build approvals configured in `pnpm-workspace.yaml`.
- **Current gaps:** CI workflows and automated secret/dependency checks are
  absent; all current project files appear untracked; `origin` is configured,
  but implementation feature branches have not been started.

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

- **Status:** In progress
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

- **Status:** Blocked
- **Block reason:** P1-01 remains active; migration and PostgreSQL-backed
  integration verification are still open. Existing uncommitted P2-01 files
  are preserved but are not accepted as verified implementation. Do not
  continue this card until Phase 1 closes and a fresh P2 feature branch is
  created from the approved base with its dependency available.
- **Execution plan and rationale:**
  - **Selected requirements & decisions:** ADR-002 decisions 2 & 3 (in-memory JWT bearer access tokens, Argon2id password hashing, public registration strictly defaulting to `ATTENDEE` role with role injection prevention, and secure JWT claims).
  - **Planned files and sequence:**
    1. `backend/src/users/` (User repository/service for database lookup and creation).
    2. `backend/src/auth/` (Auth service, DTOs with `class-validator`, controller with `/api/auth/register` and `/api/auth/login`, `JwtStrategy`, `JwtAuthGuard`, and `RolesGuard`).
    3. Unit tests (`auth.service.spec.ts`) and E2E tests (`auth.e2e-spec.ts`).
  - **UI/API/data flow:** Client sends credentials $\to$ DTO validation $\to$ Auth service checks email uniqueness / verifies password hash via Argon2id $\to$ Issue signed JWT $\to$ Return token and safe user DTO.
  - **Security controls:** Argon2id password hashing; generic login failure response (`401 Unauthorized`) preventing user enumeration; DTO allowlisting (`whitelist: true`, `forbidNonWhitelisted: true`) stripping any client-supplied `role`; JWT signature, issuer, audience, and expiry validation.
  - **Alternatives & trade-offs:** Storing tokens in `localStorage` vs. in-memory state. In-memory state is selected to prevent token theft via XSS, accepting the trade-off that full page reloads require sign-in.
  - **Verification plan:** Automated unit and HTTP/E2E tests covering valid registration, duplicate email conflict (`409`), valid login, invalid credentials (`401`), privilege escalation prevention, and missing/invalid/expired token guards.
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
- **Verification/done:** [x] positive/negative API tests for duplicate email,
  invalid credentials, privilege escalation, expired/tampered/wrong-audience
  tokens, unauthenticated route, wrong role, safe response/log fields implemented (`auth.service.spec.ts`, `auth-guards.spec.ts`, `auth.e2e-spec.ts`); [x] Argon2id password hashing and generic login error handling implemented; [x] Safe user DTO and role guards implemented; [x] Admin seed script (`backend/prisma/seed.ts`) created; UI tests
  for labels, validation, and errors will be added with Milestone 5.
- **Depends on:** P1-01 and auth decisions in P0-01.

### P2-02 — Route-specific rate limiting and input-abuse boundaries

- **Status:** Not started
- **Outcome:** reduce brute force and resource-exhaustion risk without
  arbitrarily locking out legitimate users.
- **UI:** show a clear retry message on 429 without losing safe form input.
- **API:** per-route policies for registration, login, search, booking, and
  other expensive/public actions; response includes 429 and Retry-After.
- **Data/operations:** local single-process limiter may be in-memory; select a
  shared store before multiple production instances. Define trusted-proxy/IP
  handling before using client IP for keys.
- **Security:** avoid account-existence leaks and trivial account-lockout
  denial-of-service; bound body size, pagination and query complexity.
- **Verification/done:** deterministic tests prove limits, window reset,
  response headers, and trusted proxy behavior; multi-instance claim is made
  only after shared-store tests.
- **Depends on:** P0-01; must be in place before public exposure.

### P3-01 — Administrator event management

- **Status:** Not started
- **Outcome:** admins create, update, archive, and add inventory to event
  listings.
- **UI:** admin event list/table or responsive cards; create/edit form for code,
  name, venue, category, event date/time with offset, price and inventory;
  explicit validation and duplicate-code conflict; add-inventory form; archive
  confirmation that explains historical bookings are preserved. Attendee UI
  must not receive admin controls as authorization.
- **API:** `POST /api/events`, `PUT /api/events/:id`, `DELETE /api/events/:id`,
  `POST /api/events/:id/add-seats` with the assessment's `{ "seats": number }`
  request; admin checks on every mutation. Create/update DTOs use the agreed
  event fields and are specified in the API contract.
- **Data:** unique normalized event code; nonnegative inventory; fixed-precision
  money; UTC instant; archive/delete policy preserving referenced bookings.
- **Security:** DTO allowlists/bounds, role guard, no client-supplied audit/user
  identity, safe conflict/not-found errors, parameterized persistence.
- **Verification/done:** API tests cover valid/invalid inputs, duplicates on
  create/update, wrong role, archive history; DB tests prove unique/check/FK
  constraints; admin UI tests cover form/error/confirm flows.
- **Depends on:** P1-01, P2-01, P0-01 decisions.

### P3-02 — Event discovery and search

- **Status:** Not started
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

- **Status:** Not started
- **Outcome:** authenticated attendee reserves available tickets exactly once
  without overselling.
- **UI:** book action opens/contains a ticket-count control, shows current
  price/total before submit, disables booking for sold-out/already-started
  events with a clear explanation, then shows the confirmed result or a
  recoverable conflict; UI availability is convenience only.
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
  booking-time price. Unit mocks alone cannot satisfy this card.
- **Depends on:** P1-01, P2-01, P0-03 LLD.

### P4-02 — My Bookings and one-time cancellation

- **Status:** Not started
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

### P5-01 — Frontend routing, API client, and session integration

- **Status:** Partial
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

### P5-02 — Attendee user journeys

- **Status:** Not started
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

### P5-03 — Administrator user journeys

- **Status:** Not started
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

### P6-01 — Application security hardening

- **Status:** Partial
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

### P6-02 — CI, test strategy, and supply-chain checks

- **Status:** Not started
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

### P6-03 — Accessibility, compatibility, and performance review

- **Status:** Not started
- **Outcome:** reliable, understandable use across supported devices and
  assistive technology.
- **UI:** target WCAG 2.2 AA for user-facing flows; keyboard/focus, labels,
  contrast, zoom/reflow, error announcements, touch target and screen-reader
  review; responsive design at agreed viewport sizes.
- **API/data:** bound/paginate collection queries; profile realistic search
  queries and indexes; set numeric latency/capacity targets only after usage
  assumptions are documented.
- **Security:** avoid accessibility controls that reveal private data; preserve
  safe error content and session boundaries.
- **Verification/done:** automated checks plus manual keyboard/screen-reader
  review; report pages/viewports/tools and known limitations; no claim of full
  standards conformance from an automated scan alone.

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

- The slice is on its own correctly based branch; no unrelated feature is
  mixed into it.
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
