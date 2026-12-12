# Attendee and administrator journeys

## What the browser is responsible for

The SPA connects existing forms and domain APIs into complete screens. The
attendee can reserve an event, review bookings, and request cancellation. The
administrator can create or edit an upcoming event, add inventory, and archive
an event. The browser owns presentation and request state; PostgreSQL-backed
API services own identity, inventory, booking ownership, and event rules.

The browser flow is:

```text
React route/page
  -> feature API client (validate response and map safe fields)
  -> bearer token from in-memory SessionContext
  -> NestJS route and runtime DTO validation
  -> application service / Prisma transaction
  -> PostgreSQL
  -> response DTO
  -> page refreshes server state
```

This keeps an important rule clear: an attendee cannot make a booking true by
changing React state, and an administrator cannot change an event by showing
an admin button. Each user action must reach the server, which checks the
caller, validates input, changes persistent state, and returns the result.

## Attendee booking and history

On discovery cards, an anonymous visitor gets a sign-in link. An attendee gets
the existing bounded `BookTicketsForm`; an administrator sees no attendee
booking control. The form posts the requested integer ticket count with the
memory-only bearer token. The server returns the actual booking receipt; on
success, the page refreshes event availability from the events API. If the
server returns an inventory conflict or the token has expired, the page shows
the safe error and does not invent success.

`/my-bookings` is attendee-only at the UI level. It requests a bounded page
without sending an owner ID. The server derives the owner from the validated
JWT subject. The frontend checks the response shape and constructs a new object
from the documented allowlist, so an unexpected `userId`, password hash, or
internal field cannot pass into page state. The page supports loading, empty,
error/retry, pagination, confirmed, and cancelled states. It hides history if
the user changes, signs out, or receives an unauthorized response.

Cancellation asks for confirmation, disables the action while the request is
pending, and refreshes booking history from the server after success. A
confirmed booking whose event has started has no cancel action. This display
check improves usability; only the backend transaction can enforce the event
time, owner, one-time state change, and inventory restoration safely when two
requests race.

## Administrator event management

`/admin/events` uses the session role to decide which navigation and page to
show. This is not an authorization boundary: all mutation requests still carry
the bearer token and backend guards require the administrator role. The page
reuses the already-tested event forms, then calls the established `POST`,
`PUT`, add-seats `POST`, or archive `DELETE` endpoint. It refreshes the public
upcoming-event page after a successful change, keeping the server as the
source of truth.

The management list deliberately uses the existing public upcoming-events
endpoint. That means archived and past events are not manageable in this
screen. Adding an admin-only all-events endpoint would be a separate product
decision and was excluded by the existing P3-01 scope. Archive is a soft
delete, so existing booking history remains intact.

## Why typed clients and explicit page state

TypeScript describes expected response shapes at compile time but does not
validate JSON received over HTTP. Each client therefore checks runtime types,
date and price formats, and required fields before passing a response to React.
The history client goes further and copies only approved fields. This creates a
small trust boundary at the network edge.

Pages keep transient loading, error, selection, and confirmation state locally.
Bookings and events are re-read after mutations instead of updated optimistically.
This may feel slower than changing the screen immediately, but it avoids
displaying inventory or booking status that the server rejected. The trade-off
is an extra read request after each successful write; route-specific limits
bound those calls.

## Security and failure paths

- No password or bearer token is put in a URL, local storage, session storage,
  or logs. HTTPS is still required in deployment.
- Client role checks only control navigation. NestJS authorization protects
  direct requests.
- Booking history does not accept a caller-supplied owner ID. The server must
  apply ownership in its query and use a generic not-found response for another
  user's booking identifier.
- A failed write leaves server state unchanged in the UI. The page keeps an
  actionable error, and the user can retry deliberately. Mutation requests are
  not retried automatically.
- `AbortController` prevents an old history response from replacing the current
  user's screen after navigation or sign-out.
- React escapes event names, venue names, and server messages as text. Do not
  use `dangerouslySetInnerHTML` for event content.
- UI mocks prove request wiring and visual states only. They do not prove
  PostgreSQL transaction atomicity, owner isolation, role enforcement, or
  concurrency correctness; those claims need backend integration tests.

## Verification recorded for this slice

The Phase 5 frontend checks pass: `pnpm --dir frontend lint`,
`pnpm --dir frontend typecheck`, `pnpm --dir frontend build`, and
`pnpm --dir frontend test` (18 files, 84 tests). These include typed client
request/response checks and page tests for anonymous route gates, empty and
error states, booking confirmation, history, cancellation confirmation, and
admin create/add/archive flows. The frontend assessment TDD chronology is not
fully inspectable because no separate test-only and implementation commits
exist. P4-02's PostgreSQL tests could not run because its isolated local test
server was unavailable. No coverage command or real browser-to-API booking
journey was run.

## Interview practice

1. **Why does the backend, not the React page, decide if a booking is allowed?**
   A caller can modify browser code or send HTTP directly. The backend checks
   the verified identity, request bounds, inventory, and event state at the
   trusted boundary.
2. **Why does history omit an owner ID parameter?** The authenticated JWT
   subject already identifies the caller. Letting the caller choose an owner
   creates an IDOR risk and adds no useful capability.
3. **What does a frontend response validator add if TypeScript already has
   interfaces?** Interfaces are removed at runtime. JSON is external input, so
   the client still needs to check the shape before trusting it.
4. **Why refresh after a successful booking or inventory change?** The server
   is authoritative and another user may have changed inventory concurrently.
   Re-reading avoids treating a client guess as persisted state.
5. **Why does hiding an admin link not secure an admin API?** A caller can
   construct the request manually. The backend role guard must reject that
   request independently of the page.
6. **What does an HTTP mock prove, and what does it not prove?** It proves the
   page sends the expected request and reacts to response states. It cannot
   prove a database transaction, SQL constraint, or concurrent request outcome.
7. **Why ask for confirmation before archiving or cancelling?** These actions
   alter persistent state and can surprise the user. Confirmation reduces
   accidental activation; server rules still decide whether the action is
   valid.
8. **What should happen if an old request returns after sign-out?** Abort it
   when possible and associate displayed data with the current session/page so
   old-user data is not rendered under a new session.
9. **Why does the admin page list only upcoming public events?** The current
   event API exposes that bounded list. An all-history admin endpoint would add
   a new contract and should be approved and tested separately.
10. **How would you prove cancellation returns inventory only once?** Use a
    PostgreSQL integration test that sends two concurrent cancellation
    requests, asserts one state transition, and reads the final booking status
    and inventory. A mocked Prisma call count is insufficient.
