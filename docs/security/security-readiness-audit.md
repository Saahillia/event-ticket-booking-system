# Security and implementation readiness audit

**Reviewed:** 2026-12-11
**Method:** Static inspection plus Phase 2, P3-01, and the P3-02 browser
checkpoint's unit, mocked HTTP/UI, rate-limit E2E, lint, typecheck, build, and
PostgreSQL integration results recorded in the
[implementation plan](../development/implementation-plan.md). No dependency
vulnerability scan, penetration test, production operation, or complete
browser user journey was performed.
**Scope:** The local P3 branch contains P3-01 event mutation APIs and standalone
forms, plus P3-02 public discovery/search APIs and an API-backed discovery page
with the owner-requested filter disclosure implemented and its live local
interaction checked and approved by the owner. The branch also contains P1
persistence and P2 authentication. The
original P1 worktree remains preserved separately.

## Result

The application is **not ready to expose as a usable booking service**. The
P3 branch contains registration/login endpoints, Argon2id password hashing,
JWT/role guards, admin-only event mutation endpoints, and configurable
per-route throttling for auth, event mutations, and public event reads. P3-02
public query bounds, typed persistence filters, API response allowlists, and
discovery UI are covered by tests. The owner-requested filter disclosure was
verified in the live local browser and approved by the owner; P3-02 is
verified at its recorded boundaries.
Auth/admin forms are not routed or connected to an API/session client, and
booking routes do not exist. The in-memory limiter is single-process only;
production controls remain open.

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
| Authorization | JWT and role guards protect P3-01 event create/update/archive/add-seats routes; HTTP tests cover anonymous, attendee, and admin access. | **Implemented and HTTP verified for event mutations.** Booking authorization and attendee ownership checks remain unimplemented. |
| Registration privilege safety | Registration DTO rejects an extra `role` field; `UsersService.createAttendee` always assigns `ATTENDEE`; admin seed requires explicit credentials with no defaults. | **Implemented and mocked HTTP tested.** Admin seed was not run; its operational flow remains unverified. |
| Token storage and CSRF | ADR-002 selects an in-memory bearer token and no refresh token. P2 includes forms only; P5 owns API/session wiring. | **Decision recorded; integration not implemented.** No cookies are used, so cookie CSRF controls are not applicable; active same-origin XSS remains a bearer-token risk. |
| Rate limiting | `@nestjs/throttler` applies configured auth limits, 30-per-15-minute-per-direct-IP limits on each event mutation route, and 60-per-15-minute-per-direct-IP limits on each public event read route. HTTP tests cover `429`, `Retry-After`, and route isolation. | **Implemented and HTTP verified for auth, event mutations, and public event reads.** Built-in storage is single-process only; shared storage and trusted proxy configuration remain required before production replicas. |
| Runtime request validation | Global `ValidationPipe` rejects unknown fields; auth and event DTOs enforce allowlists and bounds. Event writes validate UUIDs, category, explicit-offset timestamps, exact decimal strings, and integer inventory. Public query DTOs bound filters, dates, prices, and pages. JSON parser enforces 100 KiB. | **Implemented and HTTP verified for auth, event writes, and event reads.** UI checks improve usability but are not relied on as the security boundary. |
| CORS | `main.ts` allows the configured `WEB_ORIGIN` or localhost default; no credentials option is enabled. | **Basic local allowlist only.** Validate production config and exact permitted origins/methods/headers. CORS is not authorization. Revisit if cookie auth is selected. |
| Security headers / CSP | No Helmet/security-header setup found. | **Absent.** Add and test a production-appropriate policy when HTTP app/security configuration is implemented. Avoid unsafe inline-script allowances. |
| HTTPS / proxy configuration | No deployment config or HTTPS enforcement found; the API explicitly disables Express `trust proxy`. | **Not established for deployment.** Require TLS at the edge; configure trust only for known proxies before using forwarded client IPs. Current limiter intentionally keys on the direct peer IP. |
| SQL injection / ORM access | P2 auth operations use typed Prisma model queries; no raw SQL was added. P1's health query uses Prisma's parameterized query API. | **Parameterized ORM boundary implemented.** Review any future raw SQL and concurrency-critical operations explicitly. |
| Database invariants | P1-01 schema and initial migration define unique keys, foreign keys, and CHECK constraints. P3-01 PostgreSQL tests verify exact price persistence, duplicate-code conflict behavior, inventory increments, archive idempotency, and retained booking references. | **Verified for persistence foundations and P3-01 event mutation behavior.** Booking transactions and concurrent reservation behavior remain unimplemented. |
| Booking atomicity / oversell | No booking routes or persistence operations. | **Absent.** Use a transaction and atomic conditional inventory operation; prove concurrent behavior with PostgreSQL integration tests. |
| Safe response data | Auth endpoints return an allowlisted user DTO and token. Event write and public discovery responses use explicit DTOs; tests check discovery fields and the browser validates response shape. | **Auth, event-write, and discovery response boundaries tested.** Booking response allowlists remain future work. |
| Error handling | Auth uses generic invalid-credential errors and duplicate-email conflicts; event routes map duplicate codes to 409 and return safe validation, authorization, not-found, and lifecycle errors. | **Auth and event-write boundaries tested.** Never expose stack traces, SQL, tokens, or configuration details. |
| Logging / request IDs | No structured logger, redaction policy, or correlation ID implementation found. | **Absent.** Add request IDs and safe structured logs before product traffic; redact authorization headers, passwords, secrets, and unnecessary personal data. |
| Health and readiness | `/api/health` reports process status and `/api/health/ready` checks the Prisma provider. Mocked HTTP and PostgreSQL readiness success/failure tests pass on this branch. | **Implemented and verified.** Readiness does not expose connection details. |
| Secrets and local config | `.env` patterns are ignored; placeholder templates exist. Compose has local fallback credentials and maps PostgreSQL port 5432. | **Local-only scaffolding.** Never reuse defaults in deployment. Add production secret manager and network controls. Do not output local `.env` contents during audits. |
| Frontend XSS/session safety | The discovery page renders public event fields as React text and validates response shape; no raw HTML API is used. Auth/admin forms remain unrouted, with no browser session client yet. | **Discovery rendering is implemented and UI tested.** Continue XSS/session review before P5 authentication wiring. |
| CSRF / CORS consistency | Auth uses bearer tokens in the `Authorization` header; no cookie authentication or browser session wiring exists. | **Cookie CSRF is not applicable to the chosen design.** Reassess if cookie auth is introduced; continue the XSS review before wiring the token into routed browser flows. |
| Abuse limits beyond login | Event mutation and public discovery routes have configurable per-route IP throttling; search DTOs cap string sizes, page number, and page size; JSON bodies are capped at 100 KiB. | **HTTP verified for discovery bounds and local throttling; PostgreSQL integration tests verify query behavior.** Add a P4 booking policy and shared storage before replicas. |
| Audit trail for admin actions | Admin event mutations exist, but no audit log or request-ID logging was added. | **Not implemented.** Decide a minimal, privacy-safe record for event/inventory admin changes if operational accountability needs it; do not log credentials or excess personal data. |
| Data retention/privacy | User and booking persistence models exist and auth stores user records, but no retention policy is implemented. | **Decision needed before production.** Document purpose, access, retention/deletion, and how historical bookings are preserved. |
| CI/dependency/secret scanning | No workflow files under `.github/workflows`; lockfile exists. `pnpm peers check` reports `@nestjs/jwt@11.0.2` declares Nest common support only through v11 while the workspace uses v12. | **Open.** Tests pass, but verify upstream compatibility or update the JWT dependency before production. Add CI and dependency/secret scanning; no package advisory scan was run. |
| Tests | P3-02 visual checkpoint: 51 backend unit/module tests, 40 mocked HTTP tests, 33 frontend tests, and 17 PostgreSQL integration tests passed; typechecks and builds passed; frontend lint passed; backend lint has two existing warnings. The filter disclosure is additionally covered by frontend tests and a live local interaction, with owner approval. | **P3-02 discovery behavior verified at the recorded boundaries.** Booking concurrency, shared-store behavior, and full user journeys remain untested. |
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
3. **Rate-limit operations:** ADR-002, P2-02, and P3-01 set configurable
   registration, login, event mutation, and public event-read limits and
   verify local IP-based behavior. P4 still needs a route policy. Define trusted
   proxy handling and choose/test shared storage before multi-instance deployment.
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
7. **Operational deployment:** choose trusted frontend origins, TLS/proxy
   setup, shared limiter store, runtime/migration DB roles, readiness, backups,
   and deployment secret handling before exposing a production service.

## Recommended implementation order

1. Keep the recorded product decisions and branch-specific verification
   boundaries current.
2. Keep the P1 original worktree preserved; P1 persistence and P2 auth
   verification are carried forward on the current P3 feature branch.
3. Implement events and booking workflows with database constraints and
   transaction tests; keep frontend checks as usability only.
4. Add security headers, safe logging, readiness, CI scanning, and deployment
   runbooks as the app approaches public or production use.

## Verification boundary

This is a point-in-time code/evidence inventory. It does not certify
dependency safety, actual environment secrecy, network exposure, or production
configuration. Auth and P3-01 event mutation behavior, persistence, and single-process rate
limiting are verified at the boundaries stated above. Shared-store behavior,
booking correctness, and production deployment are not verified. Every control should move to
“implemented” only after relevant tests/configuration are
inspectable together and the result is recorded.
