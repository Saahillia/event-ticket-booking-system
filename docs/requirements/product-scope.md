# Product scope and initial requirements

## Product idea

Build a web-based event discovery and ticket reservation platform for attendees and event administrators. The working product name is **Event Booking Platform**. The first release is intentionally focused on dependable event discovery, inventory-aware reservations, and booking management rather than payments or seat maps.

## Users and outcomes

### Attendee

- Register and sign in securely.
- Browse upcoming events and search/filter by name, venue, category, dates, and ticket price.
- Book one or more tickets only when the event has not started and enough inventory remains.
- View their own bookings and cancel a confirmed booking before the event starts.
- See clear validation and authorization errors without losing entered form data.

### Administrator

- Create, update, and remove event listings.
- Add inventory to an existing event.
- Receive clear conflict/validation feedback when an event code is duplicated or data is invalid.

Administrative authorization is a server-side role check. A public registration flow must not permit a user to grant themselves administrator privileges.

## Assessment-mandated capabilities

### Authentication

- `POST /api/auth/register`
- `POST /api/auth/login`
- Token-based authentication for protected operations.

### Events

- `POST /api/events` — administrator only.
- `GET /api/events` — upcoming events.
- `GET /api/events/search` — search/filter by name, venue, category, date range, or price range.
- `PUT /api/events/:id` and `DELETE /api/events/:id` — administrator only.
- Events have an ID, unique event code, name, venue, category, start date/time, ticket price, and available inventory.
- `POST /api/events/:id/add-seats` — administrator only.

### Bookings

- `POST /api/events/:id/book` with a positive whole-number ticket count.
- `GET /api/bookings/me` returns only the authenticated user's bookings.
- `POST /api/bookings/:id/cancel` is permitted only to the booking owner and before event start.
- A booking stores user, event, ticket count, booking-time unit price/total, booking timestamp, and `confirmed` or `cancelled` status.

## Business invariants

1. Event codes are unique; create/update conflicts return a clear client error.
2. Ticket count is an integer greater than zero and cannot exceed available inventory.
3. A rejected booking does not change inventory.
4. Events whose start time has passed cannot be booked.
5. Booking and inventory decrement are atomic; concurrent requests must never oversell.
6. Cancellation is an owner-only, pre-event state transition from `confirmed` to `cancelled`; it restores inventory exactly once.
7. Booking totals use the ticket price at the time of reservation, not the event's later price.
8. Search/list responses do not expose private user or credential data.

## Initial product decisions

- **No payment processing in the first release.** Bookings are reservations; payment, refunds, and checkout integrations are out of scope unless later requested.
- **No assigned seats.** Inventory is a count of available tickets.
- **Admin bootstrap must be controlled.** Public registration cannot grant an admin role. ADR-002 selects a controlled seed requiring explicit credentials from secure environment variables; never commit defaults or credentials.
- **Preserve booking history.** ADR-002 selects soft archival for event removal, retaining the event row and historical booking references. The behavior is implemented and PostgreSQL-tested in P3-01.
- **Time is stored and compared consistently.** Persist instants in UTC. P3-01 implements admin date/time entry in the administrator's browser timezone and conversion to an ISO UTC instant. No venue timezone is stored; viewers see their local time, and daylight-saving transitions follow browser behavior. See ADR-002 for the rationale and trade-off.
- **Indian UI presentation.** The owner selected `en-IN` presentation, 24-hour event times, and INR with the rupee symbol across the product, while retaining browser-local timezone display and date filtering. This changes formatting, not the underlying UTC instant or currency storage contract.

## Acceptance criteria for the first release

- An unauthenticated user can browse/search upcoming events but cannot book or access personal bookings.
- An attendee can register/sign in, book available tickets, and see an accurate booking total and status.
- Two simultaneous bookings cannot reduce inventory below zero.
- A failed/invalid booking leaves inventory unchanged.
- Only an administrator can manage events and increase inventory.
- Only the booking owner can cancel, cancellation is unavailable once the event starts, and repeated cancellation cannot restore tickets twice.
- Core behavior is covered by unit and PostgreSQL-backed integration tests; the primary user journeys are exercised end-to-end.
- Local setup, environment variables, migration/seed behavior, test commands, architecture decisions, and AI-use evidence are documented accurately.

## Not in initial release

Payment capture/refunds, seat maps, waitlists, email/SMS delivery, third-party event imports, multi-tenant organizers, advanced analytics, and production deployment are deferred. They should be designed as future capabilities only when a concrete requirement exists.

## Open decisions to resolve during implementation

- Whether a future admin journey needs an all-events/history list beyond the
  public upcoming list; P3-01 intentionally adds no admin-only list endpoint.
- Production logout/revocation, signing-key rotation, and refresh-token policy.

The owner selected bounded page/limit pagination (`page=1`, `limit=20`,
maximum page 10,000 and limit 50) for booking history, ordered newest first
with a stable ID tie-breaker and an explicit `{data,meta}` response. Missing
and non-owned cancellation IDs return the same generic `404` to avoid exposing
booking existence. The selection and rationale are recorded in the P4-02 card
and API LLD; backend implementation is in the separate Phase 4 worktree.

Event categories, code normalization, INR/decimal precision, public read access,
archival, P3-01 time entry, P3-02 search semantics, public read limits, and
Indian UI presentation are recorded in
[ADR-002](../decisions/ADR-002-product-and-domain-decisions.md). Do not reopen
those decisions without documenting the requirement and consequences.
