# Lesson 8: safe errors, request IDs, and HTTP timeouts

This lesson explains three small HTTP-boundary controls that solve different
problems: safe error responses prevent internal details from reaching clients,
request IDs let an operator connect a response to a safe log record, and
receive timeouts limit how long a client can take to send headers and a body.
None replaces authentication, authorization, database constraints, or a
production operations plan.

## Error responses and logs

An exception may contain SQL text, file paths, host names, user input, or
credentials included by a lower-level error. Sending that text to an arbitrary
client can disclose internals. Logging the whole request or exception is not
a safe alternative: it can put tokens, passwords, and personal data into log
storage.

`SafeExceptionFilter` is the HTTP boundary. It keeps known client errors as
their existing status and response body, while converting unexpected errors
and server errors to a generic `500` body. For server errors it writes a JSON
record with a fixed allowlist: request ID, method, query-free path, status,
and a bounded error category/code. For example, the known `EAI_AGAIN` code is
logged as `database_connection`; a code the filter does not recognize becomes
`unknown`. The filter reads only an own string-valued `code` property and never
copies the exception name, message, stack, SQL, host, or connection string.
The test deliberately sends synthetic secret markers in the query, body,
authorization header, and thrown error, then asserts they are absent from the
response and log. It also sends a Prisma-shaped but unreviewed code (`P9999`)
and verifies that the filter records only the fixed `unknown` values; matching
a code-shaped pattern is not enough to trust it.

The filter is not a replacement for a production logging platform. The
application still needs an operator-owned destination, retention policy,
access control, alerting, and protection for logs at rest.

## Request IDs

`requestContextMiddleware` creates a UUID before body parsing and CORS can
short-circuit a request. It ignores a client-provided `X-Request-Id`, so an
attacker cannot inject newlines, forge correlation, or create misleading
records. The response includes the generated ID; CORS exposes that header to
the configured browser origin so support tools can report it.

```text
Browser -> request ID middleware -> parser / CORS / route -> response
                 |                                  |
                 +------ safe error log <------------+
```

The ID is correlation metadata, not proof of identity or authorization. It
does not let a caller read logs, and it does not identify the user. If
distributed tracing is later introduced, its trust boundary and propagation
rules need a separate decision.

## HTTP receive timeouts

The Node HTTP server uses `headersTimeout = 10 seconds` and
`requestTimeout = 30 seconds`. The first limits header receipt; the second
limits receipt of the complete request. They address slow-client resource
abuse before Nest controllers run. A separate 100 KiB JSON limit bounds body
size.

These values are not a handler deadline. Once a request has been dispatched,
they do not cancel business logic, a Prisma call, or a PostgreSQL transaction.
Database connection/statement timeouts and application-level deadlines need
their own settings and tests. A reverse proxy may also have independent
timeouts and must be configured consistently for deployment.

## Why use these boundaries

The project already uses Nest with Express and Node's built-in HTTP server.
The middleware, exception filter, and server settings use those existing
boundaries, avoiding a second HTTP framework or a new observability package.
The trade-off is that the current structured record is deliberately small;
operators get less debugging context, but sensitive values are not copied into
logs by default. Adding a machine code is useful only when its values pass a
strict allowlist; serializing the whole exception would make arbitrary error
properties a log-injection and data-disclosure path.

## Verification and evidence

Focused HTTP tests verify generated/overridden request IDs, an allowed CORS
preflight response, safe unexpected-error output, allowlisted database error
codes, rejected arbitrary and Prisma-shaped codes, preserved 400 behavior, and the exact timeout
values on the Node server. The preflight ID test first failed
because CORS returned before request middleware; moving request context before
the parser and CORS made it pass. Broader test, lint, typecheck, and build
results are recorded in the P6 card. The checks do not prove deployment TLS,
log shipping/retention, database query cancellation, or production proxy
behavior.

## Interview explanation

“I put request correlation and error sanitization at the HTTP boundary. The
server creates the ID before middleware that can end the request early. Known
client errors keep their contract; unexpected failures return a generic 500
and log fixed metadata plus only allowlisted infrastructure codes. That gives
operators a useful error family without copying a database message or host
into the log. Node receive timeouts protect the parser from slow clients, while
DB and handler timeouts remain separate controls.”

## Practice questions with model answers

1. **Why not return `exception.message` in every 500 response?** It may contain
   database, filesystem, or secret-bearing details. A generic response avoids
   disclosure while a restricted operator log keeps minimal correlation data.
2. **Why preserve a known 400 response?** It is part of the client contract and
   gives a safe actionable validation message. The filter only sanitizes server
   failures, not expected client feedback.
3. **Why generate the request ID on the server?** A client value is
   attacker-controlled and could forge or poison log correlation. A generated
   UUID gives the service a trustworthy local correlation key.
4. **Is a request ID an authentication credential?** No. It is public response
   metadata and grants no access to logs or protected resources.
5. **Why must middleware run before CORS?** A successful preflight can end
   inside CORS without reaching a route. Earlier request context ensures the
   short-circuited response also gets an ID.
6. **What does `requestTimeout` stop?** It bounds receipt of a complete HTTP
   request. It does not abort a controller or database query after dispatch.
7. **How does the body-size limit complement the timeout?** The size limit
   bounds bytes buffered; the timeout bounds how long those bytes may take to
   arrive. Either control alone leaves a different resource-exhaustion path.
8. **Why log a path without its query string?** Query parameters often carry
   search terms, identifiers, or accidental secrets. The route path gives
   operational context without copying those values.
9. **What would need review before production?** TLS termination, trusted
   proxy configuration, shared rate-limit storage, database timeouts and
   roles, log access/retention/alerting, and integration tests against the
   deployed topology.
10. **How would you prove a DB timeout?** Configure it at the database/client
    boundary and run a PostgreSQL-backed test that holds a query past the limit
    and observes cancellation/rollback. A mocked service test cannot prove it.
