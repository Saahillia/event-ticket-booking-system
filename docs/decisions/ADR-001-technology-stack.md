# ADR-001: Initial technology stack

- **Status:** Accepted for project foundation; revisit only with documented evidence.
- **Date:** 2026-12-11

## Context

The assessment requires a REST backend using Node.js/TypeScript, Python, or Ruby; persistent storage; token-based authentication; and a React SPA styled with Tailwind. The product also has inventory and cancellation rules where concurrent requests must not oversell or corrupt the seat count. The implementation should be suitable for a professional portfolio project, testable in layers, and straightforward to run locally.

## Decision

Use a TypeScript pnpm workspace with:

| Area | Choice |
|---|---|
| Runtime | Node.js 24 LTS line |
| Workspace/package manager | pnpm workspaces |
| Backend | NestJS with modular REST API |
| Frontend | React + TypeScript + Vite |
| Styling | Tailwind CSS |
| Database | PostgreSQL |
| Data access and migrations | Prisma |
| API contract | OpenAPI/Swagger |
| Authentication | Signed JWT bearer access token (planned) |
| Backend tests | Vitest; unit and integration boundaries |
| Frontend tests | Vitest + React Testing Library |
| End-to-end tests | Playwright, introduced with user journeys |
| Linting | Oxlint |
| Password hashing | Argon2id |
| Local infrastructure | Docker Compose for PostgreSQL |

## Rationale

- Node.js/TypeScript is explicitly allowed and can be shared across the API and SPA, reducing language/context switching and making it practical to share or generate API contracts. This does not make TypeScript inherently better than Python or Ruby; it is a consistency and learning choice for this React-centered project.
- Node.js 24 is selected over Node.js 22 because it is the newer LTS line at project start and has a longer support runway; Node 22 remains technically viable but would shorten the project's upgrade horizon.
- NestJS provides explicit modules, dependency injection, guards, pipes, and test seams that fit a layered architecture and make authorization boundaries visible.
- PostgreSQL supports relational integrity and transactions. Booking/cancellation inventory changes will be implemented atomically and tested against the real database behavior, not an in-memory substitute.
- Prisma provides typed persistence and versioned migrations while keeping SQL/database constraints available where needed.
- React, Vite, and Tailwind directly satisfy the required frontend technologies and support a fast accessible responsive SPA.
- Vite is a focused SPA build tool; server-side rendering and a full-stack web framework are not requirements for this system.
- OpenAPI provides a reviewable REST contract for the frontend, contributors, and API tests; the contract can also support generated client types rather than hand-maintained duplicate interfaces.
- pnpm workspaces keep the API and web application in one fresh repository while permitting independent builds and tests. npm workspaces could do the same; pnpm is selected as the consistent workspace/lockfile workflow, not because npm is inadequate.
- Node 24's built-in environment-file loader keeps local configuration simple without adding a package whose peer range does not yet include the scaffolded NestJS major.
- Docker Compose makes the PostgreSQL dependency reproducible for contributors without requiring a machine-wide database installation; production will use separately managed infrastructure.
- React Testing Library encourages assertions on accessible UI behavior rather than component internals; Playwright is reserved for cross-layer user journeys where it adds value.

## Consequences

- Developers need Node.js 24+ and pnpm; Docker is needed to run the local PostgreSQL service.
- The API and frontend remain separately deployable applications within one repository.
- Database-specific integration tests must run against PostgreSQL to validate transaction and constraint behavior.
- Authentication, CORS, token lifetime/rotation, secrets, and production deployment configuration must be explicitly designed before release; local defaults must not be treated as production security.
- This decision does not add payments, seat selection, or external ticketing integrations, none of which are required by the assessment.

## Alternatives considered

- **Express:** smaller and flexible, but requires more conventions and infrastructure to achieve the modular boundaries needed here.
- **Prisma:** provides a generated typed client and schema-driven migration workflow. TypeORM is more entity/decorator-oriented, while Drizzle exposes a more SQL-like API; either could work. We will retain the ability to use parameterized SQL for concurrency-critical work rather than forcing every operation through ORM abstractions.
- **Django:** its built-in admin, ORM, and mature authentication are strong advantages. It is not selected because it would introduce a second primary language and its built-in server-rendered conventions are not needed for the React SPA.
- **FastAPI:** an excellent typed Python API with automatic OpenAPI support. It is not selected because using Python for the API and TypeScript for the SPA adds language/tooling context for a project where shared TypeScript contracts are valuable.
- **Rails:** a productive, opinionated MVC framework with a strong ecosystem. It is not selected for the same deliberate TypeScript-consistency reason, not because Rails is unsuitable for ticketing.
- **Next.js:** suitable if server rendering, SEO-first pages, or server-side frontend behavior become product requirements. Vite is simpler for the assessment's explicitly single-page client application.
- **MongoDB:** can support transactions, but the core records and ownership relationships are naturally relational; PostgreSQL constraints and transactions fit these invariants directly.
- **SQLite:** a reliable embedded database and useful for local/single-user applications, but PostgreSQL is a closer fit for the expected concurrent reservation workload and the database used for integration testing.
- **Cookie-backed sessions:** they simplify server-side revocation but require a session store and careful CSRF/cookie configuration. The assessment calls for token-based authentication, so signed access tokens are selected; short lifetime and revocation/refresh trade-offs must be addressed before production.
- **bcrypt:** widely deployed and appropriate when configured correctly; Argon2id is selected for its memory-hard design and modern password-storage recommendation, with deployment resource costs to be measured.
- **Jest:** a well-supported alternative, especially common in NestJS examples; Vitest was kept because the generated NestJS 12 baseline already uses it and one compatible runner can be shared across the API and Vite-based web workspace.
- **ESLint:** the mature, extensible ecosystem is a strong option; Oxlint is selected as a fast common linter in both generated app baselines. If the project needs plugins or rules Oxlint cannot support, lint policy—not speed—takes priority and this choice should be revisited.
- **Monorepo tooling such as Nx/Turborepo:** deferred until coordination needs justify the extra build-system layer; pnpm workspaces are sufficient initially.

These are project-specific trade-offs, not universal rankings. If requirements change—for example, a back-office admin-first product, server-side rendering, or an existing Python/Ruby platform—the decision should be revisited rather than defended by habit.
