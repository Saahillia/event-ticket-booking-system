# Vercel and Neon deployment runbook

**Status:** P7 configuration was merged into `main` by PR #4 at
`bac4a91653b450bb01e6192d2b5741092d9b32d0`. PR #5 added Prisma Client
generation before NestJS compilation and merged as
`336336e0f8aef006dd329486858ac04163f44787`. A fresh build on that commit
generated Prisma Client but failed on Helmet's imported middleware type. The
first follow-up preview still failed; the current follow-up uses Node's
`createRequire` for Helmet's callable CommonJS export and passes local backend
build and security-header checks. Vercel verification is still pending.

An additional Vercel project preview failed with `NEXT_NO_VERSION` because it
is configured to expect Next.js. This repository's frontend is React/Vite; for
the frontend project, set Root Directory to `frontend` and Framework Preset to
Vite. The API project must use Root Directory `backend` and NestJS. This
project-setting issue cannot be corrected by the backend package build script.
No hosted deployment, database readiness check, or production smoke test has
been verified; keep the service protected until those checks pass.

This repository is a pnpm monorepo with a static React/Vite SPA and a NestJS
REST API. Use two Vercel projects from the same GitHub repository. The SPA uses
`VITE_API_BASE_URL` to call the API over HTTPS. The API enforces the exact
`WEB_ORIGIN`, keeps authentication/authorization in NestJS, and shares
throttling counters through PostgreSQL. Vercel runs API functions in Singapore
(`sin1`) beside the selected Neon Singapore region (`aws-ap-southeast-1`).
Neon has no Mumbai region in its current region list; region is fixed when a
Neon project is created. See [Vercel monorepos](https://vercel.com/docs/monorepos),
[NestJS on Vercel](https://vercel.com/kb/guide/ship-a-nestjs-app-on-vercel),
[Vercel build settings](https://vercel.com/docs/builds/configure-a-build),
[Vercel function regions](https://vercel.com/docs/functions/configuring-functions/region),
and [Neon regions](https://neon.com/docs/introduction/regions).

## 1. Prepare Neon and GitHub migration access

1. Create a Neon project in Singapore (`aws-ap-southeast-1`). Do not create it
   in a different region: Neon does not let an existing project change region.
2. Create a dedicated application role with only the access required by the
   app. The migration role should own the application schema; the runtime role
   needs `CONNECT`, `USAGE` on `public`, and `SELECT`, `INSERT`, `UPDATE`, and
   `DELETE` on the application tables. Grant the same table privileges to
   tables created later by the migration role through default privileges.
3. Obtain separate connection URLs: the runtime URL should use Neon's pooled
   endpoint (`-pooler`) for the serverless API and the restricted runtime role;
   the migration URL should use the migration role's direct endpoint. Keep
   both values private.
4. In GitHub Settings → Environments, create `production`, restrict deployments
   to `main`, and require a reviewer if that control is available for the repo.
   Add the migration URL as the environment secret
   `DATABASE_URL_MIGRATION`. Add `INITIAL_ADMIN_EMAIL` and
   `INITIAL_ADMIN_PASSWORD` as environment secrets only when ready to provision
   the first admin. Never use repository-wide or frontend `VITE_*` secrets for
   database credentials.
5. Merge the reviewed migration commit to `main`. In Actions, manually run
   **Controlled production database migration** against `main` and select the
   explicit confirmation. It runs `prisma migrate deploy` with the migration
   secret. It is not run during Vercel builds, Preview deployments, or ordinary
   pushes. Inspect the action result before deploying the API.

The initial migration creates the app tables and the rate-limit counter table.
The database-backed throttler uses a parameterized atomic upsert, stores only
hashed throttler keys, bounds connection pools to one connection per function
instance, and removes expired counter rows opportunistically in batches. If
Neon is unavailable, protected requests fail closed instead of silently
falling back to process-local counters. Database-backed counters add a write to
each throttled request; validate latency and Neon usage for the expected demo
traffic.

## 2. Create the API Vercel project

Import `Saahillia/event-ticket-booking-system` as a new project. Use these
settings (the API is the project shown in the user's Vercel screenshot):

| Setting | Value |
| --- | --- |
| Project name | `event-booking-api` (or another available name) |
| Root Directory | `backend` (change it from `./`) |
| Framework Preset | `NestJS` |
| Build Command | Use NestJS auto-detection; turn the override off |
| Output Directory | leave default/blank |
| Install Command | leave Vercel's pnpm/workspace detection enabled |
| Node.js Version | `24.x` |
| Function Region | `sin1` (Singapore) |

The API's Vercel config sets `sin1`; `backend/src/main.ts` is Vercel's
recognized NestJS entry point. Vercel's NestJS integration detects and builds
the app, so leave the Build Command override disabled and Output Directory at
its default. Do not add an `npm start` command. The checked-in `backend/package.json`
selects Node `24.x`; confirm the project setting also uses Node `24.x`. Set these
Vercel **Production** environment variables before the production deployment:

| Variable | Value or source |
| --- | --- |
| `DATABASE_URL` | Neon pooled URL for the restricted runtime role |
| `JWT_SECRET` | Fresh random secret of at least 32 bytes; create/store it in a password manager and Vercel, never in this repo |
| `WEB_ORIGIN` | Exact HTTPS origin of the frontend project, with no path or trailing slash |
| `RATE_LIMIT_STORAGE` | `postgres` |

The existing route-specific rate-limit defaults can remain unchanged for the
initial demo. Vercel supplies `VERCEL=1`; the API then uses Vercel's
platform-forwarded client IP header for rate-limit identity, without trusting
arbitrary `X-Forwarded-For` values. Do not put `DATABASE_URL`, `JWT_SECRET`, or
the admin password in frontend variables.

## 3. Create the frontend Vercel project

Import the same GitHub repository a second time:

| Setting | Value |
| --- | --- |
| Project name | `event-ticket-booking-system` (or another available name) |
| Root Directory | `frontend` |
| Framework Preset | `Vite` |
| Build Command | `pnpm run build` |
| Output Directory | `dist` |
| Install Command | leave Vercel's pnpm/workspace detection enabled |
| Node.js Version | `24.x` |

Set `VITE_API_BASE_URL` to the API project's exact HTTPS origin (for example,
`https://<api-project-domain>`; do not include `/api`). This value is public
frontend configuration, not a secret. After the frontend domain is assigned,
set the API project's `WEB_ORIGIN` to that exact origin and redeploy the API.
If either domain changes, update the corresponding environment variable and
redeploy both affected projects.

`frontend/vercel.json` sends unknown paths to `index.html` so React Router
routes continue to work on direct refresh. During setup, enable deployment
protection until the API and frontend origins, environment variables, and
smoke tests are correct. Do not point Preview deployments at the production
database. Either disable Preview deployments initially or configure a separate
Neon branch, API deployment, JWT secret, `WEB_ORIGIN`, and
`VITE_API_BASE_URL` for Preview. A dynamic Preview origin must not be added as
a wildcard to production CORS.

## 4. Bootstrap the admin and enter demonstration data

After the migration passes, add `INITIAL_ADMIN_EMAIL` and
`INITIAL_ADMIN_PASSWORD` to the protected GitHub `production` environment.
Use a unique random password stored in a password manager. Manually run
**Provision production administrator** on `main`, review the run, then remove
the bootstrap password secret after successful setup. The existing seed
synchronizes the password if run again, so every rerun deliberately resets
that account's password. The workflow never prints the credentials.

The demo-event seed script intentionally refuses remote databases. Start with
the empty discovery state, sign in with the provisioned administrator, and add
verified event details through the admin UI. Use inventory and prices only as
clearly labeled demonstration reservations; do not imply official ticket
availability. Preserve the source/attribution shown by the product.

## 5. First deployment checks and release controls

Keep deployment protected while performing these checks:

1. Open `/api/health` and `/api/health/ready` on the API origin. Readiness must
   report the migrated schema, and responses/logs must not expose connection
   strings or secrets.
2. Open the frontend root and directly refresh `/events`, `/login`,
   `/register`, `/my-bookings`, and `/admin/events` to verify SPA fallback.
3. Verify the frontend calls the API origin, CORS allows only the exact
   frontend origin, and a different origin receives no CORS permission.
4. Exercise registration, login/logout, event listing/search, booking,
   booking history/cancellation, and admin authorization with demo data. Check
   `429` and `Retry-After` behavior across separate API invocations, not only
   one warm function instance.
5. Inspect Vercel function logs and Neon query/connection metrics for errors,
   request IDs, and accidental secret output. Confirm Vercel HTTPS, function
   region `sin1`, and API runtime role privileges.
6. Configure Neon backups/restore retention appropriate to the intended use;
   perform a restore drill into a separate branch and record the actual result.
   Record monitoring/alert ownership, incident steps, and credential rotation
   procedure before calling this a production service.

The owner must finish account-side setup and supply the deployment URLs before
we can verify the hosted app. A passing local suite and a successful Vercel
build do not prove that the live database, CORS, route flows, monitoring, or
restore procedure work. No public production launch is represented as ready
until those checks have evidence.
