# Security and implementation readiness audit

**Reviewed:** 2026-12-11
**Method:** Static inspection plus Phase 2 unit, mocked HTTP/UI, rate-limit
E2E, lint, typecheck, build, and P1/P2 PostgreSQL integration results recorded
in the [implementation plan](../development/implementation-plan.md). No
dependency vulnerability scan, penetration test, production operation, or
complete browser user journey was performed.
**Scope:** The P2 branch contains uncommitted authentication and persistence
work. The original P1 worktree remains unmodified; its reviewed migration and
test harness were copied into the P2 worktree for combined verification.

## Result

The application is **not ready to expose as a usable booking service**. The
P2 branch now contains registration/login endpoints, Argon2id password
hashing, JWT/role guards, auth forms, configurable per-IP auth throttling, and
a bounded JSON body parser. Unit, mocked HTTP, UI, rate-limit E2E, and
PostgreSQL integration tests pass. The forms are not routed or connected to an
API/session client; the in-memory limiter is single-process only. Production
controls remain open, and no event or booking route exists.

Use this audit with the [security baseline](security-baseline.md),
[requirements traceability](../requirements/assessment-traceability.md), and
[project audit](../development/project-audit.md). Update statuses only when
implementation and appropriate verification exist.

## Control status

| Area | Evidence in this checkout | Status / next work |
|---|---|---|
| Authentication endpoints | `AuthController` exposes registration/login; DTOs reject unknown fields. Unit, mocked HTTP, and four real PostgreSQL auth tests cover persistence, hash verification, safe response shape, and duplicates. | **Implemented and verified at unit, HTTP, UI, and PostgreSQL boundaries.** No event/booking routes exist to exercise ownership authorization. |
| JWT/token verification | HS256; one-hour expiry; fixed issuer/audience; validated 32-byte-minimum `JWT_SECRET`; guard tests reject expired, tampered, wrong-audience, and malformed-claim tokens. | **Implemented and unit verified.** Key rotation/revocation remains a production decision; no token has been tested through a protected business route because none exists. |
| Password storage | Argon2id uses OWASP minimum settings (`m=19456 KiB`, `t=2`, `p=1`); unit test verifies hash/verify behavior. Login uses a dummy hash verification for unknown emails. | **Implemented and unit verified.** No production load/capacity test; auth rate limiting is configured separately. |
| Authorization | JWT and role guards plus `@Roles`/`@CurrentUser` helpers exist and have focused guard tests. | **Implemented at guard boundary.** No protected event/booking route exists yet; future use cases must enforce ownership and role checks. |
| Registration privilege safety | Registration DTO rejects an extra `role` field; `UsersService.createAttendee` always assigns `ATTENDEE`; admin seed requires explicit credentials with no defaults. | **Implemented and mocked HTTP tested.** Admin seed was not run; its operational flow remains unverified. |
| Token storage and CSRF | ADR-002 selects an in-memory bearer token and no refresh token. P2 includes forms only; P5 owns API/session wiring. | **Decision recorded; integration not implemented.** No cookies are used, so cookie CSRF controls are not applicable; active same-origin XSS remains a bearer-token risk. |
| Rate limiting | `@nestjs/throttler` applies configured per-IP limits of 5 registrations and 10 logins per 15 minutes, with generic 429 and positive `Retry-After`; tests prove route isolation, reset, spoofed-forwarded-header resistance, and rejection before service invocation. | **Implemented and HTTP verified for auth routes.** Built-in storage is single-process only; choose and test shared storage before production replicas. Future public/expensive routes must add their own policies. |
| Runtime request validation | Global `ValidationPipe` rejects unknown fields; auth DTOs validate email and bound email/password lengths; registration has password constraints. JSON parser enforces 100 KiB and E2E tests verify 413 plus role injection rejection. | **Implemented and HTTP verified for JSON/auth bodies.** Add validation and bounds for future path/query DTOs. |
| CORS | `main.ts` allows the configured `WEB_ORIGIN` or localhost default; no credentials option is enabled. | **Basic local allowlist only.** Validate production config and exact permitted origins/methods/headers. CORS is not authorization. Revisit if cookie auth is selected. |
| Security headers / CSP | No Helmet/security-header setup found. | **Absent.** Add and test a production-appropriate policy when HTTP app/security configuration is implemented. Avoid unsafe inline-script allowances. |
| HTTPS / proxy configuration | No deployment config or HTTPS enforcement found; the API explicitly disables Express `trust proxy`. | **Not established for deployment.** Require TLS at the edge; configure trust only for known proxies before using forwarded client IPs. Current limiter intentionally keys on the direct peer IP. |
| SQL injection / ORM access | P2 auth operations use typed Prisma model queries; no raw SQL was added. P1's health query uses Prisma's parameterized query API. | **Parameterized ORM boundary implemented.** Review any future raw SQL and concurrency-critical operations explicitly. |
| Database invariants | P1-01 schema and initial migration define unique keys, foreign keys, and CHECK constraints; the combined P2 run passed all 11 PostgreSQL integration tests. | **Verified for persistence foundation and auth registration/login.** Booking transactions and inventory concurrency remain unimplemented. |
| Booking atomicity / oversell | No booking routes or persistence operations. | **Absent.** Use a transaction and atomic conditional inventory operation; prove concurrent behavior with PostgreSQL integration tests. |
| Safe response data | Auth endpoints return an allowlisted user DTO and token; focused service/HTTP tests cover its shape. No event/booking DTOs exist. | **Auth response boundary tested.** Apply explicit output allowlists to all future product routes. |
| Error handling | Auth returns generic invalid-credential errors and handles duplicate-email conflicts; global request validation rejects invalid/unknown fields. No event/booking errors exist. | **Auth boundary tested.** Add safe product error mapping; never expose stack traces, SQL, tokens, or configuration details. |
| Logging / request IDs | No structured logger, redaction policy, or correlation ID implementation found. | **Absent.** Add request IDs and safe structured logs before product traffic; redact authorization headers, passwords, secrets, and unnecessary personal data. |
| Health and readiness | `/api/health` reports process status and `/api/health/ready` checks the Prisma provider. Mocked HTTP and PostgreSQL readiness success/failure tests pass on this branch. | **Implemented and verified.** Readiness does not expose connection details. |
| Secrets and local config | `.env` patterns are ignored; placeholder templates exist. Compose has local fallback credentials and maps PostgreSQL port 5432. | **Local-only scaffolding.** Never reuse defaults in deployment. Add production secret manager and network controls. Do not output local `.env` contents during audits. |
| Frontend XSS/session safety | Static React placeholder; no API client or untrusted dynamic content. | **Not assessable yet.** Preserve React escaping, avoid `dangerouslySetInnerHTML`, and decide token storage before session implementation. |
| CSRF / CORS consistency | Auth uses bearer tokens in the `Authorization` header; no cookie authentication or browser session wiring exists. | **Cookie CSRF is not applicable to the chosen design.** Reassess if cookie auth is introduced; continue the XSS review before wiring the token into routed browser flows. |
| Abuse limits beyond login | JSON request bodies are capped at 100 KiB; no search, event, or booking API routes exist. | **Partially implemented.** Bound future filters/pagination/expensive work and add route policies in the P3/P4 cards. |
| Audit trail for admin actions | No admin functionality/logging. | **Not implemented.** Decide a minimal, privacy-safe record for event/inventory admin changes if operational accountability needs it; do not log credentials or excess personal data. |
| Data retention/privacy | User and booking persistence models exist and auth stores user records, but no retention policy is implemented. | **Decision needed before production.** Document purpose, access, retention/deletion, and how historical bookings are preserved. |
| CI/dependency/secret scanning | No workflow files under `.github/workflows`; lockfile exists. `pnpm peers check` reports `@nestjs/jwt@11.0.2` declares Nest common support only through v11 while the workspace uses v12. | **Open.** Tests pass, but verify upstream compatibility or update the JWT dependency before production. Add CI and dependency/secret scanning; no package advisory scan was run. |
| Tests | Phase 2 unit, mocked HTTP/UI, rate-limit E2E, and 11 combined PostgreSQL migration, constraint, readiness, and auth persistence tests pass. | **Auth, local throttling, and persistence foundations verified.** Business authorization, booking concurrency, shared-store behavior, and full user journeys remain untested. |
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
3. **Rate-limit operations:** ADR-002 and P2-02 set configurable registration
   and login defaults and verify local IP-based behavior. P3/P4 must set route
   policies for event/search/booking endpoints. Define trusted proxy handling
   and choose/test shared storage before multi-instance deployment.
4. **Admin bootstrap:** the controlled explicit-environment seed is selected
   and implemented. It has not been run; production credentials and operators
   must be managed outside source control.
5. **Read access:** ADR-002 resolves the assessment's “Protected” label
   ambiguity by making event list/search public and mutations protected.
6. **Persistence rules:** ADR-002 and the domain LLD record event-code
   normalization, money precision, UTC storage, archive behavior, and booking
   transaction rules. Confirm remaining event-timezone entry/search details
   before implementing those contracts.
7. **Operational deployment:** choose trusted frontend origins, TLS/proxy
   setup, shared limiter store, runtime/migration DB roles, readiness, backups,
   and deployment secret handling before exposing a production service.

## Recommended implementation order

1. Keep the recorded product decisions and branch-specific verification
   boundaries current.
2. Keep the P1 original worktree preserved; P1 changes are copied and
   PostgreSQL-auth verified in the current P2 worktree.
3. Implement events and booking workflows with database constraints and
   transaction tests; keep frontend checks as usability only.
4. Add security headers, safe logging, readiness, CI scanning, and deployment
   runbooks as the app approaches public or production use.

## Verification boundary

This is a point-in-time code/evidence inventory. It does not certify
dependency safety, actual environment secrecy, network exposure, or production
configuration. Auth behavior, persistence, and single-process auth rate
limiting are verified at the boundaries stated above. Shared-store behavior
and production deployment are not verified. Every control should move to
“implemented” only after relevant tests/configuration are
inspectable together and the result is recorded.
