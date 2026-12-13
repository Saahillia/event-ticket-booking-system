# Domain Low-Level Design (LLD) & API Specification

- **Status:** Approved for Implementation
- **Date:** 2026-12-11
- **Related Documents:** [ADR-001](../decisions/ADR-001-technology-stack.md), [ADR-002](../decisions/ADR-002-product-and-domain-decisions.md), [Architecture Overview](architecture-overview.md), [Implementation Plan](../development/implementation-plan.md)

---

## 1. Domain Entities & Invariants

### 1.1 User Entity
- **Attributes:**
  - `id`: UUID (Primary Key, generated v4/v7)
  - `email`: String (Unique, case-insensitive normalized, trimmed, max 255 chars)
  - `passwordHash`: String (Argon2id hash, never serialized in responses)
  - `role`: Enum (`ATTENDEE` | `ADMIN`, default `ATTENDEE`)
  - `createdAt`: DateTime (UTC)
  - `updatedAt`: DateTime (UTC)
- **Invariants:**
  - Email must be a valid, standard email format.
  - Role cannot be changed via public registration API.

### 1.2 Event Entity
- **Attributes:**
  - `id`: UUID (Primary Key)
  - `eventCode`: String (Unique, uppercase trimmed, 3–20 chars, regex: `^[A-Z0-9-]+$`)
  - `name`: String (1–200 chars, trimmed)
  - `venue`: String (1–200 chars, trimmed)
  - `category`: Enum (`CONCERT` | `CONFERENCE` | `SPORTS` | `THEATRE` | `OTHER`)
  - `startsAt`: DateTime (UTC instant, must be in the future at creation)
  - `ticketPrice`: INR Decimal(10, 2) (non-negative, $\ge 0.00$)
  - `availableTickets`: Integer (Check constraint: $\ge 0$)
  - `isArchived`: Boolean (Default `false`; soft delete)
  - `archivedAt`: DateTime (Nullable UTC)
  - `createdAt`: DateTime (UTC)
  - `updatedAt`: DateTime (UTC)
- **Invariants:**
  - `eventCode` is globally unique across all active and archived events.
  - `availableTickets` must never drop below 0.
  - A new event must start in the future. A non-archived event may be corrected after it starts, but inventory cannot be added after start.
  - An event whose `startsAt <= now()` cannot receive new bookings.
  - Archived events cannot receive new bookings.
  - Archived events are immutable; repeating an archive request preserves the original `archivedAt`.

### Event time and money API representation

- The admin UI uses a `datetime-local` field interpreted as India Standard Time (`Asia/Kolkata`, UTC+05:30), independent of the administrator's device zone. It converts the selected IST value to an ISO-8601 UTC timestamp before sending it to the API. The API requires an explicit timezone designator and persists the resulting instant in PostgreSQL `TIMESTAMPTZ`.
- No event/venue timezone is persisted in v1. Public event, admin, and booking-history views use `Asia/Kolkata`; date filters convert India calendar-day bounds to UTC. This is an India-only presentation choice, not multi-zone venue-time support.
- Ticket amounts are INR. The API accepts and returns decimal strings such as `"99.50"`; persistence uses `Decimal(10,2)`. Do not parse ticket amounts into JavaScript `number` for arithmetic or wire serialization.

### 1.3 Booking Entity
- **Attributes:**
  - `id`: UUID (Primary Key)
  - `userId`: UUID (Foreign Key $\to$ `User.id`)
  - `eventId`: UUID (Foreign Key $\to$ `Event.id`)
  - `ticketCount`: Integer (Check constraint: $\ge 1$)
  - `unitPriceAtBooking`: Decimal(10, 2) (Snapshot of `Event.ticketPrice` at booking instant)
  - `totalPrice`: Decimal(10, 2) (`ticketCount * unitPriceAtBooking`)
  - `status`: Enum (`CONFIRMED` | `CANCELLED`, default `CONFIRMED`)
  - `bookedAt`: DateTime (UTC instant)
  - `cancelledAt`: DateTime (Nullable UTC instant)
  - `createdAt`: DateTime (UTC)
  - `updatedAt`: DateTime (UTC)
- **Invariants:**
  - `ticketCount` must be an integer $\ge 1$.
  - `unitPriceAtBooking` is an immutable snapshot; changing `Event.ticketPrice` later does not alter historical booking totals.
  - A booking can only transition from `CONFIRMED` $\to$ `CANCELLED` (one-way, idempotent/guarded).
  - Cancellation is only permitted if `Event.startsAt > now()` and `Booking.userId == request.user.id`.

---

## 2. Database Schema (PostgreSQL & Prisma)

```mermaid
erDiagram
  users {
    uuid id PK
    varchar email UK
    varchar password_hash
    varchar role
    timestamptz created_at
    timestamptz updated_at
  }

  events {
    uuid id PK
    varchar event_code UK
    varchar name
    varchar venue
    varchar category
    timestamptz starts_at
    numeric ticket_price
    integer available_tickets
    boolean is_archived
    timestamptz archived_at
    timestamptz created_at
    timestamptz updated_at
  }

  bookings {
    uuid id PK
    uuid user_id FK
    uuid event_id FK
    integer ticket_count
    numeric unit_price_at_booking
    numeric total_price
    varchar status
    timestamptz booked_at
    timestamptz cancelled_at
    timestamptz created_at
    timestamptz updated_at
  }

  users ||--o{ bookings : "places"
  events ||--o{ bookings : "has"
```

### 2.1 Prisma Schema Specification

```prisma
datasource db {
  provider = "postgresql"
}

generator client {
  provider = "prisma-client-js"
}

enum Role {
  ATTENDEE
  ADMIN
}

enum Category {
  CONCERT
  CONFERENCE
  SPORTS
  THEATRE
  OTHER
}

enum BookingStatus {
  CONFIRMED
  CANCELLED
}

model User {
  id           String    @id @default(uuid()) @db.Uuid
  email        String    @unique @db.VarChar(255)
  passwordHash String    @map("password_hash") @db.VarChar(255)
  role         Role      @default(ATTENDEE)
  createdAt    DateTime  @default(now()) @map("created_at") @db.Timestamptz
  updatedAt    DateTime  @updatedAt @map("updated_at") @db.Timestamptz
  bookings     Booking[]

  @@map("users")
}

model Event {
  id               String    @id @default(uuid()) @db.Uuid
  eventCode        String    @unique @map("event_code") @db.VarChar(20)
  name             String    @db.VarChar(200)
  venue            String    @db.VarChar(200)
  category         Category
  startsAt         DateTime  @map("starts_at") @db.Timestamptz
  ticketPrice      Decimal   @map("ticket_price") @db.Decimal(10, 2)
  availableTickets Int       @map("available_tickets") @db.Integer
  isArchived       Boolean   @default(false) @map("is_archived")
  archivedAt       DateTime? @map("archived_at") @db.Timestamptz
  createdAt        DateTime  @default(now()) @map("created_at") @db.Timestamptz
  updatedAt        DateTime  @updatedAt @map("updated_at") @db.Timestamptz
  bookings         Booking[]

  @@index([startsAt, isArchived])
  @@index([category])
  @@map("events")
}

model Booking {
  id                  String        @id @default(uuid()) @db.Uuid
  userId              String        @map("user_id") @db.Uuid
  eventId             String        @map("event_id") @db.Uuid
  ticketCount         Int           @map("ticket_count") @db.Integer
  unitPriceAtBooking  Decimal       @map("unit_price_at_booking") @db.Decimal(10, 2)
  totalPrice          Decimal       @map("total_price") @db.Decimal(10, 2)
  status              BookingStatus @default(CONFIRMED)
  bookedAt            DateTime      @default(now()) @map("booked_at") @db.Timestamptz
  cancelledAt         DateTime?     @map("cancelled_at") @db.Timestamptz
  createdAt           DateTime      @default(now()) @map("created_at") @db.Timestamptz
  updatedAt           DateTime      @updatedAt @map("updated_at") @db.Timestamptz

  user  User  @relation(fields: [userId], references: [id], onDelete: Restrict)
  event Event @relation(fields: [eventId], references: [id], onDelete: Restrict)

  @@index([userId, status])
  @@index([eventId])
  @@map("bookings")
}
```

### 2.2 PostgreSQL Database Constraints (Enforced in Migration)
- `CHECK (available_tickets >= 0)` on `events` table.
- `CHECK (ticket_count >= 1)` on `bookings` table.
- `CHECK (ticket_price >= 0.00)` on `events` table.
- `CHECK (unit_price_at_booking >= 0.00)` and `CHECK (total_price >= 0.00)` on `bookings` table.

---

## 3. Concurrency & Transaction Architecture

### 3.1 Ticket Booking Flow (Zero Overselling Guarantee)

```mermaid
sequenceDiagram
  autonumber
  actor Attendee
  participant Controller as EventBookingsController
  participant Service as BookingsService
  participant DB as PostgreSQL

  Attendee->>Controller: POST /api/events/:id/book { tickets: 2 } (Bearer JWT)
  Controller->>Controller: Validate UUID/body; JWT guard; require ATTENDEE; throttle
  Controller->>Service: book(eventId, verifiedUserId, tickets)
  Service->>DB: BEGIN Prisma transaction (Read Committed)
  Note over Service,DB: Atomic Conditional Inventory Reservation
  Service->>DB: Event.updateManyAndReturn: decrement by 2<br/>WHERE id matches, available_tickets >= 2,<br/>starts_at > transaction-time and is_archived = false<br/>RETURNING id, name, ticket_price
  alt Event does not exist or was archived
    DB-->>Service: 0 rows updated
    Service->>DB: ROLLBACK
    Service-->>Controller: NotFoundException (generic "Event not found")
    Controller-->>Attendee: 404 Not Found
  else Event has already started
    DB-->>Service: 0 rows updated (starts_at check failed)
    Service->>DB: ROLLBACK
    Service-->>Controller: BadRequestException ("Event has already started")
    Controller-->>Attendee: 400 Bad Request
  else Insufficient inventory
    DB-->>Service: 0 rows updated (available_tickets < 2)
    Service->>DB: ROLLBACK
    Service-->>Controller: ConflictException ("Not enough tickets are available")
    Controller-->>Attendee: 409 Conflict
  else Update Succeeded
    DB-->>Service: Updated row (id, name, ticketPrice = 50.00)
    Service->>Service: Prisma.Decimal(50.00).mul(2)
    alt Total exceeds DECIMAL(10,2)
      Service->>DB: ROLLBACK (exception aborts transaction)
      Service-->>Controller: BadRequestException
      Controller-->>Attendee: 400 Bad Request
    else Total is representable
      Note over Service,DB: Insert booking with price snapshot in same transaction
      Service->>DB: booking.create(userId, eventId, count,<br/>unitPriceAtBooking, totalPrice)
      DB-->>Service: Booking created
      Service->>DB: COMMIT TRANSACTION
    end
    Service-->>Controller: BookingReceiptDTO
    Controller-->>Attendee: 201 Created (Booking details)
  end
```

The implementation uses Prisma's typed `updateManyAndReturn` API rather than
hand-built SQL. PostgreSQL applies the inventory predicate and decrement in one
statement; the returned event price is the value copied into the booking. The
event's start-time comparison is prepared inside the transaction callback.
If receipt creation or the `DECIMAL(10,2)` total check fails, the transaction
rolls back the inventory change.

### 3.2 Booking Cancellation Flow (One-Time Safe Restoration)

```mermaid
sequenceDiagram
  autonumber
  actor Attendee
  participant Controller as BookingsController
  participant Service as BookingService
  participant DB as PostgreSQL

  Attendee->>Controller: POST /api/bookings/:id/cancel (Bearer JWT)
  Controller->>Controller: Auth Guard (extract userId)
  Controller->>Service: cancelBooking(bookingId, userId)
  Service->>DB: BEGIN TRANSACTION
  Note over Service,DB: Select Booking with Lock and Validate Ownership
  Service->>DB: SELECT b.*, e.starts_at FROM bookings b<br/>JOIN events e ON b.event_id = e.id<br/>WHERE b.id = :id FOR UPDATE
  alt Booking not found
    Service->>DB: ROLLBACK
    Controller-->>Attendee: 404 Not Found
  else Not Booking Owner (b.user_id != userId)
    Service->>DB: ROLLBACK
    Controller-->>Attendee: 403 Forbidden ("You cannot cancel another user's booking")
  else Already Cancelled (b.status == 'CANCELLED')
    Service->>DB: ROLLBACK
    Controller-->>Attendee: 400 Bad Request ("Booking is already cancelled")
  else Event Already Started (e.starts_at <= NOW())
    Service->>DB: ROLLBACK
    Controller-->>Attendee: 400 Bad Request ("Cannot cancel booking after event has started")
  else Cancellation Permitted
    Service->>DB: UPDATE bookings SET status = 'CANCELLED', cancelled_at = NOW()<br/>WHERE id = :id
    Service->>DB: UPDATE events SET available_tickets = available_tickets + b.ticket_count<br/>WHERE id = b.event_id
    Service->>DB: COMMIT
    Controller-->>Attendee: 200 OK ({ status: "CANCELLED", ... })
  end
```

---

## 4. REST API Contract & DTO Specifications

All endpoints prefix: `/api`.

### 4.1 Authentication Endpoints

#### `POST /api/auth/register`
- **Access:** Public
- **Request Body:**
  ```json
  {
    "email": "user@example.com",
    "password": "Password123!"
  }
  ```
  - Validation: `email` must be valid, at most 254 characters, and normalized to trimmed lowercase. `password` must be 8–128 characters, contain at least 1 letter and 1 number. Any `role` field in body is forbidden and rejected.
- **Success Response (201 Created):**
  ```json
  {
    "user": {
      "id": "c7a845cf-81b2-4d05-b072-5bb9f91a9fbb",
      "email": "user@example.com",
      "role": "ATTENDEE"
    },
    "accessToken": "eyJhbGciOi..."
  }
  ```
- **Error Responses:**
  - `400 Bad Request`: Validation failure.
  - `409 Conflict`: `"User with this email already exists."` This response also covers a unique-email collision between the initial lookup and database insert.

#### `POST /api/auth/login`
- **Access:** Public
- **Request Body:**
  ```json
  {
    "email": "user@example.com",
    "password": "Password123!"
  }
  ```
- **Success Response (200 OK):**
  ```json
  {
    "user": {
      "id": "c7a845cf-81b2-4d05-b072-5bb9f91a9fbb",
      "email": "user@example.com",
      "role": "ATTENDEE"
    },
    "accessToken": "eyJhbGciOi..."
  }
  ```
- **Error Responses:**
  - `401 Unauthorized`: `"Invalid credentials."` (Generic error preventing user enumeration).

#### Authentication implementation contract
- Both DTOs bound email to 254 characters and password input to 128 characters; registration additionally requires at least 8 characters containing a letter and a number.
- Password hashes use Argon2id with `m=19456 KiB`, `t=2`, `p=1`, matching OWASP's minimum baseline. Plaintext passwords are never persisted or included in responses.
- JWTs use HS256, a required `JWT_SECRET` of at least 32 bytes, issuer `event-ticket-booking-api`, audience `event-ticket-booking-client`, and a one-hour expiry. The server verifies algorithm, signature, issuer, audience, expiry, and required subject/email/role claim types.
- The secret has no source-code fallback. A missing or too-short key prevents the auth module from starting. Key rotation invalidates outstanding tokens; production key management/revocation remains a release concern.
- The initial admin seed requires explicit `INITIAL_ADMIN_EMAIL` and `INITIAL_ADMIN_PASSWORD` values, supplies no default identity/password, and avoids logging the account email. The seed has not been run as part of P2-01 verification.
- Auth routes and password/JWT behavior have unit and mocked HTTP tests. PostgreSQL integration tests in the current Phase 2 branch also verify the copied P1 migration, hashed attendee persistence, login from the persisted hash, unique-email conflicts, and concurrent duplicate handling. The original P1 worktree remains separate and uncommitted; these checks do not verify event or booking persistence behavior.

---

### 4.2 Events Endpoints

All event mutation endpoints require a valid admin bearer token and apply
`EVENT_MUTATION_RATE_LIMIT` per endpoint and direct client IP (default 30
requests per `EVENT_MUTATION_RATE_TTL_MS`, default 15 minutes). The limiter
runs after authentication and role checks and returns `429 Too Many Requests`
with `Retry-After`. The current in-memory store is single-process only.

#### `GET /api/events`
- **Access:** Public
- **Rate limit:** 60 requests per 15 minutes per direct peer IP for this route; configurable through `EVENT_PUBLIC_RATE_LIMIT` and `EVENT_PUBLIC_RATE_TTL_MS`. The in-memory store is single-process only.
- **Result set:** Events with `startsAt > now()` and `isArchived = false`.
- **Query Parameters:**
  - `page`: integer (optional, default 1, range 1–10,000)
  - `limit`: integer (optional, default 20, range 1–50)
- **Ordering:** `startsAt` ascending, then `id` ascending for stable page boundaries.
- **Response (200 OK):**
  ```json
  {
    "data": [
      {
        "id": "0df006d6-fcf9-4ee2-bb8a-df596791ffb3",
        "eventCode": "TECH-2026",
        "name": "Global Tech Summit 2026",
        "venue": "Convention Hall A",
        "category": "CONFERENCE",
        "startsAt": "2026-12-15T18:00:00.000Z",
        "ticketPrice": "99.50",
        "availableTickets": 150
      }
    ],
    "meta": {
      "total": 1,
      "page": 1,
      "limit": 20,
      "totalPages": 1
    }
  }
  ```

#### `GET /api/events/search`
- **Access:** Public
- **Rate limit:** 60 requests per 15 minutes per direct peer IP for this route; configurable through `EVENT_PUBLIC_RATE_LIMIT` and `EVENT_PUBLIC_RATE_TTL_MS`.
- **Result set:** Same upcoming, non-archived event set as `GET /api/events`. Supplied filters combine with AND.
- **Query Parameters:**
  - `name`: string (optional, case-insensitive partial match, bounded length)
  - `venue`: string (optional, case-insensitive partial match, bounded length)
  - `category`: string (optional, exact match on enum)
  - `startDate`: ISO timestamp with explicit offset (optional, inclusive lower bound: `startsAt >= startDate`)
  - `endDate`: ISO timestamp with explicit offset (optional, inclusive upper bound: `startsAt <= endDate`)
  - `minPrice`: bounded decimal string (optional, inclusive lower bound: `ticketPrice >= minPrice`)
  - `maxPrice`: bounded decimal string (optional, inclusive upper bound: `ticketPrice <= maxPrice`)
  - `page`: integer (optional, default 1, range 1–10,000)
  - `limit`: integer (optional, default 20, range 1–50)
- **Validation:** Reject malformed values and reversed date or price ranges with `400 Bad Request`. The frontend interprets date controls as full days in `Asia/Kolkata` and sends explicit UTC instants.
- **Ordering:** `startsAt` ascending, then `id` ascending for stable page boundaries.
- **Response (200 OK):** Same pagination structure as `GET /api/events`.
- **Presentation:** Event timestamps display in `Asia/Kolkata` using `en-IN` and a 24-hour clock; INR amounts display as exact decimal strings with `₹`.

#### `POST /api/events`
- **Access:** Protected (`ADMIN` only)
- **Request Body:**
  ```json
  {
    "eventCode": "TECH-2026",
    "name": "Global Tech Summit 2026",
    "venue": "Convention Hall A",
    "category": "CONFERENCE",
    "startsAt": "2026-12-15T18:00:00.000Z",
    "ticketPrice": "99.50",
    "availableTickets": 150
  }
  ```
- **Response (201 Created):** Full created event object with `ticketPrice` as an INR decimal string.
- **Error Responses:**
  - `400 Bad Request`: Invalid fields or `startsAt` in the past.
  - `401 Unauthorized`: Missing/invalid token.
  - `403 Forbidden`: Authenticated user is not an Admin.
  - `409 Conflict`: Event code already exists.

#### `PUT /api/events/:id`
- **Access:** Protected (`ADMIN` only)
- **Request Body:** Full replacement of editable fields (`eventCode`, `name`, `venue`, `category`, `startsAt`, `ticketPrice`); all fields are required. `ticketPrice` is an INR decimal string. Inventory is not edited here.
- **Response (200 OK):** Updated event object.
- **Error Responses:** `400`, `401`, `403`, `404`, `409`.
- **Lifecycle:** A non-archived event can be corrected after its start. Archived events cannot be updated.

#### `DELETE /api/events/:id`
- **Access:** Protected (`ADMIN` only)
- **Behavior:** Sets `isArchived: true` and `archivedAt: now()`.
- **Idempotency:** If already archived, return the same success response and preserve the original `archivedAt`.
- **Response (200 OK):**
  ```json
  {
    "message": "Event archived successfully.",
    "id": "0df006d6-fcf9-4ee2-bb8a-df596791ffb3"
  }
  ```

#### `GET /api/events/archived`
- **Access:** Protected (`ADMIN` only); the backend route guard is the security
  boundary.
- **Result set:** All archived events, including events whose start time is in
  the past. It does not include active events. Archive is a soft lifecycle
  state: records and booking references remain stored, while public discovery,
  booking, editing, and inventory changes are unavailable.
- **Query Parameters:** `page` (integer, default 1, range 1–10,000) and
  `limit` (integer, default 20, range 1–50), using the shared bounded
  `EventPaginationQueryDto`.
- **Ordering:** `archivedAt` descending, then `id` ascending for stable pages.
- **Response (200 OK):** The standard paginated event summary plus
  `archivedAt` (ISO timestamp) per item. Internal `isArchived` and booking
  owner data are not serialized.
- **Errors:** `400` for invalid pagination; `401` for missing/invalid token;
  `403` for non-admin callers; `429` when the route limit is reached.
- **Mutation behavior:** Read only. There is no restore or permanent-delete
  action in this API. The admin UI labels these as archived history.

#### `POST /api/events/:id/add-seats`
- **Access:** Protected (`ADMIN` only)
- **Lifecycle:** Only future, non-archived events can receive inventory.
- **Request Body:**
  ```json
  {
    "seats": 50
  }
  ```
- The `seats` value must be a positive bounded integer; reject additions that would exceed PostgreSQL's signed 32-bit integer maximum.
- **Response (200 OK):**
  ```json
  {
    "id": "0df006d6-fcf9-4ee2-bb8a-df596791ffb3",
    "availableTickets": 200,
    "added": 50
  }
  ```

---

### 4.3 Bookings Endpoints

#### `POST /api/events/:id/book`
- **Access:** Protected (authenticated `ATTENDEE` role only; identity comes
  from the verified JWT subject). A valid token with another role receives
  `403 Forbidden`.
- **Request Body:**
  ```json
  {
    "tickets": 2
  }
  ```
- `tickets` must be a positive JSON integer no greater than `2,147,483,647`,
  available inventory, or the largest quantity whose total fits
  `DECIMAL(10,2)`.
- **Response (201 Created):**
  ```json
  {
    "id": "e3b0c442-98fc-1c14-9afb-4c8996fb9242",
    "eventId": "0df006d6-fcf9-4ee2-bb8a-df596791ffb3",
    "eventName": "Global Tech Summit 2026",
    "ticketCount": 2,
    "unitPriceAtBooking": "99.50",
    "totalPrice": "199.00",
    "status": "CONFIRMED",
    "bookedAt": "2026-12-11T14:30:00.000Z"
  }
  ```
- **Error Responses:**
  - `400 Bad Request`: Invalid count, event has started, or booking total is
    outside the supported decimal range.
  - `401 Unauthorized`: Not logged in.
  - `403 Forbidden`: Authenticated caller is not an attendee.
  - `404 Not Found`: Event is missing or archived (same response).
  - `409 Conflict`: Insufficient tickets available.
  - `429 Too Many Requests`: Booking write rate limit exceeded.

The booking write limit defaults to 10 requests per 15 minutes per direct peer
IP and is configured with `BOOKING_RATE_LIMIT` and `BOOKING_RATE_TTL_MS`.
Express proxy trust remains disabled. The in-memory limiter is single-process
only; production multi-instance deployment needs shared storage and a
deliberately configured trusted proxy boundary.

#### `GET /api/bookings/me`
- **Access:** Protected; attendee only. Derive owner from the verified JWT
  subject and never accept an owner ID from the caller.
- **Pagination:** `page` defaults to 1 and is bounded to 1–10,000; `limit`
  defaults to 20 and is bounded to 1–50. Return `{data, meta}` ordered by
  `bookedAt DESC, id DESC`. The row allowlist is `id`, `eventId`, `eventName`,
  `eventStartsAt`, `venue`, `ticketCount`, `unitPriceAtBooking`, `totalPrice`,
  `status`, `bookedAt`, and `cancelledAt`; prices are decimal strings.
- **Rate limit:** 60 requests per 15 minutes per direct peer IP, configured by
  `BOOKING_HISTORY_RATE_LIMIT` and `BOOKING_HISTORY_RATE_TTL_MS`.
- Empty history returns `data: []` and `totalPages: 0`.

#### `POST /api/bookings/:id/cancel`
- **Access:** Protected (Booking owner only)
- A missing booking and a booking owned by someone else both return the same
  generic `404 Booking not found.` response to prevent booking-ID enumeration.
- **Response (200 OK):**
  ```json
  {
    "id": "e3b0c442-98fc-1c14-9afb-4c8996fb9242",
    "status": "CANCELLED",
    "cancelledAt": "2026-12-11T15:00:00.000Z",
    "message": "Booking successfully cancelled. Tickets returned to inventory."
  }
  ```
- **Error Responses:**
  - `400 Bad Request`: Event already started OR booking already cancelled.
  - `401 Unauthorized`: Not logged in.
  - `404 Not Found`: Booking is missing or is not owned by the caller (same response).

---

## 5. Frontend SPA Screen Architecture & Design Tokens

### 5.1 Route & Screen Map

| Route | Page | Status |
|---|---|---|
| `/` and `/events` | Public upcoming event discovery and search | Implemented in P3-02; route aliases wired in P5-01 |
| `/login` | Sign-in form calling `POST /api/auth/login` | Implemented in P5-01; frontend verification recorded in the P5-01 card |
| `/register` | Registration form calling `POST /api/auth/register` | Implemented in P5-01; frontend verification recorded in the P5-01 card |
| `*` | Not-found page with a discovery link | Implemented in P5-01 |
| `/my-bookings` | My Bookings and eligible cancellation | Implemented in P5-02 against P4-02's recorded API contract; live backend integration remains blocked until P4-02 is carried into this branch |
| `/admin/events` | Admin event and inventory management | Implemented in P5-03 using P3-01 APIs; backend authorization remains authoritative |

### 5.2 P5-01 Auth and session data flow

```mermaid
sequenceDiagram
  actor Visitor
  participant Page as React auth page/form
  participant Client as Typed auth API module
  participant API as NestJS auth endpoint
  participant Session as In-memory session context
  Visitor->>Page: Submit email and password
  Page->>Client: login/register(credentials)
  Client->>API: POST /api/auth/login or /api/auth/register
  API-->>Client: { user, accessToken }
  Client->>Client: Validate response shape and token expiry
  Client->>Session: Store allowlisted user/token in React memory
  Session-->>Page: Auth-aware navigation updates
  Note over Session: Expiry and sign-out clear state; reload starts signed out
```

Passwords are sent only in the request body to the same-origin `/api` path; they
are not put in URLs, browser storage, or application logs. The client constructs
a fresh allowlisted response object instead of retaining arbitrary API fields.
The decoded token expiry only schedules local session cleanup; the client does
not verify the signature or use role state as an authorization boundary. The
backend guard remains authoritative for protected requests. This bearer-only
design does not use cookies, so cookie CSRF controls do not apply; active
same-origin XSS could still act with the in-memory token. CSP and production
security headers remain hardening work.

### 5.3 Design Tokens & UI Guidelines (Tailwind CSS)
- **Color Palette:**
  - Primary / Brand: Emerald (`emerald-600`, `emerald-700`, `emerald-800`)
  - Neutral / Surface: Stone (`stone-50`, `stone-100`, `stone-200`, `stone-800`, `stone-900`)
  - Accent / Attention: Amber (`amber-600`) for warnings / low seat counts
  - Danger / Error: Rose / Red (`rose-600`, `red-700`) for cancellation / errors
- **Typography:** Inter, clean sans-serif; clear scale: `text-sm`, `text-base`, `text-lg`, `text-xl`, `text-3xl`.
- **States & Accessibility:**
  - Focus visible outlines (`focus:ring-2 focus:ring-emerald-500 focus:outline-none`).
  - Disabled states (`disabled:opacity-50 disabled:cursor-not-allowed`) for sold-out events and already-started events.
  - ARIA attributes: `aria-live="polite"` for dynamic search results, `role="alert"` for error banners.
