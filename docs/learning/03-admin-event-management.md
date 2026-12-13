# Lesson 3: administrator event management

This lesson follows the verified P3-01 implementation. It explains how a
trusted admin request travels from HTTP to PostgreSQL, why the event contracts
were selected, what the tests prove, and what remains outside this slice.

## What P3-01 delivers

An authenticated administrator can:

- create an event with initial inventory;
- replace editable event details;
- archive an event without deleting its record; and
- add inventory before the event starts.

The backend exposes `POST /api/events`, `PUT /api/events/:id`,
`DELETE /api/events/:id`, and `POST /api/events/:id/add-seats`. The frontend
contains accessible, callback-driven create/edit, add-seats, and archive
components. They are tested but are not yet routed or connected to an API
session. Therefore these components do not appear in the running browser
journey yet; P5 owns routing and authenticated API/session wiring.

P3-01 deliberately does not implement public event listing/search, an
admin-only table endpoint, booking, or browser routes. Public discovery is
P3-02; attendee bookings are P4; end-to-end UI journeys are P5.

## Request flow and boundaries

```mermaid
sequenceDiagram
  actor Admin
  participant Browser as Event form component
  participant API as NestJS controller and guards
  participant Service as EventsService
  participant DB as PostgreSQL through Prisma
  Admin->>Browser: Enter event details
  Browser->>API: Send JSON with bearer token
  API->>API: Verify JWT and ADMIN role
  API->>API: Validate DTO, path UUID, and route limit
  API->>Service: Call the event use case
  Service->>DB: Apply conditional/unique-constrained operation
  DB-->>Service: Persisted event or constraint outcome
  Service-->>API: Domain result or safe failure
  API-->>Browser: Allowlisted response DTO and status
```

The browser can make forms easier to use, but it is not trusted to enforce
permissions or data rules. The controller and guards handle HTTP/auth concerns;
the service coordinates event policy and persistence; Prisma sends typed
database operations; PostgreSQL remains the authority for uniqueness,
foreign-key, and inventory constraints.

### Why a service behind a thin controller?

The controller should translate HTTP inputs and outputs, not own event
lifecycle rules. Keeping orchestration in `EventsService` makes the behavior
testable without building a generic repository framework. The existing Prisma
service is reused because it is already the persistence boundary in this
modular monolith.

**Alternative:** put all behavior in the controller. This can look shorter at
first, but creates a controller that mixes HTTP, authorization, domain
decisions, and persistence. A generic repository abstraction was also not
added: there is no second persistence implementation or useful domain port
that justifies that extra indirection yet.

## Authorization and abuse controls

Event writes require both a valid JWT and the `ADMIN` role. Hiding an admin
button in React would not be sufficient: a caller can send HTTP directly.
The guards run before the service, and tests distinguish anonymous, attendee,
and admin requests.

Each event mutation route has a configurable limit of 30 requests per 15
minutes per direct peer IP. Authentication and role checks run before this
route quota so unauthenticated callers do not consume an administrator's
quota. Express proxy trust remains disabled; the server does not accept a
caller-supplied `X-Forwarded-For` value as identity.

The selected in-memory throttler is suitable only for a local single-process
setup. Multiple API instances would each have separate counters, so production
needs a shared store and explicitly trusted proxy configuration. This
configuration is a starting abuse-control policy, not proof of capacity.
P3-02 discovery now has its own public-read policy; P4 booking routes still
need a dedicated policy.

DTO allowlists and runtime validation reject extra fields and invalid values.
This prevents mass assignment, such as a client supplying archive metadata or
an administrative identity. TypeScript types alone are not runtime
validation.

## Money and time are boundary contracts

### Money

The project selected INR for v1. The API accepts and returns a decimal string,
such as `"99.50"`, and PostgreSQL stores the value as `DECIMAL(10,2)`.
JavaScript floating-point `number` values are intentionally not used for
money. Decimal strings preserve exact cents/paise through JSON; the database
provides fixed precision at rest.

**Trade-off:** decimal strings are a little less convenient for clients than
JSON numbers. That inconvenience is preferable to silently rounding a
financial amount. This one-currency design does not add a currency field; if
multi-currency becomes a requirement, it needs an explicit product decision
and data/API change.

### Time

The admin form uses the browser's `datetime-local` control, which represents
the selected wall time in the administrator's local timezone. The browser
converts that value to an ISO UTC instant for the API, which requires an
explicit offset. PostgreSQL stores the instant as `TIMESTAMPTZ`.

**Trade-off:** this avoids asking admins to choose or maintain a venue timezone,
but it does not preserve venue-local intent. The same event can display with a
different wall-clock time to attendees in different timezones. Daylight-saving
transitions follow the browser's date/time behavior. A venue timezone field
would be needed if venue-local scheduling/display becomes a requirement.

New events must start in the future. An administrator may correct a
non-archived past event, but cannot add seats after it starts. This is a
deliberate distinction between correcting metadata and increasing inventory.

## Event lifecycle and inventory

`DELETE /api/events/:id` means **archive**, not physical deletion. Archival
sets `isArchived` and `archivedAt`, retaining the event row and booking
references for history. Repeating the operation succeeds without changing the
original archive timestamp. Archived events cannot be edited or receive more
seats.

Inventory additions use a conditional database update rather than trusting a
previous read. Eligibility, archive state, and the PostgreSQL integer bound
are checked as part of the increment. This helps avoid a stale-read race and
keeps inventory within the database's supported range. The database check
constraint also prevents negative inventory.

This is not yet a booking concurrency proof. P4 must atomically reserve seats
while creating a booking, prevent overselling across concurrent requests, and
restore inventory exactly once on eligible cancellation. P3-01's tests do not
claim those behaviors.

## Error behavior and response safety

The backend rejects invalid/unknown fields at the request boundary. It reports
safe client errors for malformed identifiers, missing events, duplicate event
codes, unauthorized roles, archived records, and invalid lifecycle actions.
Unique event-code violations map to a conflict rather than leaking database
details. Response DTOs explicitly shape returned event data rather than
returning a raw Prisma record.

This makes failures understandable without exposing stack traces, SQL,
secrets, or internal persistence details. It also lets a client distinguish a
correctable input problem from a conflict or missing resource.

## What the tests establish

P3-01 verification included:

- backend unit tests for event policies and persistence orchestration;
- HTTP tests for input validation, response contracts, role enforcement,
  conflict/not-found/lifecycle behavior, and throttling;
- frontend tests for labels, validation, local-time conversion, submission,
  error states, and archive confirmation;
- PostgreSQL integration tests for exact decimal persistence, concurrent
  duplicate-code creation, inventory increments, and archive/history behavior;
- lint, typecheck, build, and diff checks.

The PostgreSQL suite matters because mocks cannot prove unique constraints,
stored decimal precision, or preservation of foreign-key-linked bookings.
These checks do **not** prove routed browser behavior, production shared
rate-limiting, event search, booking correctness, accessibility conformance,
or production readiness.

## Interview explanation

> “I built administrator event mutations as a protected NestJS feature module.
> Controllers handle HTTP, guards enforce JWT and admin role, DTOs validate
> untrusted JSON at runtime, and a service coordinates the operations through
> Prisma. PostgreSQL constraints enforce uniqueness and inventory invariants.
> Prices cross JSON as decimal strings and persist as fixed-precision decimals;
> timestamps normalize to UTC. Event deletion is archival to preserve booking
> history. I verified HTTP behavior and used real PostgreSQL integration tests
> for constraints and persistence. The admin components are not yet wired to
> browser routes, and the in-memory limiter is not suitable for multiple
> production instances.”

## Practice questions with model answers

1. **Why must the backend check the admin role if the frontend hides admin
   controls?**
   The frontend runs on a caller-controlled device. A caller can bypass the
   UI and send a request directly, so the backend must enforce authorization.

2. **Why use a decimal string instead of a JSON number for ticket price?**
   JSON numbers become JavaScript floating-point values, which can introduce
   rounding. A decimal string preserves the exact intended amount until it is
   parsed into a fixed-precision database decimal.

3. **What does `TIMESTAMPTZ` preserve, and what does it not preserve?**
   It stores an unambiguous instant. It does not preserve the original named
   timezone or wall-clock intent, which is why this design does not retain a
   venue timezone.

4. **Why archive instead of physically deleting an event?**
   Existing bookings refer to the event and need historical context. Archival
   hides/removes the event from active product use while preserving those
   relationships.

5. **Why use a conditional database update when adding inventory?**
   It checks eligibility and applies the increment as one database operation,
   reducing stale-read races. The database's integer and check constraints
   provide additional protection.

6. **Does P3-01 prove the system cannot oversell during booking? Why or why
   not?**
   No. P3-01 tests admin inventory additions. Booking reservation and its
   concurrent transaction are P4 work and require PostgreSQL-backed tests.

7. **Why is the current event rate limiter not sufficient for multiple
   production replicas?**
   Each process has its own in-memory counters. Requests distributed across
   instances would not share one quota, so a shared store and trusted proxy
   configuration are needed.

8. **Why are the new admin forms not visible in the browser yet?**
   They are tested standalone components, but routes, API client, and
   authenticated session wiring are assigned to P5. P3-01 intentionally
   delivers the component boundary without claiming a complete browser flow.

9. **Why test the real PostgreSQL boundary instead of relying only on mocks?**
   Mocks can test how application code reacts, but they cannot demonstrate
   database uniqueness, decimal storage, foreign-key behavior, or migration
   correctness.

10. **What would need to change before using this limiter in production?**
    Configure a shared rate-limit backend, explicitly trust only known
    reverse proxies, and verify limits under the deployed topology. Production
    readiness also requires the other controls in the security audit.
