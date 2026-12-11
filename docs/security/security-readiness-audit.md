# Security and implementation readiness audit

**Reviewed:** 2026-12-11
**Method:** Static inspection plus Phase 2, P3-01, P3-02, and P4-01 unit,
mocked HTTP/UI, rate-limit E2E, lint, typecheck, build, and PostgreSQL
integration results recorded in the
[implementation plan](../development/implementation-plan.md). No dependency
vulnerability scan, penetration test, production operation, or complete
browser user journey was performed.
**Scope:** The local P4 branch is based on verified P3 and contains P3-01 event
mutation APIs and standalone forms, P3-02 public discovery/search, and P4-01
attendee booking API plus reusable booking form/API components. It also
contains P1 persistence and P2 authentication. The P4 form is not mounted
until P5 session/routing integration; P4-02 history/cancellation is blocked
before implementation. The original P1 worktree remains preserved separately.

## Result

The application is **not ready to expose as a usable booking service**. P4-01
adds an attendee-only booking route, a transactionally conditional inventory
decrement, an exact booking-price snapshot, and a dedicated write limit.
HTTP and PostgreSQL tests verify authorization, input bounds, conflict
responses, rollback, and concurrent non-overselling. The reusable booking
form/API components are tested but not mounted; P5 owns session and route
integration. P4-02 booking history and cancellation are blocked on API
decisions and remain unimplemented. The in-memory limiter is single-process
only; production controls and complete browser journeys remain open.

Use this audit with the [security baseline](security-baseline.md),
[requirements traceability](../requirements/assessment-traceability.md), and
[project audit](../development/project-audit.md). Update statuses only when
implementation and appropriate verification exist.

## Control status

| Area | Evidence in this checkout | Status / next work |
|---|---|---|
| Authentication endpoints | `AuthController` exposes registration/login; DTOs reject unknown fields. Unit, mocked HTTP, and four real PostgreSQL auth tests cover persistence, hash verification, safe response shape, and duplicates. | **Implemented and verified at unit, HTTP, UI, and PostgreSQL boundaries.** Booking ownership authorization remains unimplemented. |
| JWT/token verification | HS256; one-hour expiry; fixed issuer/audience; validated 32-byte-minimum `JWT_SECRET`; guard tests reject expired, tampered, wrong-audience, and malformed-claim tokens. Protected event mutation HTTP tests exercise valid admin and invalid-role access. | **Implemented and tested at unit and protected HTTP boundaries.** Key rotation/revocation and booking ownership remain production/product work. |
| Password storage | Argon2id uses OWASP minimum settings (`m=19456 KiB`, `t=2`, `p=1`); unit test verifies hash/verify behavior. Login uses a dummy hash verification for unknown emails. | **Implemented and unit verified.** No production load/capacity test; auth rate limiting is configured separately. |
| Authorization | JWT and role guards protect P3-01 event mutations and the P4-01 booking route; HTTP tests cover anonymous, attendee, and admin booking callers. Booking user ID comes from the verified JWT subject. | **Implemented and HTTP verified for event mutations and attendee booking.** Booking-history ownership and cancellation authorization remain P4-02 work. |
| Registration privilege safety | Registration DTO rejects an extra `role` field; `UsersService.createAttendee` always assigns `ATTENDEE`; admin seed requires explicit credentials with no defaults. | **Implemented and mocked HTTP tested.** Admin seed was not run; its operational flow remains unverified. |
| Token storage and CSRF | ADR-002 selects an in-memory bearer token and no refresh token. P2 includes forms only; P5 owns API/session wiring. | **Decision recorded; integration not implemented.** No cookies are used, so cookie CSRF controls are not applicable; active same-origin XSS remains a bearer-token risk. |
| Rate limiting | `@nestjs/throttler` applies configured auth limits, 30-per-15-minute event-mutation limits, 60-per-15-minute public-read limits, and a separate 10-per-15-minute booking-write limit, keyed by direct peer IP and route. Booking tests verify `429` and `Retry-After`. | **Implemented and HTTP verified for P4-01.** Built-in storage is single-process only; shared storage and trusted proxy configuration remain required before production replicas. |
| Runtime request validation | Global `ValidationPipe` rejects unknown fields; auth, event, and booking DTOs enforce allowlists and bounds. Booking validates event UUID and positive bounded integer ticket count; JSON parser enforces 100 KiB. | **Implemented and HTTP verified for P4-01.** UI checks improve usability but are not relied on as the security boundary. |
| CORS | `main.ts` allows the configured `WEB_ORIGIN` or localhost default; no credentials option is enabled. | **Basic local allowlist only.** Validate production config and exact permitted origins/methods/headers. CORS is not authorization. Revisit if cookie auth is selected. |
| Security headers / CSP | No Helmet/security-header setup found. | **Absent.** Add and test a production-appropriate policy when HTTP app/security configuration is implemented. Avoid unsafe inline-script allowances. |
| HTTPS / proxy configuration | No deployment config or HTTPS enforcement found; the API explicitly disables Express `trust proxy`. | **Not established for deployment.** Require TLS at the edge; configure trust only for known proxies before using forwarded client IPs. Current limiter intentionally keys on the direct peer IP. |
| SQL injection / ORM access | Auth, event, and P4-01 booking operations use Prisma typed queries; the booking conditional update uses generated parameters and adds no raw SQL. | **Parameterized ORM boundary implemented.** Review any future raw SQL and concurrency-critical operations explicitly. |
| Database invariants | P1 schema/migration define foreign keys and CHECK constraints. P4-01 PostgreSQL tests verify booking price snapshots, insufficient-stock preservation, rollback, and concurrent inventory reservation. | **P4-01 booking transaction and no-oversell behavior verified against PostgreSQL.** Cancellation restoration remains P4-02 work. |
| Booking atomicity / oversell | `BookingsService` conditionally decrements inventory and inserts the booking in one interactive Prisma transaction. PostgreSQL integration tests race two requests against inventory 3 and prove only one two-ticket booking succeeds. | **Implemented and PostgreSQL verified for booking.** Atomic one-time cancellation restoration remains unimplemented. |
| Safe response data | P4-01 returns an explicit receipt with booking/event identifiers, event name, count, decimal strings, status, and booking time. HTTP tests assert the exact receipt shape; the frontend validates response fields. | **Booking receipt boundary tested.** P4-02 history/cancellation response contracts remain open. |
| Error handling | P4-01 returns `400` for invalid count, started event, or unrepresentable total; `404` for missing/archived event; and `409` for insufficient inventory. Errors do not expose another user's data. | **P4-01 HTTP and PostgreSQL boundaries tested.** Wrong-owner cancellation response still needs a decision. |
| Logging / request IDs | No structured logger, redaction policy, or correlation ID implementation found. | **Absent.** Add request IDs and safe structured logs before product traffic; redact authorization headers, passwords, secrets, and unnecessary personal data. |
| Health and readiness | `/api/health` reports process status and `/api/health/ready` checks the Prisma provider. Mocked HTTP and PostgreSQL readiness success/failure tests pass on this branch. | **Implemented and verified.** Readiness does not expose connection details. |
| Secrets and local config | `.env` patterns are ignored; placeholder templates exist. Compose has local fallback credentials and maps PostgreSQL port 5432. | **Local-only scaffolding.** Never reuse defaults in deployment. Add production secret manager and network controls. Do not output local `.env` contents during audits. |
| Frontend XSS/session safety | Discovery and booking components render text through React and validate API response shape. The booking API accepts an explicit bearer token; it does not read browser storage. Auth/admin/booking forms remain unrouted. | **P4-01 component/API tests pass.** Continue XSS/session review before P5 mounts booking in the authenticated app. |
| CSRF / CORS consistency | Auth uses bearer tokens in the `Authorization` header; no cookie authentication or browser session wiring exists. | **Cookie CSRF is not applicable to the chosen design.** Reassess if cookie auth is introduced; continue the XSS review before wiring the token into routed browser flows. |
| Abuse limits beyond login | Event mutation and public discovery routes have configurable per-route IP throttling; P4-01 booking writes have an independent configurable 10-per-15-minute limit. JSON bodies are capped at 100 KiB. | **HTTP verified for the local P4-01 booking limit.** Shared storage and trusted proxy configuration remain required before replicas. |
| Audit trail for admin actions | Admin event mutations exist, but no audit log or request-ID logging was added. | **Not implemented.** Decide a minimal, privacy-safe record for event/inventory admin changes if operational accountability needs it; do not log credentials or excess personal data. |
| Data retention/privacy | User and booking persistence models exist and auth stores user records, but no retention policy is implemented. | **Decision needed before production.** Document purpose, access, retention/deletion, and how historical bookings are preserved. |
| CI/dependency/secret scanning | No workflow files under `.github/workflows`; lockfile exists. `pnpm peers check` reports `@nestjs/jwt@11.0.2` declares Nest common support only through v11 while the workspace uses v12. | **Open.** Tests pass, but verify upstream compatibility or update the JWT dependency before production. Add CI and dependency/secret scanning; no package advisory scan was run. |
| Tests | P4-01 checks passed: backend unit (57), HTTP (49), frontend (46), and PostgreSQL integration (20); backend/frontend typechecks and builds passed. Backend lint has two existing warnings in `app.controller.spec.ts`; frontend lint is clean. No full browser booking journey, production rate-limit store, penetration test, or dependency scan was run. | **P4-01 verified at API, PostgreSQL, and component boundaries.** P4-02 and full routed user journeys remain untested. |
| Backups/migrations/operations | No migrations/deployment/runbook or restore evidence. | **Absent.** Controlled migrations, least-privilege roles, backup/restore drill, incident/rotation process, graceful shutdown, and DB timeouts are pre-launch work. |

## Decisions to settle before the affected implementation

These decisions do not all block unrelated foundation work, but each must be
made before implementing the feature that depends on it:

1. **Auth session:** ADR-002 selects a short-lived in-memory bearer access
   token, no refresh token, and a reload requiring sign-in. P5 still needs to
   implement the API/session boundary. Define logout/revocation before
   production.
2. **JWT contract:** issuer, audience, HS256, expiry, and startup secret bounds
   are recorded and implemented. Production key storage/rotation/revocation
   procedures remain open.
3. **Rate-limit operations:** ADR-002 records configurable registration,
   login, event mutation, public event-read, and P4-01 booking-write limits.
   Local IP-based behavior is tested; define trusted proxy handling and
   choose/test shared storage before multi-instance deployment.
4. **Admin bootstrap:** the controlled explicit-environment seed is selected
   and implemented. It has not been run; production credentials and operators
   must be managed outside source control.
5. **Read access:** ADR-002 resolves the assessment's “Protected” label
   ambiguity by making event list/search public and mutations protected.
6. **Persistence rules:** ADR-002 and the domain LLD record event-code
   normalization, money precision, UTC storage, archive behavior, and booking
   transaction rules. P3-01 implements its admin-time entry contract; P3-02
   defines and implements bounded search semantics; the owner-reviewed filter
   disclosure is implemented and P3-02 is verified.
7. **P4-02 API/privacy:** choose a bounded booking-history response contract
   and decide whether a wrong-owner cancellation returns generic `403` or
   privacy-preserving `404`; both choices are recorded in product scope and
   the implementation plan. Do not start P4-02 before the owner decides.
8. **Operational deployment:** choose trusted frontend origins, TLS/proxy
   setup, shared limiter store, runtime/migration DB roles, readiness, backups,
   and deployment secret handling before exposing a production service.

## Recommended implementation order

1. Keep the recorded product decisions and branch-specific verification
   boundaries current.
2. Keep the P1 original worktree preserved; P1 persistence and P2 auth
   verification are carried forward on the verified P3 base; P4-01 is local
   on `feature/phase-4-bookings`.
3. Resolve P4-02 response contracts, then implement booking history and
   cancellation with PostgreSQL transaction tests; keep frontend checks as
   usability only.
4. Add security headers, safe logging, readiness, CI scanning, and deployment
   runbooks as the app approaches public or production use.

## Verification boundary

This is a point-in-time code/evidence inventory. It does not certify
dependency safety, actual environment secrecy, network exposure, or production
configuration. Auth, event mutation behavior, and P4-01 booking correctness
are verified at the boundaries stated above. P4-02 cancellation, shared-store
behavior, full browser journeys, and production deployment are not verified.
Every control should move to “implemented” only after relevant
tests/configuration are inspectable together and the result is recorded.
