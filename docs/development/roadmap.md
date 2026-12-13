# Delivery roadmap and engineering workflow

## Milestones

For detailed dependencies, decisions, acceptance gates, the first suggested
implementation slice, and release readiness, follow the
[end-to-end implementation plan](implementation-plan.md). This roadmap is the
short milestone overview; the detailed plan does not change feature status.

### 0. Product and foundation — current

- Confirm scope, stack, architecture boundaries, and quality requirements.
- Establish workspace, formatting/lint/type-check conventions, environment template, and local PostgreSQL startup.
- Add a verified setup guide and architecture/decision records.

### 1. Learn design foundations alongside implementation

- Learn the client/server boundary, HTTP/API contracts, separate applications versus separate repositories, and monorepo versus microservices.
- Learn object-oriented programming, composition, cohesion/coupling, and all five SOLID principles using small event-booking examples.
- Learn layers, dependency direction, dependency injection, domain rules, entities/value objects, UML, and where each responsibility belongs.
- Introduce each concept before asking for practice; questions are learning exercises, not a gate or an assumed prerequisite.
- Study the [application-boundary lesson](../learning/01-application-boundaries.md) and [OOP/SOLID lesson](../learning/02-oop-and-solid.md) as the related slices are planned. Teach concepts before practice questions; learning is not a gate that blocks implementation.

### 2. Domain model and persistence

- Specify event, user, and booking lifecycle in an LLD.
- Define Prisma schema, indexes, constraints, migrations, and deterministic test data/admin provisioning.
- Add PostgreSQL-backed test infrastructure.

### 3. Authentication and authorization

- Write tests for registration/login validation, password hashing, token behavior, role guards, and non-escalation.
- Implement attendee/admin authorization with clear API errors.

### 4. Event management and discovery

- Implement event CRUD, unique event code behavior, upcoming event pagination, and search filters.
- Add admin event management UI and attendee discovery/filter UI.

### 5. Booking lifecycle

- Write tests first for ticket validation, capacity boundaries, concurrent reservations, price snapshots, ownership, event-start checks, and one-time cancellation.
- Implement transaction-safe booking, inventory updates, and cancellation.
- Add booking and “My Bookings” user journeys.

### 6. Hardening and delivery

- Add end-to-end coverage, accessibility/responsive review, security configuration review, and operational health checks.
- Verify clean-clone setup, run the full suite, capture screenshots and a truthful test report.
- Complete README setup/deployment instructions and the mandatory “My AI Usage” section.
- Export every AI chat session unchanged into `prompts/` and validate submission contents.

Milestones may be refined as requirements are implemented. Each change that materially changes scope or architecture should update the relevant documentation and decision records.

## Definition of done for an implementation slice

1. Acceptance criteria and API/UI behavior are explicit.
2. Explain the problem and why the chosen design solves it; compare realistic alternatives and trade-offs.
3. Introduce the relevant concepts from first principles, trace how the request moves through the code, and include interview questions/practice for the slice.
4. Add a focused behavior test before production changes and run it. Record a
   genuine expected assertion/response failure (Red); environment or setup
   failures do not count.
5. Implement the smallest complete change and rerun that same test to record
   Green.
6. Refactor after Green, then rerun focused tests and relevant lint, typecheck,
   build, and integration checks. Preserve the Red-Green-Refactor evidence in
   the work-item card and, when commits are authorized, in separate descriptive
   commits on the same phase branch. Push only after verification is green.
7. API contract, HLD/LLD, setup docs, and examples are updated where affected.
8. Errors, authorization, boundary conditions, and persistence side effects are reviewed.
9. The change is described in a small conventional commit; AI-assisted commits include the required co-author trailer.

Do not infer TDD from the existence of tests, a later passing suite, or a plan
written after implementation. If work was already present before a Red result
was recorded, preserve it and mark that part of the TDD evidence as unverified;
do not manufacture a failure or rewrite commit history.

## Guided learning format

For every substantial stack or design choice, implementation walkthrough, and new engineering concept, the project notes will answer:

- **What are we building/changing?**
- **Why is this needed by the product or quality attribute?**
- **Why this tool/pattern, and why not the plausible alternatives?**
- **How does it work, and where does the responsibility belong?**
- **What trade-offs, failure modes, and security considerations should we know?**
- **How can we verify it?** Tests, commands, diagrams, and observable behavior.
- **How would you explain or defend it in an interview?**

Learning notes will finish a concept with 5–10 or more practice questions when appropriate. Questions should build understanding (including design trade-offs), not merely ask the learner to repeat definitions. The final delivery milestone includes a project-specific interview preparation guide.

Assume no prior knowledge. Teach the concepts and worked examples first, include the reasoning/model answer in the notes, and only then offer practice questions. Never block project progress on the learner already knowing an answer.

## Working agreements

- Prefer cohesive modules and explicit dependencies; apply SOLID where it improves separation and testability, not as a reason to add abstractions without a use case.
- Keep controllers thin, use cases explicit, and domain rules independent of UI.
- Use one branch per phase; keep every work-item card in a phase on that branch
  and start a new branch for the next phase. Keep `main` free of direct
  feature work and preserve uncommitted files when changing branches.
- Use integration tests for database transactions and constraints; mocks alone cannot prove inventory correctness.
- Do not commit credentials, local database files, generated coverage, or fabricated test evidence.
- Record actual commands and outcomes in README only after they have been run and verified.
