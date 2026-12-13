# Security baseline

**Status:** Required design and implementation baseline. A listed control is a
requirement, not a claim that the current application already implements it.
Review this document for every feature and update it when an approved design
changes.

See the [security readiness audit](security-readiness-audit.md) for the
current code-evidence matrix. The baseline below defines the target controls;
the audit distinguishes them from controls that exist today.

## Security goals and boundaries

Protect accounts, booking ownership, event inventory, database credentials,
and service availability. The browser is an untrusted client. The NestJS API
must validate input and enforce every access rule; UI hiding, TypeScript types,
CORS, and opaque IDs are not security controls.

The frontend communicates with the API over HTTPS in deployed environments.
Only the backend connects to PostgreSQL. Minimize collected personal data and
keep it out of logs, error responses, screenshots, and AI prompts.

## Authentication and authorization

- Hash passwords with Argon2id using a maintained implementation and reviewed
  parameters. Never store or log plaintext passwords.
- Validate and normalize registration/login input. Use generic login failures
  so responses do not reveal whether an account exists.
- Sign short-lived access tokens with a high-entropy secret or managed signing
  keys kept outside source control. Validate signature, issuer, audience,
  expiry, and intended token use.
- Decide and document token storage before frontend authentication. Avoid
  long-lived credentials in browser storage. If cookies are chosen, set
  `HttpOnly`, `Secure`, and an appropriate `SameSite` policy, and implement
  CSRF protections for state-changing requests.
- Public registration must never accept or infer an administrator role.
  Bootstrap the first administrator through a controlled, documented
  operational path.
- Enforce admin roles and booking ownership in backend guards/use cases for
  every request, including direct API calls. Do not trust a role, owner ID, or
  price supplied by the browser.
- Define logout, token expiry, key rotation, and revocation/refresh behavior
  before production; do not add refresh tokens without a threat-model reason.

## Input validation and API responses

- Validate all path parameters, query parameters, headers, and request bodies
  at runtime with DTO allowlists. Reject unknown fields and malformed values.
- Bound string length, page size, date ranges, numeric ranges, and request body
  size. Normalize event codes and emails consistently; specify case behavior.
- Validate ticket counts as bounded positive integers and prices as
  non-negative fixed-precision values. Check event state and inventory again
  inside the database transaction.
- Use safe response DTOs that do not serialize password hashes, token data,
  internal persistence fields, or other users' information.
- Return clear client-safe validation/conflict errors. Never return stack
  traces, SQL, connection strings, framework internals, or secrets to clients.
- Keep React's default output escaping. Do not render untrusted content with
  `dangerouslySetInnerHTML`; sanitize only if a documented rich-text feature
  requires it.

## SQL injection and persistence safety

- Prefer Prisma's typed, parameterized query APIs. Parameters must remain data,
  never executable SQL.
- Never build SQL by interpolating user-controlled values or pass them to
  unsafe raw-query APIs. If raw SQL is necessary, use parameter binding and
  review it explicitly. Dynamic identifiers/order clauses must come from a
  strict allowlist; identifiers generally cannot be parameterized.
- Enforce critical invariants in PostgreSQL as well as application logic:
  unique event code, foreign keys, positive ticket counts, valid statuses, and
  appropriate non-negative inventory constraints.
- Use a transaction and an atomic conditional update or equivalent concurrency
  control for booking/cancellation. The operation must fail without partial
  writes if the event has started, inventory is insufficient, ownership
  fails, or a booking is already cancelled.
- Snapshot the booking price in the transaction. Never recalculate historical
  booking totals from a later event price.
- Use a least-privilege application database role. Keep schema/migration
  privileges separate from runtime privileges where the deployment supports
  it. Do not expose PostgreSQL publicly without a documented need and network
  controls.
- Review migrations for data loss and locking impact. Back up production data
  and have a tested recovery process before destructive changes.

## Rate limiting and abuse resistance

- Apply rate limits to all public routes, with stricter limits for registration,
  login, and other expensive or abuse-prone operations.
- Define limits per route and threat model; do not invent one global number and
  assume it is safe for every endpoint. Make configuration and rejected-request
  behavior explicit and testable.
- Use a shared/distributed limiter store for horizontally scaled production
  instances. In-memory counters are not an effective production limit across
  replicas.
- Return HTTP `429` and a suitable `Retry-After` value. Avoid responses that
  reveal account existence. Consider both source network and account-level
  signals without enabling trivial account-lockout denial of service.
- The current auth API defaults to 5 registration and 10 login requests per
  15 minutes per client IP, with validated environment overrides. The P7
  deployment work adds an optional PostgreSQL shared store and requires it
  when `NODE_ENV=production`; Vercel client IPs are taken from Vercel's
  platform-overwritten `x-vercel-forwarded-for` header. This is locally
  implemented and PostgreSQL-tested, but hosted multi-invocation behavior
  remains unverified. See the [deployment runbook](../deployment/vercel-neon-runbook.md).
- The Express API caps parsed JSON request bodies at 100 KiB. Preserve
  endpoint-specific limits for future routes rather than relying on this cap
  as the only input validation.
- Bound pagination, query complexity, body sizes, and expensive search work.
  Add monitoring for limit trips and tune against legitimate traffic.

## Browser and transport protections

- Require HTTPS in production; never send credentials or bearer tokens over
  cleartext public connections.
- Restrict CORS to known frontend origins and required methods/headers.
  CORS is a browser policy, not authentication or a firewall.
- Configure maintained security headers, including a Content Security Policy
  appropriate to the app. Avoid permissive inline-script policies.
- If cookie authentication is used, apply CSRF protection to state-changing
  requests. Keep cookie settings and CORS credentials mutually consistent.
- Prevent open redirects and unsafe URL handling. Render event/user content as
  text unless a safe, reviewed rich-content requirement exists.

## Secrets, configuration, and local development

- Keep `.env`, `backend/.env`, production credentials, private keys, and tokens
  out of Git, logs, screenshots, and chat history. Commit placeholders only.
- Keep test fixtures obviously synthetic and non-secret-shaped. To test request
  size limits, place generated padding in an unrelated field instead of
  constructing oversized password/token values that can trigger secret
  scanners or normalize credential-like test data.
- Store deployment secrets in the hosting platform's secret manager and limit
  access to the services/jobs that need each secret.
- Rotate credentials immediately if exposed; do not copy credentials into
  documentation or ask the user to paste them into source files.
- Use the root `.env` only for local Docker Compose PostgreSQL settings and
  `backend/.env` for backend runtime values. Hosted PostgreSQL credentials
  belong in the deployed backend's secret environment, not in frontend
  variables.
- The current Compose configuration is local-development scaffolding: it has
  local fallback credentials and publishes PostgreSQL port 5432. Do not deploy
  it unchanged to an untrusted network. Before production use, remove unsafe
  defaults, inject strong secrets, and restrict database network exposure.

## Errors, logs, monitoring, and availability

- Use structured logs and request/correlation IDs. Exclude passwords, tokens,
  connection strings, authorization headers, and unnecessary personal data.
- Generate request IDs at the server boundary; do not trust a caller-supplied
  value as the canonical ID. Expose the ID to browser clients only when CORS
  allows the configured frontend origin. Keep error logs to an explicit
  metadata allowlist and omit query strings, bodies, exception messages, and
  stack traces.
- Ensure unexpected errors are observable by operators but sanitized for
  clients. Do not silently catch failures or report success after a failed
  operation.
- Bound HTTP header and request-body receipt time separately from handler,
  database statement, and connection timeouts. Node's `headersTimeout` and
  `requestTimeout` limit receipt of a complete request; they do not cancel
  work already dispatched to application or database layers.
- Separate liveness from readiness. Readiness should report whether required
  dependencies are available without leaking connection details.
- Configure database connection/time limits and graceful shutdown. Add
  production backups, restore drills, and an incident/credential-rotation
  procedure before launch.
- Document any personal data retained, its purpose, retention/deletion
  behavior, and access controls before adding it.

## Dependencies and release controls

- Use the checked-in pnpm lockfile for reproducible installs. Prefer maintained
  packages and add dependencies only for a clear need.
- Review package provenance, permissions, maintenance, and transitive risk
  before installation. Do not approve arbitrary install/build scripts merely
  to make an install pass.
- Add dependency and secret scanning to CI when CI is introduced. Keep runtime
  and development dependencies appropriately separated.
- Apply database migrations as a controlled deployment step; do not let every
  application replica race to change schema at startup.
- Keep development, test, and production credentials and data isolated.

## Security verification checklist for each feature

- [ ] Unauthenticated, wrong-role, and wrong-owner requests are tested.
- [ ] Invalid, extra, oversized, and boundary inputs are tested.
- [ ] SQL/data access is parameterized; no untrusted string reaches an unsafe
      SQL path.
- [ ] Sensitive fields are absent from API responses, logs, and test output.
- [ ] State-changing operations are atomic and leave no partial state on
      failure.
- [ ] Abuse-prone routes have an explicit rate-limit policy and tests.
- [ ] Relevant security and operational documentation is updated.
- [ ] Focused tests, lint, type-check, and build results are reported accurately.

This baseline is intentionally technology-neutral where the exact product
decision is still open. Record a focused ADR when a choice materially changes
the threat model or deployment behavior.
