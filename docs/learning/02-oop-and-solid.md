# Lesson 2: OOP and SOLID from first principles

This lesson is conceptual preparation for the LLD. We are not creating a class for every assessment noun. We are learning how to put state, rules, and dependencies in places that make changes safer and easier to understand.

## Start with the problem: related data and rules

Imagine ticket inventory is represented by a number:

```ts
let availableTickets = 10
```

Any part of the program can now set it to `-500`, accidentally bypassing the booking rule, or forget that cancelling a booking should return tickets. The value exists, but the rules that give it meaning are scattered.

Object-oriented design groups related **state** (data) and **behavior** (operations) and controls how state changes. A well-designed object can protect an invariant—a rule that must always remain true.

```ts
class EventInventory {
  #availableTickets: number

  constructor(initialAvailableTickets: number) {
    if (!Number.isInteger(initialAvailableTickets) || initialAvailableTickets < 0) {
      throw new Error('Available tickets must be a non-negative whole number.')
    }

    this.#availableTickets = initialAvailableTickets
  }

  get availableTickets(): number {
    return this.#availableTickets
  }

  reserve(ticketCount: number): void {
    if (!Number.isInteger(ticketCount) || ticketCount < 1) {
      throw new Error('Ticket count must be a positive whole number.')
    }
    if (ticketCount > this.#availableTickets) {
      throw new Error('Not enough tickets are available.')
    }

    this.#availableTickets -= ticketCount
  }
}
```

This tiny example demonstrates encapsulation, but it is **not** our production concurrency solution: two API processes do not share this in-memory object. PostgreSQL must enforce the final inventory update atomically. Object design and database concurrency solve related but different problems.

## The four OOP ideas

### 1. Encapsulation — protect the rules around state

Encapsulation means an object controls how its internal state is read or changed. It is not merely “make fields private.” The point is to prevent invalid states and make allowed state transitions explicit.

In the booking domain, a `Booking` should not let arbitrary code change `status` from `cancelled` back to `confirmed`. A named operation such as `cancel(at)` can check the current status and event start time before making a transition.

**Why:** callers cannot accidentally skip the rule. The object offers meaningful operations instead of exposing unrestricted data mutation.

**When not to force it:** a plain response DTO can be a simple data shape. Giving every JSON object dozens of getters and setters does not add useful protection.

### 2. Abstraction — expose the useful capability, hide irrelevant detail

An abstraction describes what a caller can do without requiring it to know how the work is performed.

For example, the booking use case may need “save a booking.” It should not need to understand SQL connection pooling, Prisma query syntax, or table layout. A repository port can express the capability, while a PostgreSQL/Prisma adapter performs the storage work.

**Why:** the use case stays focused on policy, and storage details can be changed or isolated in tests.

**Important caution:** an abstraction is useful when it separates a real change boundary or makes behavior easier to test. An interface with exactly one implementation and no meaningful boundary may only add indirection.

### 3. Inheritance — specialize an existing contract (use sparingly)

Inheritance lets one class reuse or specialize behavior from a parent class. It creates a strong relationship: the child is expected to behave as a valid replacement for the parent.

**A tempting but weak design:** create `ConcertEvent`, `SportsEvent`, `TheatreEvent`, and `ConferenceEvent` subclasses just because the category names differ. If they share the same booking rules and differ only in a category value, a single `Event` with a category field is simpler.

Inheritance becomes useful when there is a stable “is-a” relationship and the child can honor the parent's contract. It becomes risky when the subclass must disable or contradict inherited behavior.

### 4. Polymorphism — use the same contract with different behavior

Polymorphism means a caller can use different implementations through one stable contract.

For example, a password-hashing capability might have a production Argon2id implementation and a deterministic test fake. The registration use case calls the capability; it does not care which concrete hasher is wired in.

**Why:** behavior can vary without the caller branching on concrete implementation types.

**Caution:** do not create multiple implementations just to demonstrate polymorphism. The project needs the capability boundary; an additional implementation is justified only by a real use or a focused test.

## Composition is often safer than inheritance

**Composition** means an object uses other objects to do work. `BookTicketsUseCase` can receive an event repository, booking repository, and clock as collaborators. It does not need to inherit from a database-specific base use case.

```text
BookTicketsUseCase
  ├── EventInventoryRepository
  ├── BookingRepository
  └── Clock
```

This makes dependencies visible and lets focused tests supply controlled implementations. It also avoids fragile parent-class behavior. Use inheritance when the substitutability relationship is genuinely strong; otherwise prefer composition.

## Cohesion and coupling

- **Cohesion:** how closely the work inside one module/class belongs together. A booking use case that validates and coordinates a booking has higher cohesion than a class that also formats HTML, sends unrelated analytics, and resets passwords.
- **Coupling:** how much one module depends on the details of another. If `BookTicketsUseCase` directly constructs Prisma, the business flow is tightly coupled to that database client.

Good design aims for **high cohesion and low unnecessary coupling**, not zero dependencies. A booking operation necessarily depends on the concepts of a booking and available inventory.

## SOLID: five principles for managing change

SOLID is a set of design heuristics. It helps reason about where code changes when requirements change. It is not a checklist that requires an interface, abstract class, or design pattern for every feature.

### S — Single Responsibility Principle

> A module should have one cohesive responsibility and one main reason to change.

**Weak design:** one `EventsController` handles HTTP parsing, password hashing, seat reservation SQL, event search, email formatting, and cancellation rules.

**Better direction:** the controller translates HTTP; a booking use case coordinates a booking; a domain object protects booking state; a persistence adapter performs database work.

“One reason to change” does not mean “one method per class.” Splitting a small, cohesive use case into many tiny classes can make the flow harder to follow.

### O — Open/Closed Principle

> Keep stable behavior intact while making a required new variation possible.

Suppose search has a stable `SearchCriteria` input and the search use case coordinates filters through a defined capability. A new supported filter should fit that capability without forcing unrelated booking or authentication code to change. Some search code may still need updating: Open/Closed does not mean “never edit existing code”; it means protect stable behavior from repeated, unrelated changes.

An extension point is justified when variation is expected or exists. Building a plug-in framework for hypothetical event providers is not more open/closed; it is unneeded complexity.

### L — Liskov Substitution Principle

> If code expects a base contract, every implementation or subtype must honor that contract.

If `BookingRepository.save()` promises to persist and return the saved booking, an implementation must not silently return success without saving. If a parent `Booking.cancel()` guarantees “either the booking transitions once or a clear domain error occurs,” a child must not silently ignore cancellation.

This principle is why inheritance and interfaces need behavioral contracts, not only matching method names.

### I — Interface Segregation Principle

> Callers should not be forced to depend on methods they do not use.

If event search only reads events, it should not need admin-only methods for deleting events or adding seats. A large interface can be divided into cohesive capabilities if different callers genuinely need different operations.

Too many one-method interfaces are also harmful. Split an interface when it removes real coupling or improves a meaningful substitution/test boundary—not to satisfy a numeric rule.

### D — Dependency Inversion Principle

> High-level policy should not depend directly on low-level implementation details; both should meet at a useful abstraction.

The booking rule is high-level policy. PostgreSQL and Prisma are storage details. The use case should depend on a repository capability, and a Prisma adapter should implement that capability.

```text
Booking use case ──depends on──> Booking repository contract
                                      ▲
                                      │ implements
                               Prisma adapter
```

NestJS dependency injection is one way to wire the implementation at startup. Dependency inversion is the design idea; dependency injection is a mechanism that can help implement it.

## How SOLID fits the project architecture

```text
HTTP controller
  → booking use case
      → domain rules (Booking, Event inventory)
      → persistence contract
          ← Prisma/PostgreSQL adapter
```

- The **controller** owns HTTP translation, not inventory policy.
- The **use case** coordinates the operation and transaction boundary.
- The **domain** expresses booking/event rules without depending on NestJS.
- The **adapter** translates persistence operations to Prisma/PostgreSQL.
- Dependency injection connects the contract to the adapter at runtime.

This is the direction we will evaluate in the LLD, not a promise to create one class for every box. The implementation should be the smallest structure that keeps each responsibility understandable and testable.

## Common overengineering traps

- An interface for every class even though there is no replacement or test boundary.
- A generic “base service” that hides the actual booking flow.
- A repository abstraction that only forwards every Prisma call unchanged.
- Inheritance trees based on labels such as concert/theatre when the behavior is identical.
- A separate microservice for each domain noun before any scaling/team need exists.
- Applying SOLID by counting files rather than observing change impact and dependencies.

## Practice questions

Try explaining these after reading the examples; none are prerequisites for continuing.

1. What invalid inventory state does encapsulation help prevent in the `EventInventory` example?
2. Why can a production booking rule not rely only on an in-memory object?
3. Give one example of a useful abstraction in the booking system and name the implementation detail it hides.
4. Why is `ConcertEvent extends Event` probably unnecessary if category is its only difference?
5. How does composition help test a booking use case?
6. If adding a search filter requires editing password hashing code, which design smell might that suggest?
7. Why is a repository that returns success without persisting a booking a Liskov/substitution problem?
8. When would splitting a large repository interface help, and when would it become needless fragmentation?
9. In the dependency diagram, which component is policy and which is a detail?
10. Name one situation where following SOLID too literally could make a small feature harder to understand.

### Possible reasoning

1. Callers cannot directly set inventory to a negative number; they must use the checked reservation operation.
2. Separate API processes do not share one in-memory object, and simultaneous requests can race; database atomicity is still required.
3. A repository capability such as `saveBooking` hides Prisma/SQL and lets the use case focus on booking behavior.
4. If category only changes a label and not behavior, a category field is simpler than a subtype.
5. Tests can supply controlled repository/clock implementations without connecting to PostgreSQL or waiting for real time.
6. It suggests unrelated responsibilities or dependencies have been coupled; search and password hashing should not change together.
7. Callers rely on the persistence promise. A silent no-op violates that behavioral contract even if the method signature matches.
8. Split when distinct callers need distinct cohesive capabilities; do not fragment into tiny interfaces with no independent consumer or variation.
9. The booking use case is policy; Prisma/PostgreSQL is an implementation detail.
10. Creating many interfaces/classes for a one-off, stable behavior can make navigation and changes slower without reducing coupling.

## Interview-ready summary

> “OOP groups state and behavior so objects can protect meaningful invariants. Encapsulation protects state, abstraction hides irrelevant details, inheritance models a true substitutable specialization, and polymorphism allows implementations behind one contract. We prefer composition when it keeps dependencies explicit. SOLID helps control reasons to change and dependency direction, but we apply it to real change boundaries rather than creating interfaces and classes mechanically. In this application, HTTP, booking policy, domain rules, and Prisma persistence have different responsibilities, so we keep them separate and test the important boundaries.”
