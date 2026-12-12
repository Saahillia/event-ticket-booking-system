# Environment configuration

## Files and purpose

- Root `.env.example` is the tracked Docker Compose template; root `.env` contains local PostgreSQL container settings and is ignored by Git.
- `backend/.env.example` is the tracked backend template; `backend/.env` contains local API settings and is ignored by Git.
- The frontend currently has no `.env`; its API client uses the same-origin `/api` path, which the Vite development server proxies to the backend.

Do not put real passwords, signing keys, or production endpoints in `.env.example`, source code, screenshots, logs, or commits. Production values belong in the deployment platform's secret/environment manager.

## Variables

| Variable | Purpose | Status |
|---|---|---|
| `POSTGRES_USER` | Root `.env`: local PostgreSQL container user | Used by Compose; blank values fall back to local defaults |
| `POSTGRES_PASSWORD` | Root `.env`: local PostgreSQL container password | Used by Compose; replace the local default with your own value |
| `POSTGRES_DB` | Root `.env`: local PostgreSQL database name | Used by Compose; blank values fall back to local defaults |
| `PORT` | `backend/.env`: backend HTTP port | Used now; defaults to `3000` |
| `WEB_ORIGIN` | `backend/.env`: exact browser origin allowed by API CORS | Used now; defaults to `http://localhost:5173`. Configure one HTTP(S) origin with no path, wildcard, credentials, or trailing slash; invalid values fail startup. |
| `DATABASE_URL` | `backend/.env`: Prisma connection string | Used by the Prisma/PostgreSQL boundary; P1-01 migration is present on the current feature branch and PostgreSQL integration tests use only the separately guarded test URL |
| `JWT_SECRET` | `backend/.env`: HS256 signing key | Required when the auth module starts; must be at least 32 bytes. Generate a unique local value with `openssl rand -base64 48`; keep it out of source control |
| `AUTH_REGISTER_RATE_LIMIT` | `backend/.env`: registration requests per IP | Defaults to `5`; must be a positive safe integer |
| `AUTH_REGISTER_RATE_TTL_MS` | `backend/.env`: registration rate-limit window | Defaults to `900000` (15 minutes); must be a positive integer no greater than `2147483647` |
| `AUTH_LOGIN_RATE_LIMIT` | `backend/.env`: login requests per IP | Defaults to `10`; must be a positive safe integer |
| `AUTH_LOGIN_RATE_TTL_MS` | `backend/.env`: login rate-limit window | Defaults to `900000` (15 minutes); must be a positive integer no greater than `2147483647` |
| `EVENT_MUTATION_RATE_LIMIT` | `backend/.env`: authenticated administrator requests per event mutation route and direct client IP | Defaults to `30`; must be a positive safe integer |
| `EVENT_MUTATION_RATE_TTL_MS` | `backend/.env`: event mutation rate-limit window for each route | Defaults to `900000` (15 minutes); must be a positive integer no greater than `2147483647` |
| `EVENT_PUBLIC_RATE_LIMIT` | `backend/.env`: public event list/search requests per route and direct client IP | Defaults to `60`; must be a positive safe integer |
| `EVENT_PUBLIC_RATE_TTL_MS` | `backend/.env`: public event read rate-limit window for each route | Defaults to `900000` (15 minutes); must be a positive integer no greater than `2147483647` |
| `BOOKING_RATE_LIMIT` | `backend/.env`: attendee booking write requests per route and direct client IP | Defaults to `10`; must be a positive safe integer |
| `BOOKING_RATE_TTL_MS` | `backend/.env`: booking write rate-limit window for each route | Defaults to `900000` (15 minutes); must be a positive integer no greater than `2147483647` |
| `INITIAL_ADMIN_EMAIL` | `backend/.env`: initial administrator identity | The repository's configured owner is Saahil Lia (`saahilklia22@gmail.com`); change only when intentionally transferring administration |
| `INITIAL_ADMIN_PASSWORD` | `backend/.env`: initial administrator credential | Required only when explicitly running the admin seed; use a unique secret and never commit or log it |

Make the PostgreSQL credentials and `DATABASE_URL` agree. URL-encode reserved characters in a password used inside a connection string.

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
