# OWASP security mapping (working assessment)

**Reviewed:** 2026-12-12
**Scope:** current checkout on `feature/phase-6-ci`; API and SPA source, tests,
workflow, and security readiness audit.
**Purpose:** map observed evidence and material gaps to OWASP ASVS 5.0.0 Level
2 and OWASP Top 10:2025. This is a project self-review, not a penetration
test, independent assessment, compliance attestation, or certification.

The [OWASP ASVS 5.0.0](https://asvs.owasp.org/) is the verification baseline;
the [OWASP Top 10:2025](https://top10.owasp.org/2025/0x00_2025-Introduction/)
is a risk-awareness taxonomy. Category alignment does not prove every ASVS
requirement. Statuses below are evidence-limited: **verified** means the named
repository test/configuration was inspected and passed at its stated boundary;
**partial/open** means required evidence or operational control is missing;
**not applicable** has a reason.

## ASVS 5.0.0 Level 2 evidence map

| Area                                     | Current evidence                                                                                                                                                                                            | Status and remaining evidence                                                                                                                                                                                            |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Encoding, validation, and business rules | Global Nest validation rejects unknown DTO fields; auth/event/booking DTOs bound inputs; body parser has a 100 KiB cap; event filters and page sizes are bounded; React renders event/user strings as text. | **Partial.** Unit/HTTP/UI checks cover listed paths. No full ASVS requirement-by-requirement output-encoding review or independent XSS test was run.                                                                     |
| Authentication and session management    | Argon2id password hashing, JWT issuer/audience/expiry/claim validation, role guards, auth rate limits, and P5 in-memory bearer session have focused tests.                                                  | **Partial.** Existing feature tests pass at their recorded boundaries. Production key rotation/revocation, session abuse review, and production load tests remain open.                                                  |
| Access control                           | Backend JWT/role checks protect mutation and booking operations; ownership-aware P4-02 code exists in another worktree but is absent from this branch.                                                      | **Partial.** Route-level checks exist; P4-02 history/cancellation is not integrated here and PostgreSQL verification is missing. Do not infer authorization from frontend guards.                                        |
| API and web-service security             | Exact configured-origin CORS, no credential cookies, restrictive API CSP/security headers, runtime DTO validation, safe 500 responses, request IDs, and request receipt deadlines have focused tests.       | **Partial.** Local Nest/Express HTTP boundary only. Deployment TLS, frontend-host CSP, trusted proxy behavior, production request limits, and handler/database deadlines remain open.                                    |
| Cryptography and data protection         | Argon2id passwords; HS256 bearer JWT; decimal-string prices; no credentials in URLs or browser persistent storage.                                                                                          | **Partial.** No production key management/rotation, data-retention decision, or full encryption-at-rest/in-transit deployment evidence. TLS is not configured in this checkout.                                          |
| Database and injection resistance        | Prisma typed queries and PostgreSQL schema constraints; P4-01 transaction/concurrency integration tests were previously run on its phase branch.                                                            | **Partial.** Current P6 local PostgreSQL suite could not connect to `127.0.0.1:55432`; P4-02 transaction proof is also missing here. Database least-privilege roles and statement timeouts are not configured/evidenced. |
| Security configuration and dependencies  | Helmet and exact-origin CORS; CI workflow uses read-only permissions and pinned actions.                                                                                                                    | **Partial / failing dependency gate.** `pnpm audit --prod --audit-level high` reports high GHSA-7589-6fvf-x4pw via Prisma's exact `effect@3.20.0` pin. No override/suppression was applied. No remote Actions run.       |
| Logging and exceptional conditions       | Global safe exception filter preserves known client errors, sanitizes 5xx, and logs allowlisted JSON metadata; request ID is generated before parser/CORS. Focused tests assert secret markers absent.      | **Partial.** Focused checks pass. Central log transport, access/retention, alerting, adapter-level failures before middleware, and operational incident response are not tested.                                         |
| Availability and operations              | Route throttles, 100 KiB JSON cap, 10-second header receipt and 30-second full-request receipt limits; liveness/readiness routes.                                                                           | **Partial.** Shared limiter storage, trusted proxy rules, handler/DB timeouts, graceful-shutdown exercise, monitoring, backup/restore, and recovery runbook remain open.                                                 |

## OWASP Top 10:2025 risk review

| Category                                   | Project exposure and evidence                                                                                    | Open work                                                                                                                                             |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| A01 Broken Access Control                  | JWT/role guards and server-side booking subject usage are implemented for current APIs.                          | Integrate and PostgreSQL-verify P4-02 owner-scoped history/cancellation; test every protected route on the combined branch.                           |
| A02 Security Misconfiguration              | API headers, exact-origin CORS, explicit no-proxy trust, body bounds, and request timeouts are configured.       | Production TLS/edge, frontend CSP, trusted proxy, secrets, DB roles, and deployment settings remain absent.                                           |
| A03 Software Supply Chain Failures         | Frozen lockfile, SHA-pinned GitHub actions, read-only workflow permissions, and dependency audit step exist.     | High Prisma-transitive advisory remains; workflow has no remote execution; secret-scanning configuration is not evidenced.                            |
| A04 Cryptographic Failures                 | Password hashing and token signing/verification are implemented.                                                 | Production signing-key storage/rotation, TLS, and data retention/encryption choices remain open.                                                      |
| A05 Injection                              | Runtime allowlist validation, bounded fields, Prisma typed access, and React text rendering are present.         | No independent injection assessment; audit any future raw SQL, rich text, and external URL handling.                                                  |
| A06 Insecure Design                        | Booking uses a conditional inventory update and transaction; product excludes payments/seats/waitlists by scope. | Full cancellation lifecycle and cross-layer journey are not integrated/verified. No threat-model workshop or independent design review was performed. |
| A07 Authentication Failures                | Password hashing, JWT claim checks, auth rate limits, and in-memory frontend session are tested.                 | Production revocation/key rotation and operational login abuse monitoring remain open.                                                                |
| A08 Software or Data Integrity Failures    | Prisma migrations/constraints and locked dependency installation; workflow actions pinned to immutable commits.  | Migration workflow and dependency audit are unverified remotely; DB migration/runtime role separation is absent.                                      |
| A09 Security Logging and Alerting Failures | Safe 5xx structured records and generated request IDs pass focused HTTP tests.                                   | No centralized log sink, alert rules, retention/access policy, or admin audit trail.                                                                  |
| A10 Mishandling of Exceptional Conditions  | Safe global 5xx response and health/readiness differentiation; booking failures use explicit statuses.           | Full downstream failure-path, timeout, rollback, and operations alert behavior needs PostgreSQL/deployment evidence.                                  |

## Exclusions and release boundary

Payments, assigned seats, waitlists, messaging, file uploads, and external
integrations are outside the documented product scope and were not assessed as
implemented capabilities. Cookie CSRF is not applicable to the selected
bearer-token/no-cookie design; reassess if authentication changes. No claim is
made that the app is production-ready or conforms to ASVS Level 2. Before any
public exposure, complete the release-readiness controls in
[security readiness audit](security-readiness-audit.md), resolve the high
dependency advisory, and run the real PostgreSQL/remote CI and deployment
checks.
