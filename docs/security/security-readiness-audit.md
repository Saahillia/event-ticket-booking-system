# Security and implementation readiness audit

**Reviewed:** 2026-12-11
**Method:** Static inspection of repository docs, manifests, source, tests, and
configuration. No tests, builds, runtime probes, dependency vulnerability
scans, database operations, or penetration tests were run.
**Scope:** Current starter checkout, not a claim about any future deployment.

## Result

The application is **not ready to expose as a usable booking service**. It is
a small foundation: a NestJS health route, baseline request validation
configuration, one configured CORS origin, a static React screen, and starter
tests. Product functionality and nearly all security controls are still
planned. No authentication or booking route currently exists to protect.

Use this audit with the [security baseline](security-baseline.md),
[requirements traceability](../requirements/assessment-traceability.md), and
[project audit](../development/project-audit.md). Update statuses only when
implementation and appropriate verification exist.

## Control status

| Area | Evidence in this checkout | Status / next work |
|---|---|---|
| Authentication endpoints | No auth controller/module/routes; only health controller found. | **Absent.** Implement registration/login after choosing response and session/token behavior. |
| JWT/token verification | ADR describes signed JWT bearer tokens as planned; no JWT/auth dependency or code in backend manifest/source. | **Planned only.** Define issuer, audience, expiry, signing-key configuration/rotation, token purpose, and invalid-token responses. Do not trust frontend roles. |
| Password storage | No user persistence, password hasher, or Argon2 dependency/code. | **Absent.** Use Argon2id with reviewed parameters; never store/log plaintext; add generic login failure behavior. |
| Authorization | No guards, role decorators, account roles, ownership checks, or protected business routes. | **Absent.** Add server-side admin checks and booking-owner checks at use-case boundaries; test direct API calls. |
| Registration privilege safety | No registration DTO or user model exists. | **Not implemented.** Public input must not choose role; admin bootstrap requires a controlled operational path. |
| Token storage and CSRF | No frontend API/session code or auth cookies. | **Decision required before auth UI.** Choose in-memory bearer access token (short session, no persistent browser token) or HttpOnly Secure SameSite cookie plus CSRF protection. Do not put long-lived tokens in localStorage. |
| Rate limiting | No throttler package/configuration, middleware, route policy, or 429 tests. | **Absent.** Specify route-specific policies for registration/login and other public/expensive routes. A process-local store is only suitable for a single instance; production replicas need shared storage. |
| Runtime request validation | `main.ts` sets a global Nest `ValidationPipe` with `whitelist`, `forbidNonWhitelisted`, and `transform`. No feature DTOs exist. | **Foundation only.** Add DTO constraints, path/query validation, bounded lengths/ranges/body sizes, and tests. Global pipe configuration by itself does not validate a feature contract. |
| CORS | `main.ts` allows the configured `WEB_ORIGIN` or localhost default; no credentials option is enabled. | **Basic local allowlist only.** Validate production config and exact permitted origins/methods/headers. CORS is not authorization. Revisit if cookie auth is selected. |
| Security headers / CSP | No Helmet/security-header setup found. | **Absent.** Add and test a production-appropriate policy when HTTP app/security configuration is implemented. Avoid unsafe inline-script allowances. |
| HTTPS / proxy configuration | No deployment config or HTTPS enforcement found; no `trust proxy` configuration. | **Not established.** Require TLS at deployed edge and configure trusted proxy handling only for known infrastructure. Proxy trust matters for client IP and rate-limit keys. |
| SQL injection / ORM access | Prisma and PostgreSQL packages are dependencies, but no Prisma schema/client usage or SQL statements exist in app source. | **No data path to assess yet.** Use typed parameterized Prisma operations; review any raw SQL and concurrency-critical operations explicitly. |
| Database invariants | No Prisma schema, migrations, or persistence module found. | **Absent.** Add unique event code, foreign keys, valid status/count constraints, nonnegative inventory, and money precision at database layer. |
| Booking atomicity / oversell | No booking routes or persistence operations. | **Absent.** Use a transaction and atomic conditional inventory operation; prove concurrent behavior with PostgreSQL integration tests. |
| Safe response data | No product API response DTOs exist. | **Not assessable yet.** Explicitly select response fields; never serialize password hashes, secrets, internal fields, or another user's bookings. |
| Error handling | Only health response exists; no filters or product errors. | **Not assessable yet.** Return safe validation/conflict/auth errors; keep stack traces, SQL, tokens, and config details out of client responses. |
| Logging / request IDs | No structured logger, redaction policy, or correlation ID implementation found. | **Absent.** Add request IDs and safe structured logs before product traffic; redact authorization headers, passwords, secrets, and unnecessary personal data. |
| Health and readiness | `/api/health` reports process status; it does not check PostgreSQL. | **Liveness-style route only.** Add a separate readiness check when persistence is wired; do not reveal connection details. |
| Secrets and local config | `.env` patterns are ignored; placeholder templates exist. Compose has local fallback credentials and maps PostgreSQL port 5432. | **Local-only scaffolding.** Never reuse defaults in deployment. Add production secret manager and network controls. Do not output local `.env` contents during audits. |
| Frontend XSS/session safety | Static React placeholder; no API client or untrusted dynamic content. | **Not assessable yet.** Preserve React escaping, avoid `dangerouslySetInnerHTML`, and decide token storage before session implementation. |
| CSRF / CORS consistency | No cookie authentication or state-changing route exists. | **Not applicable yet.** Required if cookie auth is selected; configure CORS credentials and CSRF protection together. Bearer tokens need a separate XSS/threat review. |
| Abuse limits beyond login | No search/API routes or request bounds exist. | **Absent.** Bound request body size, search filters, pagination, and expensive work; define abuse policies per route. |
| Audit trail for admin actions | No admin functionality/logging. | **Not implemented.** Decide a minimal, privacy-safe record for event/inventory admin changes if operational accountability needs it; do not log credentials or excess personal data. |
| Data retention/privacy | No user data store or retention policy. Product model anticipates email and booking records. | **Decision needed before production.** Document purpose, access, retention/deletion, and how historical bookings are preserved. |
| CI/dependency/secret scanning | No workflow files under `.github/workflows`; lockfile exists. | **Absent.** Add CI checks and dependency/secret scanning before public submission/release; static audit did not run a package advisory scan. |
| Tests | Backend tests exercise only health; frontend test checks placeholder rendering. No auth/security/integration/e2e journey tests. | **Starter coverage only.** Add negative authorization/input cases, PostgreSQL constraints/transaction tests, limiter behavior, and user journeys with real boundaries. |
| Backups/migrations/operations | No migrations/deployment/runbook or restore evidence. | **Absent.** Controlled migrations, least-privilege roles, backup/restore drill, incident/rotation process, graceful shutdown, and DB timeouts are pre-launch work. |

## Decisions to settle before the affected implementation

These decisions do not all block unrelated foundation work, but each must be
made before implementing the feature that depends on it:

1. **Auth session:** choose short-lived bearer access token storage or an
   HttpOnly cookie plus CSRF. Avoid refresh tokens unless a concrete session
   requirement justifies rotation/revocation complexity.
2. **JWT contract:** choose claims, issuer/audience, expiry, signing secret or
   key management, and rotation/revocation behavior. Keep secrets in runtime
   configuration/host secret manager and validate configuration at startup.
3. **Rate-limit policy:** assign separate policies to registration, login,
   public browsing/search, booking, and admin routes. Define how client IP is
   obtained behind a trusted proxy and choose shared storage before multi-
   instance deployment. Do not invent values without a stated threat/traffic
   basis; make settings configurable and test rejection behavior.
4. **Admin bootstrap:** choose a controlled initial-admin path that cannot be
   triggered by public registration.
5. **Read access:** resolve the assessment's “Protected” label ambiguity for
   event list/search against the product's public-browsing proposal.
6. **Persistence rules:** specify event-code normalization, money precision,
   UTC/time-zone entry, delete/archive behavior, and booking transaction
   strategy in the data LLD.
7. **Operational deployment:** choose trusted frontend origins, TLS/proxy
   setup, shared limiter store, runtime/migration DB roles, readiness, backups,
   and deployment secret handling before exposing a production service.

## Recommended implementation order

1. Record the product decisions above that affect the first vertical slice.
2. Establish PostgreSQL/Prisma configuration, schema migration workflow, and
   a database integration-test boundary; do not claim data safety based on
   mocks.
3. Implement authentication with registration validation, Argon2id hashing,
   generic login failures, JWT verification, safe responses, and server-side
   authorization. Add negative tests before routes are exposed.
4. Add the chosen route-specific rate limits and verify 429/Retry-After
   behavior. Use shared backing storage before running multiple API instances.
5. Implement events and booking workflows with database constraints and
   transaction tests; keep frontend checks as usability only.
6. Add security headers, safe logging, readiness, CI scanning, and deployment
   runbooks as the app approaches public or production use.

## Verification boundary

This is a static design/code inventory. It does not certify runtime behavior,
dependency safety, actual environment secrecy, network exposure, or production
configuration. No tests or scanners were run for this audit. Every control
should move to “implemented” only after relevant tests/configuration are
inspectable and the verification result is recorded.
