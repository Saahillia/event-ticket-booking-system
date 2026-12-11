# Assessment and repository audit

**Reviewed:** 2026-12-11
**Scope:** The supplied assessment PDF and all non-generated, non-secret
project files visible in this checkout. The PDF is intentionally git-ignored;
its durable requirements are summarized in
[assessment traceability](../requirements/assessment-traceability.md).
**Verification level:** Static inspection only. No tests, builds, lint, type
checks, database operations, or UI interaction were run for this audit.

## Executive result

The repository is a documented project foundation, not a completed booking
system. The core assessment requirements are mostly represented in planning
documents, but the API and SPA currently contain only health/foundation screens.
No event, authentication, persistence, or booking product flow is implemented.
The current implementation status is recorded below so future contributors do
not mistake the planned architecture for delivered behavior.

## PDF requirement status

“Implemented” means there is inspectable working product behavior in this
checkout. Documentation of a target design alone is “documented/planned.”

| PDF area / requirement | Status | Repository evidence and gap |
|---|---|---|
| Objective: full-stack event booking with API, database, frontend, tests, modern workflow | Partial | Separate NestJS and React foundations exist; no product use case or database-backed API exists. |
| Allowed backend technology and persistent database | Partial | Node/TypeScript/NestJS, PostgreSQL, Prisma are selected; no Prisma schema, migration, client wiring, or normal API database access exists. |
| Register and log in; token authentication | Not implemented | No auth module, user model, password hashing, token issuance/verification, or auth UI. |
| Admin-only create/update/delete event | Not implemented | No event routes, event model, role guard, or admin UI. |
| Upcoming event listing and search by name, venue, category, dates, price | Not implemented | No event API, filters, pagination, or discovery UI. Public versus protected read access remains an explicit decision because the PDF labels event routes “Protected” while not specifying read authorization separately. |
| Event ID/code/name/venue/category/date-time/price/inventory; unique event code | Not implemented | Fields and uniqueness are described conceptually only; no persistence constraint or endpoint behavior. |
| Book tickets; admin adds seats | Not implemented | No booking or inventory API and no authorization. |
| User booking list and owner cancellation before start, once only | Not implemented | No booking data/state transition or UI. |
| Ticket input whole number >= 1, <= inventory; rejected operation leaves inventory unchanged | Not implemented | No domain or database behavior. |
| Reject booking after event start | Not implemented | No time-aware use case or clock boundary. |
| Store booking user/event/count/booking time/status and price-time total | Not implemented | Conceptual model mentions price snapshots, but no schema or behavior. |
| Concurrent bookings never oversell; cancellation returns inventory exactly once | Not implemented | Transaction design is planned; no PostgreSQL-backed tests or transaction implementation. |
| React SPA using HTML5, CSS3, Tailwind, React | Partial | React/Vite/Tailwind starter screen exists. No functional SPA routes or booking workflow. |
| Registration/login, event dashboard/search, booking controls, My Bookings/cancel, admin forms | Not implemented | `frontend/src/App.tsx` is a static foundation/coming-soon screen. |
| Responsive, visually appealing, clear UX | Partial | Basic responsive Tailwind classes appear on the placeholder. Product accessibility/responsive behavior has not been reviewed or verified. |
| TDD with Red-Green-Refactor, especially backend | Partial / unverified | Starter unit and HTTP health tests exist. No feature behavior tests. Git worktree has no tracked project files in the inspected status, so a Red-Green-Refactor commit history is not evidenced here. Do not claim the required history until genuine commits demonstrate it. |
| High meaningful test coverage | Not met yet | Tests cover only health response and basic frontend placeholder rendering; no business, PostgreSQL, concurrency, or user-journey tests. No coverage check was run. |
| Clean/maintainable code and documentation | Foundation present | Architecture, learning, security, status, and workflow docs are substantial. Product code is too small to assess maintainability beyond the starter boundary. |
| Frequent descriptive commits | Unverified | No project history was established by this static review; current files appear untracked. Never fabricate history. |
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
| Backend | `backend/src/main.ts`, `app.module.ts`, `app.controller.ts`, `app.service.ts` | NestJS Express application, `/api` prefix, global DTO validation pipe configuration, configured CORS origin, and process health route. No domain module or persistence boundary. |
| Backend tests | controller spec and one health e2e spec | Useful smoke coverage only. E2E test creates the Nest app but does not exercise a real database. |
| Frontend | `frontend/src/App.tsx`, `main.tsx`, CSS, Vite config | One responsive placeholder screen and one rendering test; no router, API client, feature modules, auth/session behavior, or forms. |
| Database/local services | `docker-compose.yml`, environment templates | Local PostgreSQL service is described. Prisma dependencies exist, but no schema/config/migrations in repository file list. Do not expose local default credentials or use Compose unchanged in production. |
| Architecture and requirements | `docs/architecture`, `docs/requirements`, ADR | Useful conceptual architecture and requirements. Diagrams are labeled as target/conceptual in places; keep this distinction as implementation evolves. |
| Security/process docs | `docs/security`, `AGENTS.md`, `.github/copilot-instructions.md` | Strong baseline and AI/developer guidance are present. Operational controls remain design requirements, not implemented controls. |
| Learning and roadmap | `docs/learning`, `docs/development/roadmap.md` | Beginner-first learning workflow and milestones are documented. Ensure learner explanations do not become a reason to misreport unverified behavior. |

## Architecture and design assessment

The detailed security control inventory is in the
[security readiness audit](../security/security-readiness-audit.md). In brief,
JWT, authentication, password hashing, authorization, and rate limiting are
not implemented; the current API only has a health route.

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

1. Resolve whether event listing/search are public or authenticated, since the
   assessment's “Protected” heading is ambiguous. Preserve this as a recorded
   decision before implementing those routes.
2. Choose event-code normalization and case sensitivity, pagination contract,
   event category policy, event timezone entry/display behavior, and precise
   event delete/archive semantics. Existing product docs identify these as
   open or planned.
3. Choose token storage, CSRF posture if cookies are used, logout/revocation,
   admin bootstrap, and rate-limit policy before authentication is exposed.
4. Specify transaction/locking strategy and database constraints in a booking
   LLD before implementation. Prove oversell and one-time restoration behavior
   with real PostgreSQL integration tests.
5. Define operational boundaries before deployment: readiness versus
   liveness, migration release step, least-privilege database roles, backup and
   restore, TLS, CORS/security headers, and secret management.

### Prioritized recommendations

**P0 — before feature implementation:** resolve assessment/product conflicts;
keep the requirement/status matrix current; write the event/booking persistence
LLD; decide admin provisioning and auth storage; specify event deletion/history,
time-zone, event code, and public-read behavior. Establish a test-first vertical
slice with a real failing test and appropriate PostgreSQL test boundary.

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
support the claim. Record exact test commands/results in the test report or
relevant status document; this audit itself does not certify behavior. Keep the
PDF-derived requirements in sync with any approved scope decision and never
replace missing AI exports with reconstructed text.
