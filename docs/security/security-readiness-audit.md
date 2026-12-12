# Security and implementation readiness audit

**Reviewed:** 2026-12-12
**Method:** Static inspection plus Phase 2, P3-01, P3-02, P4-01, P5 frontend,
and P6 local unit/UI (backend 63, frontend 84), HTTP (56), lint, typecheck,
build, dependency-audit, and PostgreSQL test attempts recorded in the
[implementation plan](../development/implementation-plan.md). No penetration
test, production operation, remote CI run, or complete browser user journey was
performed.
**Scope:** P5 is committed on `feature/phase-5-frontend`; P6 work is in the
`feature/phase-6-ci` worktree and includes a CI workflow draft. It contains P1
auth, P3-01 event mutation APIs, P3-02 discovery/search, P4-01 booking, and
P5-01 to P5-03 frontend routes. The P5 frontend suite (84 tests), lint,
typecheck, and build pass. P4-02 contract decisions are recorded and the
backend implementation is isolated in a separate Phase 4 worktree; the P5
branch does not yet contain those endpoints. The original P1 worktree remains
preserved separately.

## Result

The application is **not ready to expose as a usable booking service**. P4-01
booking is HTTP and PostgreSQL verified. P5 routes attendee booking/history and
admin event management through bearer-token API clients. UI tests mock those
APIs; P4-02 endpoints are not on the current P5 branch, and its PostgreSQL
tests could not run because the isolated DB is unavailable. Therefore the full
booking journey, cancellation transaction, and cross-layer ownership checks
are not verified. The in-memory limiter is single-process only; production
controls remain open.

Use this audit with the [security baseline](security-baseline.md),
[requirements traceability](../requirements/assessment-traceability.md), and
[project audit](../development/project-audit.md). The companion
[OWASP evidence map](owasp-security-mapping.md) records ASVS/Top 10 alignment
and gaps without asserting conformance. Update statuses only when
implementation and appropriate verification exist.

## Control status

| Area                          | Evidence in this checkout                                                                                                                                                                                                                                                                                                                                                                                                 | Status / next work                                                                                                                                                                                                                                                |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Authentication endpoints      | `AuthController` exposes registration/login; DTOs reject unknown fields. Unit, mocked HTTP, and four real PostgreSQL auth tests cover persistence, hash verification, safe response shape, and duplicates.                                                                                                                                                                                                                | **Implemented and verified at unit, HTTP, UI, and PostgreSQL boundaries.** Booking ownership authorization remains unimplemented.                                                                                                                                 |
| JWT/token verification        | HS256; one-hour expiry; fixed issuer/audience; validated 32-byte-minimum `JWT_SECRET`; guard tests reject expired, tampered, wrong-audience, and malformed-claim tokens. Protected event mutation HTTP tests exercise valid admin and invalid-role access.                                                                                                                                                                | **Implemented and tested at unit and protected HTTP boundaries.** Key rotation/revocation and booking ownership remain production/product work.                                                                                                                   |
| Password storage              | Argon2id uses OWASP minimum settings (`m=19456 KiB`, `t=2`, `p=1`); unit test verifies hash/verify behavior. Login uses a dummy hash verification for unknown emails.                                                                                                                                                                                                                                                     | **Implemented and unit verified.** No production load/capacity test; auth rate limiting is configured separately.                                                                                                                                                 |
| Authorization                 | JWT and role guards protect backend mutation/booking routes. P5 UI gates booking history to attendees and admin management to admins, but UI checks are not security boundaries. P4-02 history/cancel backend uses the verified subject and owner-filtered lookup in the separate Phase 4 worktree.                                                                                                                       | **Backend history ownership and cancellation HTTP checks pass in that worktree; PostgreSQL boundary proof is unavailable. Admin mutation HTTP protections remain covered by P3-01.**                                                                              |
| Registration privilege safety | Registration DTO rejects an extra `role` field; `UsersService.createAttendee` always assigns `ATTENDEE`; admin seed requires explicit credentials with no defaults.                                                                                                                                                                                                                                                       | **Implemented and mocked HTTP tested.** Admin seed was not run; its operational flow remains unverified.                                                                                                                                                          |
| Token storage and CSRF        | ADR-002 selects an in-memory bearer token and no refresh token. P5-01 keeps the token/user in React context, clears on sign-out and token expiry, and loses state on reload.                                                                                                                                                                                                                                              | **Implemented and frontend-tested in P5-01; work item remains Implemented—unverified for assessment TDD chronology.** No cookies are used, so cookie CSRF controls are not applicable; active same-origin XSS remains a bearer-token risk.                        |
| Rate limiting                 | `@nestjs/throttler` applies configured auth limits, 30-per-15-minute event-mutation limits, 60-per-15-minute public-read limits, and a separate 10-per-15-minute booking-write limit, keyed by direct peer IP and route. Booking tests verify `429` and `Retry-After`.                                                                                                                                                    | **Implemented and HTTP verified for P4-01.** Built-in storage is single-process only; shared storage and trusted proxy configuration remain required before production replicas.                                                                                  |
| Runtime request validation    | Global `ValidationPipe` rejects unknown fields; auth, event, and booking DTOs enforce allowlists and bounds. Booking validates event UUID and positive bounded integer ticket count; JSON parser enforces 100 KiB.                                                                                                                                                                                                        | **Implemented and HTTP verified for P4-01.** UI checks improve usability but are not relied on as the security boundary.                                                                                                                                          |
| CORS                          | `security-config.ts` validates one exact HTTP(S) `WEB_ORIGIN`; callback grants only an exact matching request origin, allows Authorization/Content-Type, exposes Retry-After and X-Request-Id, and disables cookie credentials. HTTP tests cover allowed and unrelated origins plus preflight request IDs.                                                                                                                | **Implemented and focused-HTTP verified.** CORS is not authorization. Production frontend origin, TLS, and trusted proxy setup remain open; revisit if cookie auth is selected.                                                                                   |
| Security headers / CSP        | Helmet 9.0.0 applies `default-src 'none'`, `base-uri 'none'`, `frame-ancestors 'none'`, `form-action 'none'`, `object-src 'none'`, `nosniff`, deny framing, and no-referrer on API responses; focused HTTP tests assert the behavior.                                                                                                                                                                                     | **Implemented and focused-HTTP verified for API responses.** HSTS is disabled in local API middleware until TLS termination is selected. This does not set CSP on the separate SPA host or establish production HTTPS.                                            |
| HTTPS / proxy configuration   | No deployment config or HTTPS enforcement found; the API explicitly disables Express `trust proxy`.                                                                                                                                                                                                                                                                                                                       | **Not established for deployment.** Require TLS at the edge; configure trust only for known proxies before using forwarded client IPs. Current limiter intentionally keys on the direct peer IP.                                                                  |
| SQL injection / ORM access    | Auth, event, and P4-01 booking operations use Prisma typed queries; the booking conditional update uses generated parameters and adds no raw SQL.                                                                                                                                                                                                                                                                         | **Parameterized ORM boundary implemented.** Review any future raw SQL and concurrency-critical operations explicitly.                                                                                                                                             |
| Database invariants           | P1 schema/migration define foreign keys and CHECK constraints. P4-01 PostgreSQL tests verify booking snapshots and concurrent reservation. P4-02 conditional transition/restoration is implemented transactionally in a separate worktree.                                                                                                                                                                                | **P4-01 verified against PostgreSQL. P4-02 transaction and concurrency claims remain unverified because the isolated test DB is unavailable.**                                                                                                                    |
| Booking atomicity / oversell  | `BookingsService` conditionally decrements inventory and inserts the booking in one interactive Prisma transaction. PostgreSQL integration tests race two requests against inventory 3 and prove only one two-ticket booking succeeds.                                                                                                                                                                                    | **Implemented and PostgreSQL verified for booking.** Atomic one-time cancellation restoration remains unimplemented.                                                                                                                                              |
| Safe response data            | P4-01 returns an explicit receipt; P4-02 uses a documented history DTO and generic not-found cancellation response. The frontend parses allowlisted fields.                                                                                                                                                                                                                                                               | **Booking/history response shapes pass HTTP or client tests at the available boundaries.**                                                                                                                                                                        |
| Error handling                | P4-01 returns `400` for invalid count, started event, or unrepresentable total; `404` for missing/archived event; and `409` for insufficient inventory. Errors do not expose another user's data.                                                                                                                                                                                                                         | **P4-01 HTTP and PostgreSQL boundaries tested.** Wrong-owner cancellation response still needs a decision.                                                                                                                                                        |
| Logging / request IDs         | `requestContextMiddleware` assigns a UUID before body parsing/CORS, ignores caller-supplied IDs, and returns `X-Request-Id`. `SafeExceptionFilter` logs a JSON allowlist (ID, method, query-free path, status) for 5xx and returns a generic 500. Focused HTTP tests cover markers in body/query/authorization/error, client 4xx preservation, and CORS preflight ID.                                                     | **Implemented and focused HTTP verified for the current Nest boundary.** Other framework/adapter failures before middleware and operational log shipping/retention are not proven; no production traffic or centralized logger was exercised.                     |
| HTTP request receipt timeouts | `configureHttpServerTimeouts` sets the actual Node server `headersTimeout` to 10 seconds and `requestTimeout` to 30 seconds before listen; focused HTTP test checks configured values.                                                                                                                                                                                                                                    | **Implemented and configuration verified.** These bound header/full-request receipt only; handler, Prisma, database statement, and connection timeouts remain separate/open. Legitimate very slow clients may receive 408.                                        |
| Health and readiness          | `/api/health` reports process status and `/api/health/ready` checks the Prisma provider. Mocked HTTP and PostgreSQL readiness success/failure tests pass on this branch.                                                                                                                                                                                                                                                  | **Implemented and verified.** Readiness does not expose connection details.                                                                                                                                                                                       |
| Secrets and local config      | `.env` patterns are ignored; placeholder templates exist. Compose has local fallback credentials and maps PostgreSQL port 5432.                                                                                                                                                                                                                                                                                           | **Local-only scaffolding.** Never reuse defaults in deployment. Add production secret manager and network controls. Do not output local `.env` contents during audits.                                                                                            |
| Frontend XSS/session safety   | P5 auth/history clients validate response fields; history maps to a fresh DTO allowlist. Session stays in memory; API tokens are request headers, never URLs/storage/logs. React renders server strings as text. P6 adds a restrictive CSP to API responses, not the separately hosted SPA HTML.                                                                                                                          | **P5 UI/API-client tests pass.** Active same-origin XSS remains a risk; frontend-host CSP and deployment headers remain open.                                                                                                                                     |
| CSRF / CORS consistency       | Auth uses bearer tokens; P5-01 does not introduce cookies or send credentials. The dev frontend uses same-origin `/api` paths through the Vite proxy.                                                                                                                                                                                                                                                                     | **Cookie CSRF is not applicable to the selected design.** Production origin/CORS/TLS settings remain unverified; reassess if cookie auth is introduced.                                                                                                           |
| Abuse limits beyond login     | Event mutation and public discovery routes have configurable per-route IP throttling; P4-01 booking writes have an independent configurable 10-per-15-minute limit. JSON bodies are capped at 100 KiB.                                                                                                                                                                                                                    | **HTTP verified for the local P4-01 booking limit.** Shared storage and trusted proxy configuration remain required before replicas.                                                                                                                              |
| Audit trail for admin actions | Admin event mutations exist and HTTP error records now include generated request IDs, method, query-free path, and status. No business audit log records who changed event/inventory state.                                                                                                                                                                                                                               | **Business audit trail not implemented.** Decide a minimal, privacy-safe record if operational accountability requires it; never log credentials or excess personal data.                                                                                         |
| Data retention/privacy        | User and booking persistence models exist and auth stores user records, but no retention policy is implemented.                                                                                                                                                                                                                                                                                                           | **Decision needed before production.** Document purpose, access, retention/deletion, and how historical bookings are preserved.                                                                                                                                   |
| CI/dependency/secret scanning | `.github/workflows/ci.yml` is drafted with SHA-pinned actions, read-only permissions, frozen install, tests, isolated PostgreSQL, and `pnpm audit`. Local lint/typecheck/build/unit/UI/HTTP checks pass; local DB is unavailable and no GitHub run occurred. The audit reports a high `effect@3.20.0` advisory through Prisma config; a pre-existing `@nestjs/jwt@11.0.2`/Nest 12 peer range mismatch is also documented. | **Partial / failing audit gate.** Do not suppress the high advisory; check upstream Prisma patch compatibility and remediate before treating this control as green. GitHub secret scanning availability/configuration and remote workflow validation remain open. |
| Tests                         | Current P6 branch: backend 63 unit tests, frontend 84, and HTTP 56 pass; lint/typecheck/build pass. PostgreSQL attempt is blocked at P1001 because `127.0.0.1:55432` is unavailable. Production dependency audit reports one high advisory.                                                                                                                                                                               | **P5 and P4-02 remain Implemented—unverified** because TDD chronology and combined live API/DB journeys are missing. No coverage report, production limiter store, or penetration test was run.                                                                   |
| Backups/migrations/operations | No migrations/deployment/runbook or restore evidence.                                                                                                                                                                                                                                                                                                                                                                     | **Absent.** Controlled migrations, least-privilege roles, backup/restore drill, incident/rotation process, graceful shutdown, and DB timeouts are pre-launch work.                                                                                                |

## Decisions to settle before the affected implementation

These decisions do not all block unrelated foundation work, but each must be
made before implementing the feature that depends on it:

1. **Auth session:** ADR-002 selects a short-lived in-memory bearer access
   token, no refresh token, and a reload requiring sign-in. P5-01 implements
   the API/session boundary; logout and local expiry cleanup are tested.
   Define server-side revocation before production.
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
7. **P4-02 API/privacy:** the owner selected bounded newest-first history and
   a generic `404` for missing/non-owned booking IDs. Backend PostgreSQL
   verification remains pending on the isolated test server.
8. **Operational deployment:** choose trusted frontend origins, TLS/proxy
   setup, shared limiter store, runtime/migration DB roles, readiness, backups,
   and deployment secret handling before exposing a production service.

## Recommended implementation order

1. Keep the recorded product decisions and branch-specific verification
   boundaries current.
2. Keep the P1 original worktree preserved; P1 persistence and P2 auth
   verification are carried forward on the verified P3 base; P4-01 is local
   on `feature/phase-4-bookings`.
3. Carry the P4-02 implementation onto the Phase 5 base and run its guarded
   PostgreSQL transaction tests before claiming a complete attendee journey.
4. Add security headers, safe logging, readiness, CI scanning, and deployment
   runbooks as the app approaches public or production use.

## Verification boundary

This is a point-in-time code/evidence inventory. It does not certify
dependency safety, actual environment secrecy, network exposure, or production
configuration. Auth, event mutation behavior, and P4-01 booking correctness
are verified at the boundaries stated above. P4-02 PostgreSQL behavior, shared-store
behavior, full browser journeys, and production deployment are not verified.
Every control should move to “implemented” only after relevant
tests/configuration are inspectable together and the result is recorded.

## P6 verification update (2026-12-12)

On the current Phase 6 worktree, `pnpm test` passed backend 63 and frontend 84
tests; `pnpm test:e2e` passed 56 after the sandbox blocked localhost binding
and an approved rerun succeeded. Lint, typecheck, build, targeted formatting,
and `git diff --check` passed. `pnpm --filter backend test:postgres` reached the
guarded migration command but returned P1001 because PostgreSQL was not
listening at `127.0.0.1:55432`; no migration was applied. Docker is unavailable
because its daemon socket does not exist. The production audit was retried
with registry access and still reports one high advisory on `effect@3.20.0`.
No remote GitHub Actions run exists. These results do not change the overall
not-production-ready conclusion.
