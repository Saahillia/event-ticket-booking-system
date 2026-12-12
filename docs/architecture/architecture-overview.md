# Architecture overview (HLD)

## Goals and quality attributes

- Correct inventory under concurrent booking/cancellation.
- Enforce authentication, ownership, and admin authorization at the API boundary.
- Keep HTTP, application orchestration, domain rules, and persistence concerns separable and testable.
- Make the REST API discoverable through an OpenAPI contract.
- Provide a responsive React SPA and reproducible local PostgreSQL environment.
- Keep documentation, tests, and implementation aligned as the system grows.

## System context

```mermaid
flowchart LR
  Attendee[Attendee] --> Browser[React SPA]
  Admin[Administrator] --> Browser
  Browser -->|HTTPS / JSON REST + access token| API[NestJS API]
  API -->|Prisma / SQL| DB[(PostgreSQL)]
```

The first release has no external payment or messaging provider. The browser never connects directly to the database.

## Frontend/backend boundary

The React SPA and NestJS API are separate applications under `frontend/` and `backend/`. They have separate dependencies, dev servers, build commands, and deployment artifacts; they communicate only through the HTTP API. This is an application boundary, not a requirement for two Git repositories and not a microservices architecture.

We are keeping both applications in one **monorepo** because this assessment asks for one fresh submission repository and the project is initially developed by one learner. This makes setup, documentation, and coordinated API/UI changes easier. The applications remain independently buildable and deployable. Separate repositories can be useful for different teams, access controls, or release cadences, but add API-version coordination and cross-repository setup overhead. We can split them later if the team or deployment needs justify it.

The backend is planned as a **modular monolith**: one API application organized into cohesive modules. Splitting events, bookings, and users into microservices now would add network, deployment, and data-consistency complexity without a demonstrated need.

```mermaid
sequenceDiagram
  actor Attendee
  participant Browser as React frontend
  participant API as NestJS backend
  participant DB as PostgreSQL
  Attendee->>Browser: Selects an action
  Browser->>API: HTTPS request using the documented REST contract
  API->>API: Authenticate, validate, and run the use case
  API->>DB: Read/write through the persistence boundary
  DB-->>API: Result
  API-->>Browser: HTTP status and JSON response
  Browser-->>Attendee: Update accessible UI state
```

The Phase 5 frontend implements public event discovery, registration/login,
attendee booking/history, and administrator event management routes. Auth form
submissions go through the typed frontend client; the allowlisted session stays
in React memory and clears at expiry, sign-out, or reload. Booking/history and
admin page tests use mocked HTTP responses. P4-02 backend history/cancellation
code remains in a separate Phase 4 worktree and is not part of the current
Phase 5 branch, so the route UI does not prove a complete live journey. The
API remains authoritative for identity, inventory, ownership, and roles.

## Logical components

```mermaid
flowchart TB
  subgraph Web[React SPA]
    Pages[Pages and routes]
    UI[Accessible UI components]
    Client[Typed API client and session state]
    Pages --> UI
    Pages --> Client
  end

  subgraph API[NestJS REST API]
    HTTP[Controllers / DTO validation]
    Auth[Authentication and authorization]
    Events[Events module]
    Bookings[Bookings module]
    Users[Users module]
    HTTP --> Auth
    HTTP --> Events
    HTTP --> Bookings
    Auth --> Users
    Bookings --> Events
  end

  Client --> HTTP
  Events --> Persistence[Prisma persistence]
  Bookings --> Persistence
  Users --> Persistence
  Persistence --> DB[(PostgreSQL)]
```

The diagram is a target boundary, not a claim that all modules already exist. Implementation will document each delivered slice and revise this view if the design changes.

## Backend layering target

1. **Presentation:** REST controllers, request/response DTOs, validation, OpenAPI metadata.
2. **Application:** use-case orchestration and transaction boundaries (register/login, create event, book tickets, cancel booking).
3. **Domain:** event/booking rules, state transitions, and domain-level errors independent of HTTP.
4. **Infrastructure:** Prisma repositories, password hashing, token signing, configuration and external adapters.

Dependencies point inward. Controllers translate transport concerns; they do not own booking rules or issue ad hoc database mutations.

## Core data model (conceptual)

```mermaid
erDiagram
  USER ||--o{ BOOKING : places
  EVENT ||--o{ BOOKING : receives
  USER {
    uuid id PK
    string email UK
    string password_hash
    string role
    datetime created_at
  }
  EVENT {
    uuid id PK
    string event_code UK
    string name
    string venue
    string category
    datetime starts_at
    decimal ticket_price
    int capacity
    int available_tickets
    datetime created_at
    datetime updated_at
  }
  BOOKING {
    uuid id PK
    uuid user_id FK
    uuid event_id FK
    int ticket_count
    decimal unit_price_at_booking
    decimal total_price
    string status
    datetime booked_at
    datetime cancelled_at
  }
```

This is a conceptual HLD model. Prisma field types, indexes, constraints, deletion behavior, and whether `capacity` is persisted will be specified in the LLD before schema implementation. Prices use fixed-precision decimal arithmetic; floating-point money is not acceptable.

## Preliminary domain UML

```mermaid
classDiagram
  class User {
    +UUID id
    +Email email
    +UserRole role
  }
  class Event {
    +UUID id
    +EventCode eventCode
    +Instant startsAt
    +Money ticketPrice
    +int availableTickets
    +reserveTickets(count)
    +restoreTickets(count)
  }
  class Booking {
    +UUID id
    +int ticketCount
    +Money unitPriceAtBooking
    +Money totalPrice
    +BookingStatus status
    +cancel(at)
  }
  User "1" --> "0..*" Booking : places
  Event "1" --> "0..*" Booking : is reserved by
```

This class diagram expresses domain responsibilities and cardinalities, not a finalized code or database schema. Value objects such as `Money` and `EventCode` are candidates for the LLD; they should only be introduced if they make validation and invariants clearer than validated primitives.

## Critical booking flow

```mermaid
sequenceDiagram
  actor Attendee
  participant API as NestJS API
  participant DB as PostgreSQL
  Attendee->>API: POST /api/events/:id/book {tickets}
  API->>API: Authenticate and validate integer >= 1
  API->>DB: Begin transaction
  API->>DB: Atomically reserve only if event is upcoming and inventory is sufficient
  DB-->>API: Reservation succeeds or no matching inventory row
  API->>DB: Insert booking with price snapshot and confirmed status
  API->>DB: Commit
  API-->>Attendee: 201 booking, or clear conflict/validation response
```

The exact locking/conditional-update strategy is an LLD decision. It must prevent a check-then-update race, and PostgreSQL integration tests must verify it. A failed operation rolls back both the booking insert and inventory mutation.

## Security and reliability baseline

- Hash passwords with Argon2id; never persist or log plaintext passwords.
- Validate and normalize all external inputs; enforce role/ownership on every protected use case.
- Keep secrets in environment configuration and out of source control; commit only placeholders in `.env.example`.
- Use TLS in deployed environments, restrictive CORS, safe error responses, and security headers.
- Apply database foreign keys, unique constraints, and appropriate checks in addition to application validation.
- Use explicit transaction boundaries for inventory-affecting actions.
- Add request IDs and structured logs without tokens, passwords, or other sensitive values.
- Health/readiness endpoints and operational deployment settings will be designed before deployment.

## Deployment shape (planned)

The web SPA and API can be deployed independently. PostgreSQL is a managed or separately operated service; migrations run as a controlled release step. The initial local development setup will use Docker Compose for PostgreSQL and separate application processes. Production platform selection is intentionally deferred.
