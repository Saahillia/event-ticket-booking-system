# ADR-002: Product, Security, and Domain Decisions for Event Booking System

- **Status:** Accepted
- **Date:** 2026-12-11
- **Deciders:** Claude Code (AI implementation assistant), Saahillia (Repository Owner)
- **Supersedes/Builds on:** [ADR-001: Initial Technology Stack](ADR-001-technology-stack.md), [Product Scope](../requirements/product-scope.md)

---

## 1. Context

The assessment specification requires a full-stack Event Ticket Booking System. As identified in the [Implementation Plan](../development/implementation-plan.md) and [Assessment Traceability](../requirements/assessment-traceability.md), several product boundaries, API contracts, and domain rules contain ambiguities or design decisions that must be explicitly resolved before implementing database models and API endpoints.

---

## 2. Decisions

### Decision 1: Public Event Discovery vs. Protected Mutating Operations
- **Decision:** `GET /api/events` (upcoming events) and `GET /api/events/search` are **publicly accessible** without an authentication token.
- **Rationale:** Visitors must be able to discover events, inspect dates, venues, categories, prices, and available seats before deciding to register or log in. All state-mutating endpoints (`POST /api/events/:id/book`, admin management) require authentication and appropriate roles.
- **Consequence:** Anonymous users can browse and search; attempting to book returns `401 Unauthorized` prompting login/registration.

### Decision 2: In-Memory Bearer Token Authentication for SPA
- **Decision:** Authentication tokens are signed JSON Web Tokens (JWT) returned upon `POST /api/auth/register` and `POST /api/auth/login`. The API uses HS256, requires a `JWT_SECRET` of at least 32 bytes, sets issuer `event-ticket-booking-api`, audience `event-ticket-booking-client`, and one-hour expiry, and validates all of these when verifying tokens. In the React SPA, the access token is stored **in-memory** (in React state/context), and transmitted via the `Authorization: Bearer <token>` header.
- **Rationale:** In-memory storage avoids persisting access tokens in browser storage, which reduces exposure if those stores are later read. It does not prevent active same-origin XSS from using the application session; output encoding, dependency hygiene, and CSP remain necessary. No refresh tokens will be added in v1, keeping session management simple, with a reload requiring sign-in again.
- **Token Claims:** `sub` (User ID, UUID), `email` (string), `role` (`ATTENDEE` | `ADMIN`), `iss` (fixed API issuer), `aud` (fixed SPA audience), `iat` (issued at), `exp` (expires in 1 hour). Only HS256 is accepted. A missing/short signing secret prevents startup; there is no committed or source-code fallback.
- **Consequence:** Full page reloads require the user to log in again; this is an accepted usability trade-off for maximum credential safety in a single-page app.

### Decision 3: Controlled Administrator Provisioning
- **Decision:** Public registration (`POST /api/auth/register`) strictly assigns the `ATTENDEE` role. Any `role` field submitted in registration requests is rejected by DTO validation. Initial administrator accounts are provisioned via a dedicated, controlled CLI seed script taking explicit credentials from secure environment variables (`INITIAL_ADMIN_EMAIL`, `INITIAL_ADMIN_PASSWORD`); the seed has no default account/password and logs no email address.
- **Rationale:** Self-escalation to administrator through public registration is a critical vulnerability. Bootstrap must be an operational, out-of-band procedure.

### Decision 4: Event Code Normalization and Case-Insensitive Uniqueness
- **Decision:** Event codes are strings between 3 and 20 characters consisting of alphanumeric characters and hyphens (e.g., `TECH-CONF-2026`). They are automatically trimmed and normalized to **uppercase** before storage and query. PostgreSQL will enforce a unique constraint on `event_code`.
- **Conflict Handling:** Duplicate event codes on create or update return `409 Conflict` with a clear message: `"An event with code '{eventCode}' already exists."`

### Decision 5: Date, Time, and Timezone Representation
- **Decision:** All timestamps are accepted via ISO-8601 strings (e.g., `2026-12-15T18:00:00.000Z`) and validated to ensure they are in the future (`startsAt > now()`) when events are created or booked. Timestamps are persisted in PostgreSQL as `TIMESTAMPTZ` (UTC). The React frontend converts and displays timestamps in the attendee's local timezone.

### Decision 6: Pre-defined Event Categories
- **Decision:** The system supports a fixed enum of event categories in v1: `CONCERT`, `CONFERENCE`, `SPORTS`, `THEATRE`, `OTHER`.
- **Rationale:** Directly satisfies the assessment PDF examples while preventing arbitrary unstructured categories that would degrade search and filter reliability.

### Decision 7: Financial Precision and Money Representation
- **Decision:** All prices (unit ticket price and booking total price) are stored as fixed-precision `DECIMAL(10, 2)` in PostgreSQL and handled with fixed-point arithmetic in TypeScript. Binary floating-point numbers (`number` with floats) are prohibited for financial calculations. The repository owner selected **INR** as the single v1 currency. The event API accepts and returns decimal strings, such as `"99.50"`, so JavaScript numeric conversion cannot silently round the amount. The currency is not repeated on each event while all v1 events use INR.
- **Rationale:** Floating-point math introduces rounding inaccuracies (e.g., `0.1 + 0.2 = 0.30000000000000004`), which violates accounting integrity.

### Decision 8: Event Deletion and Historical Booking Preservation
- **Decision:** Event deletion (`DELETE /api/events/:id`) is implemented as **archival (soft-delete)** via an `isArchived: boolean` flag (default `false`) and `archivedAt: DateTime?`.
- **Behavior:**
  - Archived events are omitted from public discovery (`GET /api/events` and search).
  - Existing confirmed bookings retain their foreign key relationship and remain accessible to attendees in `GET /api/bookings/me`.
  - Attempts to book an archived event are rejected with `400 Bad Request` or `404 Not Found`.

### Decision 9: Inventory Model and Atomic Concurrency Control
- **Decision:** Events maintain an `availableTickets: Int` column with a database check constraint (`availableTickets >= 0`). A booking transaction decrements inventory with a conditional update that requires the event to be active, not started, and to have enough tickets. The implementation uses Prisma's typed `event.updateManyAndReturn` operation to return the same row's current price, then creates the booking in that transaction.
- **Admin Seat Addition:** `POST /api/events/:id/add-seats` accepts `{ "seats": N }` ($N \ge 1$) and atomically increments `availableTickets`.
- **Rationale:** PostgreSQL evaluates the inventory predicate and decrement as one write, serializing competing updates to the event row. This avoids a vulnerable application-level read-then-write check while keeping the price snapshot tied to the inventory reservation. The transaction rolls the decrement back if the booking insert or decimal-total validation fails.

### Decision 10: Booking Lifecycle and One-Time Cancellation
- **Decision:**
  - Bookings are created in status `CONFIRMED`.
  - A booking can only be cancelled by the authenticated user who created it (`booking.userId === currentUser.id`).
  - Cancellation is only allowed before the event starts (`event.startsAt > now()`).
  - Cancellation is a one-time state transition: `CONFIRMED` $\to$ `CANCELLED`.
  - The transaction atomically sets status to `CANCELLED`, records `cancelledAt = now()`, and increments the event's `availableTickets` by `ticketCount`.
  - Repeated cancellation requests return `400 Bad Request` ("Booking has already been cancelled") and do NOT increment inventory again.

### Decision 11: Standardized API Error Response Contract
- **Decision:** All error responses adhere to a uniform structure:
  ```json
  {
    "statusCode": 400,
    "message": "Ticket count must be at least 1 and not exceed available seats.",
    "error": "Bad Request",
    "timestamp": "2026-12-11T12:00:00.000Z",
    "path": "/api/events/..."
  }
  ```

### Authentication Implementation Constraints (P2-01)
- **Decision:** Use Argon2id with `m=19456 KiB`, `t=2`, `p=1`; accept email up to 254 characters and password input up to 128 characters. Registration additionally requires at least 8 characters containing a letter and a number. The Argon2id parameters match the minimum configuration in the [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).
- **Rationale:** Password hashing is intentionally slow and memory-hard so a database leak is more expensive to exploit than if passwords were stored or reversibly encrypted. Request bounds limit excessive hashing/input work; backend DTO validation remains authoritative because browser constraints can be bypassed.
- **Consequence:** The chosen baseline consumes about 19 MiB per concurrent hash operation. This is a minimum security configuration, not a capacity claim; load testing and rate limiting remain necessary before public exposure.

### Decision 12: Authentication Rate Limits and JSON Body Bound (P2-02)
- **Decision:** Limit registration to 5 requests per 15 minutes per client IP and login to 10 requests per 15 minutes per client IP. Emit a generic `429 Too Many Requests` response with `Retry-After`. Configure both limit/window pairs through `AUTH_REGISTER_RATE_LIMIT`, `AUTH_REGISTER_RATE_TTL_MS`, `AUTH_LOGIN_RATE_LIMIT`, and `AUTH_LOGIN_RATE_TTL_MS`; the TTL values are milliseconds. Cap parsed JSON request bodies at 100 KiB.
- **Rationale:** Separate route policies account for the higher cost and abuse risk of account creation while permitting more frequent login retries. IP-based tracking avoids locking out an account based on a supplied email, which could create denial of service and account-existence signals. The body cap rejects oversized JSON before validation and password hashing.
- **Implementation:** Use Nest's throttling integration with its in-memory store and a guard limited to the auth controller. Express proxy trust remains disabled, so arbitrary `X-Forwarded-For` values are not accepted as client identity.
- **Consequence/trade-off:** Process-local counters are appropriate only for a single local API process. Before a production multi-instance deployment, configure a shared limiter store and explicitly trusted proxy boundaries; this implementation alone is not production-ready. Public event reads, booking, and admin routes must define their own policy when implemented. A controller-scoped guard avoids throttling health and unrelated routes.

---

### Decision 13: Event Administration API and Lifecycle Contracts (P3-01)
- **Decision:** Event creation requires a future start instant; the admin form interprets `datetime-local` input in the administrator's browser timezone and converts it to an ISO UTC instant. The API requires an explicit timezone offset and PostgreSQL stores the resulting `TIMESTAMPTZ`. No venue timezone is persisted. An event's price is an INR decimal string at the API boundary and a `DECIMAL(10,2)` in PostgreSQL.
- **Decision:** `PUT /api/events/:id` replaces the editable event fields (`eventCode`, `name`, `venue`, `category`, `startsAt`, and `ticketPrice`); inventory changes only through `POST /api/events/:id/add-seats`. An admin may correct a non-archived event after it starts, but cannot add seats after the event start. Archived events are immutable. Repeating an archive request succeeds without changing the original archive timestamp.
- **Decision:** P3-01 does not add an admin list endpoint or table. P3-02 delivers the public upcoming-events list/search; an admin-wide list of past and archived events remains deferred to P5. Revisit only if an explicit requirement for admin-wide history/management is approved.
- **Decision:** Each event mutation route uses a configurable limit of 30 requests per 15 minutes per direct client IP. The limiter runs after authentication and admin-role checks. This is a local/single-process starting policy, not a production capacity claim. Multi-instance deployment requires shared limiter storage and an explicitly trusted proxy boundary.
- **Rationale:** These contracts keep money exact, make event timestamps unambiguous at the persistence boundary, preserve historical bookings, and avoid adding an endpoint before the list/search slice. `PUT` replacement semantics match the HTTP method; a separate partial-update method is not part of the assessment scope.
- **Trade-offs:** Browser-local time avoids an extra venue-timezone field and dependency, but does not preserve venue-local intent and can produce different displayed wall times across time zones. Decimal strings are less convenient than JSON numbers but preserve exact decimal intent. The deferred list means past/archived events have no admin UI discovery path for now. IP limits can group administrators behind a NAT and the in-memory store cannot protect multiple API replicas.
- **Security:** Admin role checks and DTO allowlists remain backend-enforced. Rate limiting uses direct peer IP because Express proxy trust is disabled; do not trust forwarded headers until a known proxy boundary is configured. The same quota is applied independently to each mutation endpoint, consistent with the project's per-route policy.

### Decision 14: Public Event Discovery Contract and Indian UI Locale (P3-02)
- **Decision:** Public `GET /api/events` and `GET /api/events/search` return only non-archived events whose start instant is in the future. Search filters combine with AND. `name` and `venue` use case-insensitive partial matching; `category` is an exact enum match; start/end date and minimum/maximum price bounds are inclusive. Results sort by `startsAt` ascending, then `id` ascending. Offset pagination uses page 1 by default and a maximum page of 10,000; limit defaults to 20 with a maximum of 50. Larger page numbers are rejected to cap database offset work.
- **Decision:** Search date controls represent full calendar days in the viewer's browser timezone. The frontend converts the beginning/end of those local days to explicit UTC instants for the API. Event date/time presentation uses the viewer's browser timezone with `en-IN` locale and a 24-hour clock. INR prices display with `₹` and retain their exact two-decimal string representation. This is the presentation convention for the product; it does not change UTC persistence or the single-currency INR decision.
- **Decision:** Each public event read route is limited to 60 requests per 15 minutes per direct peer IP. Configure `EVENT_PUBLIC_RATE_LIMIT` and `EVENT_PUBLIC_RATE_TTL_MS` independently from the admin mutation limit. Express proxy trust remains disabled, so forwarded headers are not used to select the client IP.
- **Rationale:** Combining filters with AND and stable chronological ordering makes discovery predictable; bounded pagination and runtime validation cap query work. Viewer-local dates match the event times a visitor sees, while `en-IN` provides a consistent Indian date/number presentation without forcing the visitor's timezone to IST.
- **Trade-offs:** Two viewers in different timezones can select the same calendar date and query different UTC intervals. This preserves the existing viewer-local time decision; a venue-timezone feature would require a separate product decision. The public limiter is process-local and is not sufficient for multiple production instances; shared storage and trusted proxy configuration remain release requirements.
- **Security:** Read endpoints are public by ADR-002, but return only allowlisted event fields, bound every query value, use typed Prisma filters, and apply per-route IP throttling. Public access does not expose user or booking data. Never accept caller-supplied SQL ordering or trust forwarded IP headers without an explicitly configured proxy boundary.

### Decision 15: Booking Write Rate Limit (P4-01)
- **Decision:** Booking write routes use a separate configurable limit of 10 requests per 15 minutes per direct client IP, configured with `BOOKING_RATE_LIMIT` and `BOOKING_RATE_TTL_MS`. The limit applies independently per route and returns `429 Too Many Requests` with `Retry-After`. The limiter is process-local, matching the current single-process development setup.
- **Rationale:** Booking requests reserve scarce inventory and are state-changing, so they use a stricter baseline than the event-admin mutation limit of 30 and public-read limit of 60 requests per 15 minutes. A dedicated setting prevents unrelated API traffic from silently changing the booking quota.
- **Trade-offs:** IP-based quotas can group legitimate users behind a NAT, and the in-memory store does not coordinate across API replicas. The value is configurable and must be tuned with traffic evidence; it is not a production capacity claim.
- **Security:** Apply authentication and the attendee role check before throttling, retain disabled proxy trust unless a known proxy boundary is configured, and treat throttling as an additional control—not a substitute for the database transaction that enforces inventory.

## 3. Consequences

- **Backend:** Clear entity invariants, DTO contracts, and transactional boundaries.
- **Frontend:** Predictable error contracts, clear auth flows, and accessible form states.
- **Testing:** Precise assertions on status codes, conflict responses, and PostgreSQL transaction outcomes.
