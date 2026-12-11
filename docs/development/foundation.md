# Foundation implementation: what and why

## What exists in this step

- A pnpm workspace containing separate `backend/` and `frontend/` applications.
- A NestJS API with a small `GET /api/health` liveness response.
- A React/Vite landing page showing that the product is in its foundation phase.
- Tailwind CSS integrated into the Vite build.
- A Docker Compose PostgreSQL service, configured for local development only.
- An API unit test, API HTTP-level test, and a web rendering test.
- Shared workspace commands for development, build, lint, test, and type-check.

## Why these pieces

### Workspace and app boundaries

The assessment requires a full-stack system, but the browser app and API have different runtime/security responsibilities and may be deployed independently. A pnpm workspace keeps their source, scripts, and dependency graph in one fresh repository without coupling their build outputs. Nx/Turborepo could add caching and task-graph features, but there is not yet enough project scale to justify another tool.

### Node.js, TypeScript, and pnpm

Node.js is the API runtime and TypeScript is the common language across both apps. The compile-time checks help detect contract and refactoring mistakes, but do not validate untrusted HTTP input at runtime; Nest validation will do that. pnpm's workspace support and lockfile provide reproducible dependency installation while avoiding duplicated dependency trees. npm workspaces were viable, but pnpm is the selected monorepo workflow. The separate-apps-versus-repositories choice is explained in the [architecture overview](../architecture/architecture-overview.md).

### NestJS bootstrap

The API starts with a global `/api` route prefix so API paths are explicit and can later be versioned without colliding with frontend routes. A global `ValidationPipe` is configured to reject unknown request fields and transform declared DTO inputs; individual DTO rules will be added with each API feature. CORS is restricted to the configured web origin instead of allowing every origin.

`GET /api/health` is a **process liveness** check only. It confirms the HTTP application can answer a request; it does not yet verify PostgreSQL or other dependencies. A separate readiness check should be added when persistence is connected, rather than returning a misleading “healthy” response for an unavailable database. Node 24's built-in `process.loadEnvFile` loads `backend/.env` when present; avoiding an extra config package also avoids a peer-version mismatch with the current NestJS major. A separate read-only `SELECT 1` smoke test later confirmed that the configured database URL can connect, but the NestJS application still has no database integration.

### React, Vite, and Tailwind

React provides the component/UI model mandated by the assessment; Vite provides the development server and production bundling. Tailwind is wired through its Vite plugin and imported once in the app stylesheet. The landing page is deliberately a setup-status screen, not a claim that discovery or booking has been implemented.

### Tests

The API unit test verifies controller behavior without an HTTP server. The API e2e test crosses the HTTP routing boundary, which catches route-prefix/serialization mistakes. The web test verifies the page's accessible heading and honest setup status. These checks are a foundation only; booking correctness later requires PostgreSQL integration tests, including concurrent operations.

## Concepts introduced

- **Monorepo/workspace:** one repository and dependency lock for multiple independently runnable apps.
- **Liveness vs readiness:** liveness answers whether a process is responding; readiness answers whether it can safely serve its dependencies-backed workload.
- **DTO validation:** runtime validation of serialized client input; TypeScript types disappear at runtime and are not validation.
- **CORS:** browser-enforced cross-origin access policy; not authentication or an API firewall.
- **Unit vs HTTP/e2e test:** unit tests isolate code; HTTP-level tests exercise routing and serialization. Neither alone proves database transaction correctness.
- **Utility-first CSS:** Tailwind classes compose styles at the element; reusable visual patterns should still be expressed as accessible components when repeated.

For first-principles explanations and worked examples, start with the [learning path](../learning/00-learning-path.md) and [separation-of-applications lesson](../learning/01-application-boundaries.md). The notes include the answers before the practice questions; no prior knowledge is expected.

## Verification commands

After dependency installation:

```bash
pnpm test
pnpm test:e2e
pnpm lint
pnpm typecheck
pnpm build
```

PostgreSQL local setup:

```bash
cp .env.example .env
docker compose up -d postgres
docker compose ps
```

The sample environment values are for local development only. No application database connection is implemented yet; that belongs to the persistence milestone.

## Interview and practice questions

1. Why place the frontend and backend in one repository if they can deploy independently?
2. What does TypeScript protect us from, and what input validation does it not provide?
3. What is the difference between NestJS dependency injection and manually constructing a service?
4. Why is CORS not an authentication mechanism?
5. What does the current health endpoint prove, and what would a readiness endpoint need to check?
6. What additional risks does an HTTP-level test catch compared with a controller unit test?
7. Why can a mocked repository test not prove that simultaneous bookings will not oversell inventory?
8. What would justify adding Nx/Turborepo, and what maintenance cost would it introduce?
