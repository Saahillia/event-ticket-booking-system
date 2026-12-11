# P3-02: Public event discovery and search

**Status:** The first browser feedback was incorporated into a warm-editorial
visual refinement. Follow-up feedback requested a control to organize the
existing search filters; that disclosure and directional arrow are implemented
and locally verified. The owner reviewed the final filter presentation and
approved it. P3-02 is verified at the boundaries recorded below.

## What this slice builds

An anonymous visitor can retrieve future, non-archived events, narrow the list
by optional criteria, and move through bounded pages. The browser shows an
accessible loading state, event cards, a no-results state, validation messages,
recoverable API errors, and pagination.

The browser-to-database flow is:

```text
Search form
  -> typed frontend API boundary
  -> same-origin /api request (Vite proxy in development)
  -> Nest controller, public-read throttle, and runtime DTO validation
  -> EventsService query orchestration
  -> typed Prisma filters and PostgreSQL
  -> allowlisted page response
  -> frontend response-shape validation
  -> accessible event cards and page controls
```

The controller owns HTTP concerns; `EventsService` composes the business
predicates and performs persistence reads. Prisma generates parameterized SQL
from typed filters. The browser never connects directly to PostgreSQL.

## Why this design

- **Public GET routes:** ADR-002 selected public event discovery. This keeps
  browsing friction low; event mutations remain admin-protected and bookings
  will require an authenticated attendee in P4.
- **Two explicit read routes with shared query logic:** `/api/events` is the
  ordinary upcoming list and `/api/events/search` is the filtered query. Both
  delegate to one shared page query, so filtering does not fork archive,
  upcoming, ordering, count, or pagination rules. A single filter-heavy route
  would also work, but the explicit search route makes the API intent easier
  to read and test without adding a generic query framework.
- **AND-combined filters and stable ordering:** every supplied filter narrows
  the same result set. `startsAt ASC, id ASC` gives a deterministic tie-breaker
  when two events start together. Bounded offset pagination (up to 50 records
  and page 10,000) fits the selected page-number UX; cursor pagination may be a
  better future choice for very large, rapidly changing datasets.
- **Runtime DTO validation:** TypeScript types disappear at runtime. The
  backend therefore validates filter allowlists, category, explicit-offset
  timestamps, decimal strings, pagination bounds, and reversed ranges before
  database work. The UI repeats basic checks for usability, but backend
  validation remains authoritative because callers can bypass the browser.
- **Viewer-local dates, UTC API instants:** a date input describes a whole
  calendar day in the viewer's timezone. The browser converts local midnight
  to an ISO instant and converts the end date to the final millisecond of that
  local day. The server compares instants; it does not force Indian Standard
  Time on visitors. DST changes are handled by local calendar-date arithmetic
  before conversion.
- **Exact decimal-string prices:** the API keeps PostgreSQL `Decimal` values as
  decimal strings. The UI uses `BigInt` only for rupee grouping and appends the
  two paise digits from the original string. This avoids converting money to a
  JavaScript binary float. A decimal arithmetic package would be useful for
  calculations, but display-only grouping does not justify a new dependency.
- **Small frontend boundary:** a typed API module serializes query parameters
  and checks the response shape; the page owns form and request state. An
  application-wide query library or router would add dependencies without
  enough current pages to justify them. P5 can introduce shared route/session
  infrastructure when those journeys are implemented.
- **Same-origin development proxy:** `/api` is proxied by Vite to the local
  backend. This keeps browser requests same-origin during development without
  putting a secret in a Vite variable. A deployment with separate origins must
  configure routing and the backend CORS allowlist deliberately.

## Visual refinement after browser feedback

The owner asked that the first page feel like a real ticket-discovery product,
not a placeholder, and selected a warm-editorial direction. The update adds a
clearer hero hierarchy, an original CSS ticket illustration and ambient
gradients, a translucent but readable filter surface, more distinct event
cards, and a working in-page jump to the listings.

The gradients and ticket artwork are authored locally in CSS/markup instead of
loading a stock image. This avoids a third-party network request, uncertain
image rights, and an external asset that could slow or fail to load. A restrained
glass effect is used on the filter panel only; event cards remain mostly solid
so event names, dates, and prices keep clear contrast. CSS transitions and
small entrance effects add feedback without another animation library, and
`prefers-reduced-motion` disables those effects for visitors who request less
motion.

The visual update adds no API fields, routes, or product behavior beyond the
existing discovery page. Login, admin navigation, and booking are deliberately
not represented by fake buttons or dead links; their API/session work belongs
to later cards.

## Organizing the existing filters

The owner asked for the useful filters to be easier to find and selected a
single **Filters** control that reveals the current options. The page already
supports event name, venue, category, viewer-local date range, and min/max
price; duplicating those criteria or adding unrequested options would change
the search scope without a product requirement. A collapsed-by-default panel
keeps the event list prominent, while the explicit `aria-expanded` and
`aria-controls` attributes expose the disclosure state to assistive technology.
The decorative arrow points down while collapsed and rotates upward while
expanded; its transition is disabled for `prefers-reduced-motion`. This visual
cue supplements, rather than replaces, the semantic expanded state.

The control only hides or reveals the existing form. React retains draft values
while the panel is closed, and Search still submits the same bounded criteria
through the same frontend API client to the validated public endpoint. Clear
still resets criteria and requests the ordinary upcoming list. A permanently
visible form would avoid an extra click but take more initial screen space; a
new filter API would increase scope without improving this request. No server,
database, or security boundary changed: backend DTO validation, Prisma
parameterization, pagination bounds, and public-read throttling remain the
enforcement controls.

## Failure and security boundaries

- Event data is public, but request cost is bounded by the query DTO and
  page/limit caps. Read and mutation routes have separate per-route limits.
- The public read limit defaults to 60 requests per 15 minutes per direct peer
  IP and route. Express proxy trust remains disabled, so forwarded headers
  cannot choose the rate-limit identity. Nest's default in-memory store only
  protects one process; it is not a multi-instance production control.
- Search terms are passed as Prisma filter values, never interpolated into
  SQL or used as sort expressions. No user-controlled ordering is accepted.
- The response exposes only event fields intended for public discovery. The
  frontend validates response shape and renders strings as React text; it does
  not use raw HTML rendering.
- `AbortController` cancels obsolete browser requests and prevents stale
  responses from replacing the latest search. It is a UI correctness measure,
  not a substitute for server-side limits.
- Page and count queries run in parallel. Under concurrent event changes, a
  response can briefly reflect slightly different snapshots; strict snapshot
  consistency would require a transaction and an isolation decision, which
  is not necessary for this public discovery view.
- The app remains incomplete: booking, attendee session wiring, admin routing,
  production TLS/proxy configuration, distributed throttling, and operational
  readiness are separate work.

## Verification at the browser-feedback checkpoint

The following checks passed:

- `pnpm --dir backend test`: 51 unit/module tests.
- `pnpm --dir backend test:e2e`: 40 mocked HTTP tests, including public route
  validation and rate-limit behavior.
- `pnpm --dir backend test:postgres`: migration applied to the guarded loopback
  test database; 17 PostgreSQL integration tests passed across 3 test files.
- `pnpm --dir frontend test`: 33 UI, API-boundary, date-range, and price
  formatting tests.
- Backend and frontend typechecks passed.
- Frontend lint passed. Backend lint passed with two existing
  `unbound-method` warnings in `backend/src/app.controller.spec.ts`.
- Backend and frontend builds passed.
- The local browser page loaded through Vite and rendered a sample event from
  the isolated PostgreSQL test database. The revised warm-editorial page was
  reopened in the integrated browser; the owner-requested Filters control
  opened the existing criteria, and submitting an event-name filter returned
  the matching event from the local API. The arrow was visually checked in
  both disclosure states, and the owner approved the final presentation.

The PostgreSQL run verifies real query/filter/order/count behavior against
PostgreSQL; the mocked HTTP and frontend tests do not establish that claim by
themselves. The browser preview is a local development checkpoint, not a
production or complete booking-journey test.

## Check your understanding

Try answering before reading the model answers.

1. Why does the controller not construct Prisma filters directly?
2. Why combine filters with AND rather than OR for this search form?
3. Why sort by both event start time and ID?
4. Why does the backend validate filters even though the React form validates
   them first?
5. What does the Vite `/api` proxy do, and why is it not an authorization
   control?
6. Why are date-only inputs converted in the browser's local timezone?
7. Why is ticket price a decimal string in the API instead of a JSON number?
8. What would need to change before the current in-memory rate limiter could
   protect multiple API replicas?

### Model answers

1. The controller adapts HTTP inputs and delegates orchestration; keeping query
   rules in the service makes them cohesive and testable outside the controller.
2. AND means every selected criterion narrows the same set, matching how users
   expect combined filters to behave. OR could return events that match only
   one selected criterion.
3. Start time gives chronological order. ID is a deterministic tie-breaker, so
   adjacent pages do not arbitrarily reorder events with equal start times.
4. Browser code is untrusted and can be bypassed. Runtime backend validation
   protects the database and API contract for every caller.
5. The proxy forwards local browser `/api` requests to Nest and keeps them
   same-origin. It does not authenticate callers or enforce roles; backend
   guards and validation do that.
6. The accepted product decision makes a date filter mean the viewer's
   calendar day. The browser turns that local-day interval into absolute UTC
   instants the server can compare consistently.
7. JSON numbers are IEEE-754 binary floating-point values and cannot represent
   every decimal currency amount exactly. A string preserves the exact
   `Decimal(10,2)` value across the API boundary.
8. Use a shared rate-limit store and configure trusted proxy handling only for
   known infrastructure. Test the deployed multi-instance behavior; local
   in-memory counters are process-local.

## Interview practice

**How would you explain the API flow?** A concise answer is: “The browser sends
bounded search criteria to a Nest endpoint. A DTO validates the runtime input,
the controller delegates to a service, and the service composes typed Prisma
filters for the upcoming and non-archived event set. The API returns a
safe, paginated DTO, and React validates and renders it with explicit
loading/error/empty states.”

**Why not use raw SQL for search?** The current filters map directly to Prisma
operators, so typed query construction gives parameterization and clearer
maintenance without a raw-SQL escape hatch. If profiling later showed a query
Prisma could not express efficiently, a narrowly scoped, parameterized SQL
query could be considered with PostgreSQL-backed verification.

**What is the main scale limitation?** The in-memory throttle does not share
state between replicas, and offset pagination becomes more expensive at high
page numbers. Before scaling, measure real traffic, add shared throttle
storage, configure trusted proxies, and consider cursor pagination or search
indexes based on observed query plans.
