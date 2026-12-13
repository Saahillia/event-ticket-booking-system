# Learning path: understand before implementing

This project is also a guided course. It assumes no prior knowledge of architecture, OOP, or SOLID. The goal is to understand why a design works, when it is useful, and what its trade-offs are—not to memorize pattern names.

## How each lesson works

Each topic will be taught in this order:

1. **Plain-language idea** and the problem it solves.
2. **Why it matters here**, using the event-booking product.
3. **Worked example** with a diagram or small code sample.
4. **Alternatives and trade-offs**, including when the selected approach would not be a good fit.
5. **How we will test or observe it** in this project.
6. **Interview explanation** and 5–10+ practice questions, with reasoning/answers available in the notes.

Questions come after explanations. They are practice, never an entrance exam. If a concept is unclear, we will revisit it with a smaller example before using it in production code.

## Curriculum

### A. Understand the system boundary

1. Frontend versus backend; browser/server; HTTP request/response; API contract.
2. Separate applications versus separate repositories; monorepo versus multi-repo.
3. Modular monolith versus microservices; why two apps do not mean a microservices architecture.
4. Static TypeScript checks versus runtime validation; liveness versus readiness.
5. Database transactions and the overselling race.

Start with [Lesson 1: application boundaries and the five foundation questions](01-application-boundaries.md).

### B. Learn object-oriented design

1. Values, objects, classes, state, and behavior.
2. Encapsulation, abstraction, inheritance, and polymorphism.
3. Composition versus inheritance; cohesion versus coupling.
4. Entities and value objects using `Event`, `Booking`, `Money`, and `EventCode`.

### C. Learn SOLID without overengineering

1. **S**ingle Responsibility: one cohesive reason to change.
2. **O**pen/Closed: add a supported variation without repeatedly rewriting stable behavior.
3. **L**iskov Substitution: implementations must honor the behavior promised by their abstraction.
4. **I**nterface Segregation: consumers should depend only on capabilities they use.
5. **D**ependency Inversion: policy should not be trapped inside a detail such as PostgreSQL or an HTTP framework.

Each principle will be shown in a small booking-system example, along with a deliberately overengineered counterexample. SOLID is a tool for reducing costly change, not a requirement to create an interface or class for every noun.

See [Lesson 2: OOP and SOLID from first principles](02-oop-and-solid.md).

Continue with [Lesson 3: administrator event management](03-admin-event-management.md)
to follow the verified P3-01 API, validation, authorization, persistence, and
testing boundaries.

For the P5-01 browser boundary, read
[Lesson 5: SPA routing and in-memory sessions](05-spa-routing-and-memory-sessions.md)
before extending the route tree or token lifecycle.

For attendee booking/history and administrator event journeys, read
[Lesson 6: attendee and administrator journeys](06-attendee-and-admin-journeys.md)
for the API flow, runtime response checks, authorization boundaries, and
transaction-verification limits.

For backend browser boundaries, see
[Lesson 7: API security headers and exact-origin CORS](07-api-security-headers-and-cors.md)
before changing security headers or allowed frontend origins.

For server-side error redaction, request IDs, and request receipt deadlines,
see [Lesson 8: safe errors, request IDs, and HTTP timeouts](08-safe-errors-request-ids-and-timeouts.md).

### D. Connect design to implementation

1. Layered architecture and dependency direction.
2. Controllers, DTOs, use cases, domain rules, repositories, and infrastructure adapters.
3. Dependency injection and how it supports replacement/testing.
4. UML use cases, class diagrams, sequence diagrams, and ERDs—and what each diagram can and cannot tell us.
5. TDD: unit, integration, and end-to-end tests; when mocks help and when they hide important behavior.

### E. Build the reliable ticketing domain

1. Relational data, keys, constraints, migrations, and Prisma.
2. ACID transactions, isolation, atomic updates, locking, and concurrency.
3. Booking lifecycle, price snapshots, cancellation, and idempotent state transitions.
4. REST semantics, error contracts, authentication, authorization, input validation, and web security.
5. Frontend state, accessible forms, async loading/error states, and API client boundaries.
6. Operations: configuration, logging, health/readiness, deployment, and observability.

## How this applies to code work

We will not begin the event/booking schema or production booking flow until the relevant concepts have been taught and written down. Then we will write focused tests, implement a small slice, explain the code path and alternatives, and update the LLD and runbook. The curriculum can adapt if implementation reveals a new concept we need to learn.
