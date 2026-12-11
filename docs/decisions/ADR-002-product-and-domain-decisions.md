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
- **Decision:** Authentication tokens will be signed JSON Web Tokens (JWT) returned upon `POST /api/auth/register` and `POST /api/auth/login`. In the React SPA, the access token is stored **in-memory** (in React state/context), and transmitted via the `Authorization: Bearer <token>` header.
- **Rationale:** In-memory storage avoids persisting access tokens in browser storage, which reduces exposure if those stores are later read. It does not prevent active same-origin XSS from using the application session; output encoding, dependency hygiene, and CSP remain necessary. No refresh tokens will be added in v1, keeping session management simple, with a reload requiring sign-in again.
- **Token Claims:** `sub` (User ID, UUID), `email` (string), `role` (`ATTENDEE` | `ADMIN`), `iat` (issued at), `exp` (expires in 1 hour).
- **Consequence:** Full page reloads require the user to log in again; this is an accepted usability trade-off for maximum credential safety in a single-page app.

### Decision 3: Controlled Administrator Provisioning
- **Decision:** Public registration (`POST /api/auth/register`) strictly assigns the `ATTENDEE` role. Any `role` field submitted in registration requests is stripped/rejected by DTO validation. Initial administrator accounts are provisioned via a dedicated, controlled CLI seed script (`pnpm --filter @event-booking/backend prisma db seed` or `seed:admin`) taking credentials from secure environment variables (`INITIAL_ADMIN_EMAIL`, `INITIAL_ADMIN_PASSWORD`).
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
- **Decision:** All prices (unit ticket price and booking total price) are stored as fixed-precision `DECIMAL(10, 2)` in PostgreSQL and handled with fixed-point arithmetic in TypeScript. Binary floating-point numbers (`number` with floats) are prohibited for financial calculations. Currency is not specified by the assessment and remains an open product decision before price presentation or payment behavior is implemented.
- **Rationale:** Floating-point math introduces rounding inaccuracies (e.g., `0.1 + 0.2 = 0.30000000000000004`), which violates accounting integrity.

### Decision 8: Event Deletion and Historical Booking Preservation
- **Decision:** Event deletion (`DELETE /api/events/:id`) is implemented as **archival (soft-delete)** via an `isArchived: boolean` flag (default `false`) and `archivedAt: DateTime?`.
- **Behavior:**
  - Archived events are omitted from public discovery (`GET /api/events` and search).
  - Existing confirmed bookings retain their foreign key relationship and remain accessible to attendees in `GET /api/bookings/me`.
  - Attempts to book an archived event are rejected with `400 Bad Request` or `404 Not Found`.

### Decision 9: Inventory Model and Atomic Concurrency Control
- **Decision:** Events maintain an `availableTickets: Int` column with a database check constraint (`availableTickets >= 0`). Booking transactions decrement `availableTickets` using an atomic conditional update (`UPDATE events SET available_tickets = available_tickets - :count WHERE id = :id AND available_tickets >= :count AND starts_at > NOW() AND is_archived = FALSE`).
- **Admin Seat Addition:** `POST /api/events/:id/add-seats` accepts `{ "seats": N }` ($N \ge 1$) and atomically increments `availableTickets`.
- **Rationale:** Guarantees zero overselling under high concurrency without relying on vulnerable application-level read-then-write checks.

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

---

## 3. Consequences

- **Backend:** Clear entity invariants, DTO contracts, and transactional boundaries.
- **Frontend:** Predictable error contracts, clear auth flows, and accessible form states.
- **Testing:** Precise assertions on status codes, conflict responses, and PostgreSQL transaction outcomes.
