# Environment configuration

## Files and purpose

- Root `.env.example` is the tracked Docker Compose template; root `.env` contains local PostgreSQL container settings and is ignored by Git.
- `backend/.env.example` is the tracked backend template; `backend/.env` contains local API settings and is ignored by Git.
- The frontend currently has no `.env` because it does not yet need environment-specific configuration.

Do not put real passwords, signing keys, or production endpoints in `.env.example`, source code, screenshots, logs, or commits. Production values belong in the deployment platform's secret/environment manager.

## Variables

| Variable | Purpose | Status |
|---|---|---|
| `POSTGRES_USER` | Root `.env`: local PostgreSQL container user | Used by Compose; blank values fall back to local defaults |
| `POSTGRES_PASSWORD` | Root `.env`: local PostgreSQL container password | Used by Compose; replace the local default with your own value |
| `POSTGRES_DB` | Root `.env`: local PostgreSQL database name | Used by Compose; blank values fall back to local defaults |
| `PORT` | `backend/.env`: backend HTTP port | Used now; defaults to `3000` |
| `WEB_ORIGIN` | `backend/.env`: allowed browser origin for API CORS | Used now; defaults to `http://localhost:5173` |
| `DATABASE_URL` | `backend/.env`: Prisma connection string | Reserved for the persistence milestone; no current code reads it yet |

When persistence is implemented, make the PostgreSQL credentials and `DATABASE_URL` agree. URL-encode reserved characters in a password used inside a connection string.

## Why these values are split

The root file belongs to Docker Compose; the backend file belongs to the API process. Keeping them separate makes each application's configuration boundary clear. The backend's `DATABASE_URL` will be consumed by Prisma, not by the browser. Keeping the database URL server-side prevents exposing database credentials to frontend code.

The frontend does not need its own `.env` yet: it currently calls no API. When an API base URL is introduced, it will be a public frontend setting (Vite exposes `VITE_*` variables to browser code), so it must never contain a password or secret.

## Ignore rules

The root `.gitignore` excludes `.env` and `.env.*` in the repository and app folders while explicitly allowing `.env.example` templates. It also excludes dependency folders, build/test output, TypeScript build metadata, local editor files, and common private-key formats.
