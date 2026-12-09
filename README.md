# Empire of Forex Web Project

Empire of Forex is a full-stack fintech and trading platform that combines a public marketing site, authentication, investor dashboard, signal marketplace, account dashboard, transaction and withdrawal flows, and an administrative control surface.

## Project Scope

This repository contains:

- Backend: Express.js + TypeScript + Prisma + PostgreSQL-ready API
- Frontend: Next.js + TypeScript + App Router + Tailwind styling
- Docker compose setup for local or production-style orchestration

## Main Product Areas

1. Public landing pages for services, trading signals, investment plans, and blog content
2. Authenticated investor dashboard for portfolio, transactions, investments, funds, and signals
3. Admin dashboard for user management, signal management, support, withdrawals, and notifications
4. Broker, withdrawal, notification, support, and analysis features for complete customer lifecycle management

## Repository Layout

- `backend/` node API resources and Prisma schema
- `frontend/` Next.js UI and app routes
- `docs/` project documentation

## Documentation

- Developer guide: `docs/DEVELOPER_GUIDE.md`
- User guide: `docs/USER_GUIDE.md`

## Backend Quick Start

```bash
cd backend
npm install
npm run dev
```

## Frontend Quick Start

```bash
cd frontend
npm install
npm run dev
```

## Run and Share with Docker (Windows)

Start Docker Desktop, then run this from the repository root in PowerShell:

```powershell
.\frontend\start-docker.ps1
```

The script creates `frontend/.env` with strong local secrets if it does not exist, then starts PostgreSQL, Redis, database migrations, the API, the Next.js app, Nginx, and a Cloudflare Quick Tunnel. The app is available locally at <http://localhost:8080>.

To get the public URL, run this from `frontend/`:

```powershell
docker compose logs -f cloudflared
```

Copy the `https://...trycloudflare.com` URL from the log. The tunnel URL is temporary and may change after a restart. Your computer, Docker Desktop, and internet connection must remain available while others use the link. All app routes, including Admin and Super Admin login pages, are reachable through the tunnel; protected pages and APIs still require valid application credentials.

The Docker setup uses a fresh, persistent database volume and does not import data or staff accounts from another database. New users can register; create or import staff accounts separately before using the Admin or Super Admin dashboards. Uploaded files and database contents persist across restarts. Stop the services with `docker compose down` from `frontend/`; do not add `-v` unless you intend to delete the persisted database and uploads. The generated `frontend/.env` is ignored by Git; do not share or commit it.

Google sign-in and password-reset email delivery require valid OAuth or SMTP settings in `frontend/.env`. If SMTP is configured, set `FRONTEND_URL` to the current tunnel URL and recreate the backend services so password-reset links use the public address.

## Production Notes

The API uses Express middleware for security, CORS, rate limiting, uploads, and error handling. The Prisma schema is the source of truth for the database model layer, and PostgreSQL is the intended production data store.

## Admin and Super-Admin Access

The existing `/admin` area remains the standard admin dashboard. The separate `/super-admin` control center is restricted by the backend to accounts with the `super_admin` role or the `admin` role plus `SUPER_ADMIN` scope. Super admins can create admins and super admins, assign and update module permissions, suspend or reactivate admin accounts, open platform-management tools, and inspect administrator API activity. Administrators without super-admin access are redirected away from this control center.

For local development, run the admin and super-admin frontends in separate terminals from `frontend/`:

```bash
npm run dev:admin       # http://localhost:3001/admin
npm run dev:super-admin # http://localhost:3002/super-admin
```

The alternate port scripts use separate Next.js build directories. Build each area with `npm run build:admin` or `npm run build:super-admin`, then start it with the matching `npm run start:*` command. The API CORS configuration must include both frontend origins when deploying these ports.

API activity records include the request method, path, status, duration, IP address, and authenticated actor when available. Request bodies are not recorded. Username-only accounts cannot use email-based password recovery, so issue and store their credentials securely.

Apply the Prisma migrations before starting the updated backend:

```bash
cd backend
npx prisma migrate deploy
npx prisma generate
```

Admins can sign in with either their email address or username.
