# Lesson 1: application boundaries and foundation concepts

This lesson explains the five questions from the foundation check before asking you to practice them. You do not need to know these answers in advance.

## 1. Frontend, backend, and the API contract

### The simple picture

- **Frontend:** the part running in the user's browser. It displays events, accepts input, and shows results.
- **Backend:** the server application. It verifies requests, enforces business rules and permissions, and reads or changes stored data.
- **Database:** durable storage. The browser must not connect directly to it.
- **API:** the agreed way the frontend asks the backend to perform work. In this project it is HTTP with JSON requests and responses.

```mermaid
sequenceDiagram
  actor User
  participant Browser as React frontend
  participant API as NestJS backend
  participant DB as PostgreSQL
  User->>Browser: Clicks Book
  Browser->>API: POST /api/events/{id}/book with ticket count
  API->>API: Authenticate, validate, enforce booking rules
  API->>DB: Reserve inventory and store booking
  DB-->>API: Commit or reject
  API-->>Browser: HTTP status and JSON result
  Browser-->>User: Show confirmation or a useful error
```

### Why keep the boundary?

The browser is not trusted: a user can change browser code or send an HTTP request without using our UI. Therefore, the frontend can improve usability with early validation, but only the backend can enforce authoritative rules such as “the requester owns this booking” or “inventory cannot go below zero.”

The HTTP API is a **contract**: both sides agree on paths, methods, input/output shapes, and error meaning. A second client (for example, a mobile app) could use the same backend without sharing the React implementation.

**Why not let React access PostgreSQL directly?** That would expose database credentials and bypass the trusted place for authorization, validation, and transaction rules. Browser code is visible to users; server credentials and business invariants must remain server-side.

## 2. Separate applications does not mean separate repositories

This project has two distinct apps:

- `frontend/`: React SPA, its dependencies, dev server, and build.
- `backend/`: NestJS REST server, its dependencies, tests, and build.

They communicate only through HTTP. Each can be developed, built, and eventually deployed separately.

They currently share one Git repository, called a **monorepo**. This choice makes sense for one assessment submission and a single learner: one setup, one change history, and easy coordinated edits when an API response and its UI change together.

| Choice | What it means | Useful when | Cost |
|---|---|---|---|
| Monorepo (chosen for now) | Several apps in one repository | Shared ownership, coordinated changes, one submission | Repository-wide tooling and access are shared |
| Separate repositories | Frontend and backend have different Git repositories | Different teams, permissions, or release processes | API contract/version coordination and cross-repo setup become harder |

This is not a permanent rule. If separate teams or security boundaries appear, we can split repositories while keeping the HTTP contract. **Separate apps are a design boundary; repository count is a collaboration/tooling choice.**

### Why this is not microservices

The backend is planned as one deployable API with cohesive modules such as events, bookings, and users: a **modular monolith**. Microservices would split backend capabilities into separate networked services, each with deployment, communication, and data-consistency costs. Nothing in this assessment requires those costs. We will first make module boundaries clear inside one API; a service can be split later if a real scaling/team need appears.

## 3. Why TypeScript/NestJS instead of the other backend choices?

The assessment allows Node/TypeScript, Python, or Ruby. None is automatically the “professional” choice; each can build a good system.

- **TypeScript for both apps:** one language reduces context switching, lets contributors reuse language/tooling knowledge, and makes generating API client types practical. TypeScript checks source code while building; it does not inspect arbitrary JSON sent by a malicious or outdated client.
- **NestJS rather than Express:** Express is a small, flexible HTTP framework. That flexibility is valuable for small services, but teams must choose and consistently assemble more conventions themselves. NestJS supplies modules, dependency injection, validation hooks, guards, and testing seams, making boundaries visible for this learning project. It is not automatically better; a tiny API could be simpler with Express.
- **FastAPI/Django:** excellent Python options. FastAPI has strong request typing and OpenAPI support; Django has mature authentication, ORM, and admin features. They were not rejected for quality. We chose TypeScript to use the same primary language across React and the backend.
- **Rails:** a productive, convention-rich Ruby option. It is also suitable for this kind of application; TypeScript consistency is the deciding factor here.

**Key distinction:** TypeScript types help developers and tooling catch mistakes before running code. A value arriving over HTTP is still untrusted data until the server validates it at runtime.

## 4. Why PostgreSQL instead of SQLite or MongoDB?

Our core records have clear relationships:

- one user can have many bookings;
- each booking belongs to one user and one event;
- event codes must be unique;
- inventory must stay valid when bookings happen concurrently.

PostgreSQL is a relational database. It can enforce uniqueness and relationships with constraints and perform atomic multi-step transactions. That closely matches the data and correctness needs.

- **SQLite** is a real database, not “fake,” and is excellent for embedded, low-concurrency, or simple deployments. PostgreSQL is chosen because we want the integration/test database to match a concurrent server workload.
- **MongoDB** can run transactions too, and can be a good fit for document-shaped data. Here, relational ownership and integrity constraints are central, so PostgreSQL is the more direct model.

The important reason is not “SQL is always better.” It is: choose persistence semantics that make required invariants straightforward and verifiable.

## 5. Why TypeScript types cannot replace request validation

TypeScript annotations are removed when code is emitted as JavaScript. An HTTP client can send JSON that does not match our declared type. This declaration alone validates nothing at runtime:

```ts
type BookRequest = { tickets: number }
const request = body as BookRequest
```

The `as` assertion only tells the compiler to trust the programmer. It does not check the actual `body`.

A runtime DTO/validator checks the incoming value while the server is running:

```ts
import { IsInt, Min } from 'class-validator'

class BookTicketsDto {
  @IsInt()
  @Min(1)
  tickets!: number
}
```

With Nest's `ValidationPipe` and validator metadata, values such as `{ "tickets": 0 }`, `{ "tickets": 1.5 }`, or an unexpected field can be rejected with a clear client error. The DTO is a boundary check; the domain and database must still protect important invariants, especially concurrency-sensitive inventory.

**Why validate in more than one place?** Each layer has a different purpose: the UI helps a person correct mistakes quickly; the API rejects invalid/untrusted requests; database constraints protect persisted state if another code path or race bypasses an application check. We do not duplicate every rule blindly—each check should protect a clear boundary.

## 6. Liveness versus readiness

- **Liveness:** “Is this process running and answering?” Restarting may help if the process is dead or stuck.
- **Readiness:** “Can this process safely handle real work now?” It may need a database or other required dependency to be available.

Today's `GET /api/health` is liveness only. It returns `{ "status": "ok", "service": "event-booking-api" }` when the HTTP app is up. It does **not** prove PostgreSQL is connected, since persistence has not been implemented.

When PostgreSQL is connected, a readiness endpoint should perform an appropriate dependency check and return a non-ready response when the API cannot fulfill its contract. Keeping these meanings separate avoids a load balancer sending bookings to an API that cannot persist them.

## 7. Why booking needs a database transaction

Suppose one ticket remains and two people try to book one at nearly the same time. A naive sequence can race:

1. Request A reads “1 available.”
2. Request B reads “1 available.”
3. A inserts a booking.
4. B inserts another booking.

Both requests saw enough inventory before either changed it. Checking in application code and updating later is not enough.

The inventory reservation and booking insert must behave as one indivisible operation:

```text
BEGIN
  reserve tickets only if sufficient inventory still exists
  require that exactly one event row was updated
  insert the booking with a price snapshot
COMMIT
```

If reservation fails, do not insert the booking. If the insert fails, roll back the inventory change. PostgreSQL transactions provide the all-or-nothing boundary; an atomic conditional update or appropriate lock handles the race. The exact SQL/Prisma strategy belongs in the persistence LLD and must be proven with PostgreSQL-backed concurrent tests.

**Why not just check `availableTickets >= requestedTickets` in TypeScript?** Two requests can both pass the check before either writes. The final condition must be enforced atomically by the database operation.

## Terms to keep straight

| Term | Plain-language meaning |
|---|---|
| SPA | A browser application that updates its screens without reloading a whole server-rendered page for every action |
| REST API | HTTP endpoints used as a resource/action contract between clients and the server |
| Monorepo | One repository containing multiple applications or packages |
| Multi-repo | Separate repositories for separate applications |
| Modular monolith | One backend deployment whose code is divided into clear modules |
| DTO | Data Transfer Object: a defined shape for data crossing a boundary, often validated at runtime |
| Transaction | A group of database changes that commit together or are rolled back together |
| Liveness/readiness | Process availability versus ability to safely serve real requests |

## Practice questions

These are for after the explanations; no need to answer them before continuing.

1. If someone bypasses the React UI and sends `tickets: -3` directly, which component must reject it and why?
2. Could the frontend and backend be in separate repositories but still communicate? What contract would they need?
3. Why is the current design a modular monolith rather than microservices?
4. Name one situation where Express could be a better choice than NestJS.
5. Which database constraints would protect event codes and booking ownership?
6. What bug could happen if TypeScript assertions were mistaken for runtime validation?
7. Can a liveness check succeed while bookings still fail because PostgreSQL is unavailable? Explain.
8. Why must the inventory reservation and booking insert be atomic, and what must happen if either step fails?

### Possible reasoning

1. The API must reject it because the caller can bypass the browser; domain/database safeguards also protect the invariant.
2. Yes. They need a stable HTTP contract describing routes, request/response shapes, and error behavior.
3. There is one backend deployment/process, with internal modules; events and bookings are not separate network services.
4. A small API with few cross-cutting needs may benefit from Express's minimalism and avoid framework conventions it does not need.
5. A unique constraint protects event codes; foreign keys protect booking references to users/events; checks can protect positive ticket counts and non-negative inventory.
6. TypeScript's type is erased at runtime, so malformed JSON can still reach JavaScript code.
7. Yes. The process can answer liveness while a database-dependent operation fails; readiness should reflect required dependency availability.
8. The reservation and booking record must commit together. If either fails, roll back the other so inventory and bookings cannot disagree.

## Interview-ready summary

> “The React and NestJS applications are separate and communicate through a versionable HTTP contract, while sharing a monorepo for simpler coordination. The API is a modular monolith rather than premature microservices. We chose TypeScript/NestJS for a consistent stack and explicit backend boundaries, and PostgreSQL for relational constraints and transactions. TypeScript does not validate network input at runtime. Booking therefore uses runtime validation plus a database-atomic inventory and booking transaction. The current health route is only liveness; readiness will include dependency checks once persistence exists.”
