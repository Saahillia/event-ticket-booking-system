# P4-01: Atomic ticket booking and price snapshots

**Status:** The attendee booking API and reusable form/API components pass
HTTP, PostgreSQL, and component tests. The work item remains
Implemented—unverified because its assessment-required TDD chronology is not
inspectable. The form is intentionally not mounted in the SPA until P5
provides the in-memory session and route wiring. Booking history and
cancellation are separate P4-02 work.

## What the feature does

An authenticated attendee can reserve a positive ticket count for an active,
upcoming event. PostgreSQL decrements the event inventory and stores a booking
with the exact unit price and total captured at the time of reservation. A
failed reservation must not leave a partial inventory change or booking row.
No payment is collected.

## The concurrency problem

An application-level read-then-write check is unsafe:

1. Two requests both read that an event has 3 tickets.
2. Both decide that a request for 2 tickets is valid.
3. Both decrement based on the stale value.

The database must enforce the condition together with the change. The service
uses Prisma's typed `updateManyAndReturn` inside a PostgreSQL transaction:

```text
UPDATE one event only when:
  id matches
  event is not archived
  event start is still in the future
  available tickets >= requested count
and decrement inventory in that same statement
```

For two simultaneous requests of 2 against inventory 3, PostgreSQL serializes
the row updates. The first update changes inventory from 3 to 1. The second
rechecks the predicate and changes no row, so the service returns `409` and
does not create a booking. This is stronger than checking stock in React or
before the database write.

## Why use a transaction and a price snapshot?

The inventory decrement and booking insert are one logical operation. They
must commit together or roll back together. The service obtains the event's
current price from the same conditional update, multiplies it by the ticket
count with `Prisma.Decimal`, then inserts the booking in that transaction.
If the total cannot fit `DECIMAL(10,2)` or the insert fails, PostgreSQL rolls
back the decrement.

The booking keeps `unitPriceAtBooking` and `totalPrice`. If an administrator
changes the event's advertised price later, the old booking remains an
accurate record of what the attendee reserved. Recalculating history from the
current event price would corrupt that record.

The database already has the `Booking` table, foreign keys, positive-count
constraint, decimal columns, and non-negative inventory constraint, so this
slice needs no migration.

## Request and trust boundaries

```text
React booking form
  -> typed same-origin API function (explicit bearer token)
  -> Nest event-booking controller
  -> JWT guard + ATTENDEE role guard + per-route throttle
  -> runtime allowlist DTO and UUID validation
  -> booking service
  -> Prisma transaction and PostgreSQL conditional update
  -> allowlisted booking receipt
```

The API never accepts a user ID, role, or price from the browser. The booking
owner comes from the verified JWT subject. `tickets` must be a positive JSON
integer within the PostgreSQL integer range, available inventory, and the
maximum representable booking total. Prisma's generated query API keeps values
as data; this feature adds no raw SQL.

The booking write limit defaults to 10 attempts per 15 minutes per direct peer
IP and returns `429` with `Retry-After`. It has its own environment settings,
separate from public event reads and administrator event mutations. The
in-memory throttler is only a single-process development control. It does not
provide a shared quota across production replicas, and proxy trust must remain
deliberate.

The frontend form uses `BigInt` minor-unit arithmetic for the displayed total,
disables submission for sold-out or started events, preserves the selected
count after an API conflict, and blocks repeated clicks while a request is in
flight. These are usability controls only; the backend and PostgreSQL remain
authoritative. The component receives the bearer token explicitly and does
not persist it. P5 will mount it when the selected in-memory auth session is
available.

## Keeping far-future events bookable

The browser's `setTimeout` cannot safely wait for an arbitrary duration in one
call: very large delays can overflow and run much earlier than intended. The
form therefore schedules a bounded timer, checks the remaining time when it
fires, and reschedules until the event starts. This keeps the disabled state
accurate for far-future events without a busy loop. It is still only a user
experience update; the server's event-start check is authoritative if the
client clock is wrong or the timer is delayed. A component test advances a
fake clock beyond one maximum timer interval and confirms the event remains
bookable.

There is no idempotency-key contract in the assessment or current API. The
form prevents a second click while one request is pending, but a separate
valid POST is a separate booking. A future requirement for retry
deduplication should define an idempotency key and persistence semantics
before implementation.

## Alternatives and trade-offs

- **Read stock, then update:** simpler to explain, but a concurrent request can
  invalidate the read. Rejected for the inventory write path.
- **Handwritten SQL:** can express the exact statement, but would create a
  lower-level boundary to review. Prisma's typed conditional update both
  enforces the predicate and returns the price snapshot, so no raw SQL is
  needed.
- **Floating-point money:** convenient for UI arithmetic, but values such as
  `0.1` are not exact in binary floating point. The database and backend use
  fixed-precision Decimal; the UI uses integer paise with `BigInt`.
- **Put the booking endpoint in the existing event controller:** possible,
  but booking has a distinct application use case and lifecycle. A bookings
  module keeps the domain orchestration cohesive while preserving the required
  `/events/:id/book` resource path.
- **Store the token in browser storage:** would make this standalone form
  appear easier to wire, but conflicts with ADR-002's in-memory session
  decision. Explicit token injection keeps P4 independent of P5.

The booking component is not currently reachable from the discovery page.
That is intentional: wiring a pretend sign-in or inventing token persistence
would blur the P4/P5 boundary. Component tests verify the UI states; a routed
browser journey remains a P5 verification item.

## Verification and security status

- Backend unit tests: `pnpm --dir backend test` — 57 passed.
- Backend HTTP tests: `pnpm --dir backend test:e2e` — 49 passed.
- PostgreSQL integration tests: `pnpm --dir backend test:postgres` — 20 passed,
  including concurrent booking, exact price snapshot, insufficient stock,
  event lifecycle, and rollback checks.
- Frontend tests: `pnpm --dir frontend test` — 46 passed.
- Backend lint, typecheck, and build passed; lint still reports two existing
  `unbound-method` warnings in `backend/src/app.controller.spec.ts`.
- Frontend lint, typecheck, and build passed. `git diff --check` passed.
- The far-future timer regression test was added after the timer fix, so it
  verifies current behavior but does not supply a Red result. The exact
  initial P4-01 Red commands and output were not preserved; do not claim a
  complete TDD chronology from later passing tests.
- No production deployment, distributed rate-limit test, full browser booking
  journey, penetration test, or dependency scan was performed.

## Interview explanation

I would explain the booking flow as a transaction that protects a scarce
resource. A typed conditional update is the concurrency boundary: it only
decrements inventory if the event is eligible and enough tickets remain. The
same transaction writes the booking with a fixed-precision price snapshot.
PostgreSQL-backed concurrent tests prove the database behavior; unit mocks
alone could not prove that two transactions do not oversell.

## Practice questions

1. **Why is checking inventory in the frontend insufficient?**

   The browser can be modified or have stale data. The backend and database
   must enforce the invariant for every caller.
2. **Why combine the inventory predicate and decrement in one update?**

   The predicate is evaluated at the write boundary, so concurrent requests
   cannot both act on the same stale inventory value.
3. **What does the transaction protect?**

   It makes the inventory decrement and booking insert succeed or fail as one
   unit; a later error rolls back the earlier update.
4. **Why does the booking store its own unit price?**

   Event prices can change. A snapshot preserves the historical reservation
   total instead of recalculating it from today's event price.
5. **Why use `Prisma.Decimal` in the backend and `BigInt` in the UI?**

   Both represent the monetary arithmetic without binary floating-point
   rounding; the API still serializes money as decimal strings.
6. **Why does the service use `updateManyAndReturn`?**

   It combines a conditional update with the updated row's current price,
   avoids a separate read/write race, and stays within Prisma's typed API.
7. **What is the difference between `409` and `400` here?**

   `409` means inventory changed and cannot satisfy this request; `400` means
   the request or event lifecycle is invalid. The client can recover from a
   stock conflict by refreshing availability.
8. **Does a database transaction prevent duplicate HTTP retries?**

   It prevents partial state and overselling, but it does not deduplicate
   separate valid POSTs. That would need an explicit idempotency-key contract.
9. **Why is the booking form not mounted in the app yet?**

   P4 adds the reusable component and typed API boundary. P5 owns routing and
   the in-memory authentication session that supplies its bearer token.
10. **What production controls are still missing?**

    Shared rate-limit storage, trusted proxy configuration, TLS/deployment
    controls, operational monitoring and recovery, and a complete browser
    journey.
11. **Why does the form recheck far-future event start times instead of setting
    one long timer?**

    Browser timers have a maximum safe delay. Rechecking in bounded intervals
    avoids overflow, while the backend still enforces the event-start rule.
