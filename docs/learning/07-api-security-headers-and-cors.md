# API security headers and exact-origin CORS

## What problem this solves

Browsers make decisions based on response headers as well as response bodies.
Without a content policy, frame restrictions, or MIME-sniffing protection, a
browser may interpret or embed a response in ways the API did not intend.
Without an origin allowlist, a browser may let an unrelated website read an
API response on behalf of a visitor.

These controls protect the attendee's account, access token, booking data, and
event inventory at the browser/API boundary. They do not replace backend
authentication, role checks, ownership checks, DTO validation, or rate limits.

## Request and response flow

1. Backend startup reads `WEB_ORIGIN` and accepts one exact HTTP(S) origin.
   A path, wildcard, credentials, or malformed value fails configuration.
2. Helmet adds browser-facing headers to API responses. This API serves JSON,
   not the SPA's HTML, so its content policy denies document resources by
   default and blocks framing.
3. CORS checks the request's `Origin` against the configured SPA origin. Only
   that exact origin receives an `Access-Control-Allow-Origin` response.
   Cookie credentials are disabled; bearer tokens remain in the explicit
   `Authorization` header.
4. The request continues through the existing body-size limit, runtime DTO
   validation, route-specific throttles, JWT/role guards, and application
   service. CORS itself grants no server-side permission.

For example, a browser preflight from `http://localhost:5173` may continue to
the API, while a preflight from `https://attacker.example` receives no
allow-origin grant. A command-line client can still send a request; its
authorization is decided by the API guards.

## Why Helmet and a one-origin allowlist

Helmet is a small, maintained Express middleware that applies a coherent set
of security headers. Hand-writing each header risks omissions and inconsistent
browser directives. This API has one SPA origin today, so an exact origin
callback is easier to review than a wildcard or a broad regular expression.
No credentials mode is enabled because this product uses bearer tokens rather
than authentication cookies.

The trade-off is that a second frontend origin needs an explicit configuration
decision and test. The API currently disables HSTS in its local app middleware:
TLS termination belongs to the future deployment edge, and local development
uses HTTP. Production must configure HTTPS and an appropriate HSTS policy at
the trusted edge before public exposure. A restrictive CSP on JSON responses
does not prove the separately hosted SPA's HTML has a complete CSP.

## Verification and limitations

The HTTP tests inspect CSP and anti-sniffing/frame/referrer headers, then send
preflight requests from both the configured and unrelated origin. Unit tests
cover a default, a valid HTTPS origin, and wildcard/malformed/path-bearing or
credential-bearing values. These tests prove the configured Express middleware
responses; they do not prove HTTPS termination, browser behavior on every
supported browser, authorization, production proxy trust, or CSP on a separate
frontend host.

## Interview explanation

“CORS is a browser response-sharing policy, not authorization. We allow one
exact configured SPA origin, disable cookie credentials, and still enforce
JWT, role, and ownership checks on the API. Helmet provides consistent
response headers, including a restrictive policy suited to a JSON-only API.
The tests exercise both allowed and denied preflights and inspect emitted
headers; deployment TLS and frontend CSP remain separate release checks.”

## Practice questions

1. **Does CORS stop a script or curl client from sending requests?** No. It
   controls whether a browser exposes a response to page JavaScript. Server
   authentication and authorization remain necessary.
2. **Why use an exact origin instead of `*`?** The SPA is known and singular;
   an exact allowlist avoids granting response access to every website.
3. **Why is the Authorization header allowlisted?** The SPA sends the selected
   bearer-token contract in that header, and browsers ask permission for it in
   preflight.
4. **Why disable `credentials`?** This app does not authenticate with cookies.
   Enabling credentials would widen cross-site request behavior without a
   product need.
5. **What does `default-src 'none'` do here?** It denies resource loading by
   default if a browser treats an API response as a document; it is not a
   substitute for the separate SPA's CSP.
6. **Why do tests check `Access-Control-Allow-Origin` instead of only HTTP
   status?** A denied preflight can still receive an HTTP response; the header
   determines whether the browser grants cross-origin response access.
7. **Can this CORS policy protect booking ownership?** No. The controller and
   service must derive the attendee from the verified token and scope database
   operations by that identity.
8. **Why is HSTS not asserted on local HTTP?** HSTS belongs to the trusted
   HTTPS deployment boundary. Local HTTP development should not pretend to
   prove TLS or production proxy behavior.
9. **What should change when a second frontend domain is added?** Review the
   trust boundary, define an explicit bounded origin allowlist, and add
   positive and negative preflight tests before changing configuration.
10. **What evidence would prove browser support?** A real browser test against
    the deployed HTTPS origins, alongside API guard tests; Supertest alone
    verifies server headers but does not implement browser CORS enforcement.
