# Environment configuration

## Files and purpose

- Root `.env.example` is the tracked container-runtime template; root `.env` contains local PostgreSQL settings and is ignored by Git.
- `backend/.env.example` is the tracked backend template; `backend/.env` contains local API settings and is ignored by Git.
- The frontend currently has no `.env`; its API client uses the same-origin `/api` path, which the Vite development server proxies to the backend.

Do not put real passwords, signing keys, or production endpoints in `.env.example`, source code, screenshots, logs, or commits. Production values belong in the deployment platform's secret/environment manager.

## Variables

| Variable                     | Purpose                                                                                            | Status                                                                                                                                                                                                 |
| ---------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `POSTGRES_USER`              | Root `.env`: local PostgreSQL container user                                                       | Used by Compose; blank values fall back to local defaults                                                                                                                                              |
| `POSTGRES_PASSWORD`          | Root `.env`: local PostgreSQL container password                                                   | Used by Compose; replace the local default with your own value                                                                                                                                         |
| `POSTGRES_DB`                | Root `.env`: local PostgreSQL database name                                                        | Used by Compose; blank values fall back to local defaults                                                                                                                                              |
| `PORT`                       | `backend/.env`: backend HTTP port                                                                  | Used now; defaults to `3000`                                                                                                                                                                           |
| `WEB_ORIGIN`                 | `backend/.env`: exact browser origin allowed by API CORS                                           | Used now; defaults to `http://localhost:5173`. Configure one HTTP(S) origin with no path, wildcard, credentials, or trailing slash; invalid values fail startup.                                       |
| `DATABASE_URL`               | `backend/.env`: Prisma connection string                                                           | Used by Prisma in production/manual commands. The guarded backend development runner overrides it in the child process with the fixed loopback `event_booking` URL; it does not modify `backend/.env`. |
| `JWT_SECRET`                 | `backend/.env`: HS256 signing key                                                                  | Required when the auth module starts; must be at least 32 bytes. Generate a unique local value with `openssl rand -base64 48`; keep it out of source control                                           |
| `AUTH_REGISTER_RATE_LIMIT`   | `backend/.env`: registration requests per IP                                                       | Defaults to `5`; must be a positive safe integer                                                                                                                                                       |
| `AUTH_REGISTER_RATE_TTL_MS`  | `backend/.env`: registration rate-limit window                                                     | Defaults to `900000` (15 minutes); must be a positive integer no greater than `2147483647`                                                                                                             |
| `AUTH_LOGIN_RATE_LIMIT`      | `backend/.env`: login requests per IP                                                              | Defaults to `10`; must be a positive safe integer                                                                                                                                                      |
| `AUTH_LOGIN_RATE_TTL_MS`     | `backend/.env`: login rate-limit window                                                            | Defaults to `900000` (15 minutes); must be a positive integer no greater than `2147483647`                                                                                                             |
| `EVENT_MUTATION_RATE_LIMIT`  | `backend/.env`: authenticated administrator requests per event mutation route and direct client IP | Defaults to `30`; must be a positive safe integer                                                                                                                                                      |
| `EVENT_MUTATION_RATE_TTL_MS` | `backend/.env`: event mutation rate-limit window for each route                                    | Defaults to `900000` (15 minutes); must be a positive integer no greater than `2147483647`                                                                                                             |
| `EVENT_PUBLIC_RATE_LIMIT`    | `backend/.env`: public event list/search requests per route and direct client IP                   | Defaults to `60`; must be a positive safe integer                                                                                                                                                      |
| `EVENT_PUBLIC_RATE_TTL_MS`   | `backend/.env`: public event read rate-limit window for each route                                 | Defaults to `900000` (15 minutes); must be a positive integer no greater than `2147483647`                                                                                                             |
| `BOOKING_RATE_LIMIT`         | `backend/.env`: attendee booking write requests per route and direct client IP                     | Defaults to `10`; must be a positive safe integer                                                                                                                                                      |
| `BOOKING_RATE_TTL_MS`        | `backend/.env`: booking write rate-limit window for each route                                     | Defaults to `900000` (15 minutes); must be a positive integer no greater than `2147483647`                                                                                                             |
| `INITIAL_ADMIN_EMAIL`        | `backend/.env`: initial administrator identity                                                     | Blank in the template; set an operator-controlled email only before explicitly running the local admin seed                                                                                            |
| `INITIAL_ADMIN_PASSWORD`     | `backend/.env`: initial administrator credential                                                   | Blank in the template; set a unique secret only before explicitly running the local admin seed, and never commit or log it                                                                             |

Make the PostgreSQL credentials and `DATABASE_URL` agree. URL-encode reserved characters in a password used inside a connection string.

## Local development startup

Use `pnpm dev` or `pnpm --filter @event-booking/backend dev` for local work.
The backend runner first checks whether Docker Engine is active. If so, it
starts the repository's Compose `postgres` service; otherwise it uses the
existing `incubyte-postgres` Podman container, starting it or creating it with
the fixed local development settings if needed. Both paths bind PostgreSQL to
`127.0.0.1:5432` and use the `event_booking` database.

Before starting Nest watch mode, the runner checks that the URL points exactly
to the expected loopback host, port, database, and user, then retries the
idempotent checked-in `prisma migrate deploy` for a bounded period while
PostgreSQL initializes. If the local runtime or migration is unavailable, the
runner exits with a safe setup message; it does not start an API that will
produce database-backed 500 responses. It never prints the URL or credentials.

The development runner passes its local URL only to the Compose/migration/API
child processes. Node does not let `.env` overwrite an already-set process
variable, so Nest's normal `backend/.env` load cannot switch the watch server
back to a remote database. No file is rewritten. `start:prod` does not run
migrations: production migrations remain a separate, controlled deployment
operation, and production runtime credentials must not be used for local
development.

Liveness (`/api/health`) reports whether the process is running. Readiness
(`/api/health/ready`) reports whether PostgreSQL is reachable and all required
application tables exist. Connectivity alone does not mean the schema is
ready; apply the controlled migration before production traffic.

Public registration always creates an `ATTENDEE` and rejects caller-supplied
roles. Passwords are hashed with Argon2id before PostgreSQL persistence. Admin
accounts use the explicit seed procedure and credentials; do not expose admin
creation through public signup. The current schema has no fixed maximum admin
count, but no self-service admin-management screen or endpoint exists.
Both admin seed variables are blank in the tracked template. A deliberate seed
rerun synchronizes the password of the configured existing administrator, so
use it only as a controlled local operation and never as a production reset
mechanism.

## Why these values are split

The root file belongs to Docker Compose; the backend file belongs to the API process. Keeping them separate makes each application's configuration boundary clear. The backend's `DATABASE_URL` is consumed by Prisma and `JWT_SECRET` by the authentication module, never by the browser. Keeping these values server-side prevents exposing database credentials or signing keys to frontend code.

The frontend calls the API through a relative `/api` URL; Vite proxies that path to `http://localhost:3000` during development. This avoids separate browser CORS configuration for local development and keeps the browser API origin same-origin. A future deployment that separates frontend and backend origins must configure routing and the backend CORS allowlist deliberately. If a public frontend API URL is later needed, remember that Vite exposes `VITE_*` values in browser bundles; they must never contain passwords or secrets.

Auth, event mutation, public event-read, and booking-write limits use an
in-memory store and are reliable only for a single API process. Do not treat
them as a production multi-instance control; deployment requires shared
storage and trusted proxy configuration. Event mutation limits run after
authentication and admin-role checks; booking write limits run after
authentication and attendee-role checks; public read routes have a separate
per-route policy.
The backend explicitly limits JSON bodies to 100 KiB; this is a code-level
bound rather than an environment override.

## Ignore rules

The root `.gitignore` excludes `.env` and `.env.*` in the repository and app folders while explicitly allowing `.env.example` templates. It also excludes dependency folders, build/test output, TypeScript build metadata, local editor files, and common private-key formats.
