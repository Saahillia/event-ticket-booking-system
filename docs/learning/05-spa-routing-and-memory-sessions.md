# SPA routing and in-memory sessions

This note explains the P5-01 browser boundary: route selection, auth API
requests, and short-lived session state. The assessment asks for a React SPA;
separate URLs can still be rendered inside one downloaded browser application.

## Why routes belong in the browser app

A route gives each user task a direct address. `/login` can be opened from a
bookmark or refreshed, while `/events` remains the public discovery page. A
router also keeps back/forward navigation and unknown URLs consistent. This
project uses React Router, whose route components live under one `BrowserRouter`
in `main.tsx`; `App.tsx` maps paths to pages. Native History API code could avoid
a dependency, but it would require this project to maintain URL changes,
back/forward events, and route matching itself.

The current route tree is:

```text
/         -> event discovery
/events   -> event discovery
/login    -> sign-in form
/register -> registration form
*         -> not-found page
```

Every navigation link goes to a real route. The booking and admin pages remain
planned for their own work items.

## How sign-in data moves

When a visitor submits the sign-in form, `AuthPage` calls `login` in
`auth.api.ts`. The client sends the existing `{ email, password }` DTO to the
same-origin `/api/auth/login` endpoint. Nest validates the request and returns
the user summary and JWT access token. The frontend checks the response shape
and token expiry, then copies only the user ID, email, role, access token, and
expiry into the session context.

```text
form -> auth API module -> Nest auth endpoint
     <- validated response <-
       session context -> shared navigation
```

This is a useful example of a **trust boundary**: TypeScript types disappear
when JavaScript runs, so a response from HTTP is still `unknown` until runtime
checks inspect it. The client builds a new allowlisted object instead of
spreading the response. That prevents unexpected response properties such as a
password hash from being retained in UI state.

## Session lifetime and authorization

The access token lives in React memory. Sign-out sets the context to `null`; a
timer clears it at the JWT `exp` time; a reload creates a fresh provider with
no session, so the visitor signs in again. This avoids leaving a bearer token
in `localStorage` or `sessionStorage`, which JavaScript can read after an XSS
bug. In-memory storage still cannot protect a token from active same-origin
JavaScript while the page is open.

The browser decodes the token expiry only to schedule local cleanup. It does
not validate the signature or decide whether the caller may book or manage an
event. The Nest guards verify the token and role on every protected API request.
The role in React state is presentation data, never the security boundary.
Because this design uses an `Authorization: Bearer` header and no cookies,
cookie CSRF controls do not apply; XSS, HTTPS, production CORS, and security
headers still matter.

## Failure behavior and trade-offs

The auth page keeps the visitor signed out when the request fails, the API
returns a non-success status, the response cannot be parsed, or required fields
are invalid. It displays a client-safe message and leaves the form available
for recovery. The backend's limits still own abuse control; the frontend
surfaces `429` but does not treat client-side throttling as enforcement.

Memory-only storage trades persistent convenience for less exposure at rest.
There is no refresh token, cookie, or server-side logout/revocation endpoint in
this slice. The token may remain valid at the server until expiry after local
sign-out, so logout means “forget this token in this browser tab,” not revoke it
globally.

## Verification and limits

P5-01 tests route rendering, auth requests, successful session state,
allowlisted response handling, logout, reload, expiry, HTTP errors, and network
failure. The final frontend suite passed 60 tests; frontend lint, typecheck,
build, and `git diff --check` passed. These checks use mocked HTTP responses;
they do not establish a live browser-to-API journey or production security.
The expiry test was added after the session implementation existed, and its
earlier short-token attempt did not prove a valid Red result. P5-01 remains
Implemented—unverified for the required TDD chronology.

## Interview talking points

- A SPA can have multiple browser routes; each route is a different view in one
  client application.
- Runtime validation protects the boundary where HTTP data enters typed code.
- A bearer token in memory reduces persistence exposure but remains available
  to active JavaScript in the same page.
- The API must enforce roles and ownership because browser state is controlled
  by the caller.
- Local logout clears UI state; it is not server-side token revocation.

## Practice questions

1. **Why use a router instead of one component with conditional rendering?**
   Routes make direct links, browser history, and not-found behavior explicit.
2. **Why can’t the TypeScript `AuthResponse` type validate `response.json()`?**
   Types are erased at runtime; network data must be checked as `unknown`.
3. **Why copy fields into a new object instead of spreading the server result?**
   The allowlist prevents unexpected or sensitive response fields from entering
   application state.
4. **What happens to this session after a page reload?**
   The React provider starts empty, so the visitor signs in again.
5. **Does hiding an admin link protect the admin API?**
   No. The backend must verify the bearer token and admin role on each request.
6. **What does local sign-out do to the JWT on the server?**
   Nothing in this design; it removes the browser's in-memory copy. Server-side
   revocation is not implemented.
7. **Why do cookie CSRF controls not apply to this bearer-token flow?**
   The browser does not attach an authentication cookie automatically; the app
   explicitly sends the bearer header. XSS and transport security still apply.
8. **What is the purpose of reading `exp` in the browser?**
   It schedules local UI cleanup. The backend still verifies the signature and
   expiry before accepting protected requests.
