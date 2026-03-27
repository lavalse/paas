@AGENTS.md

# PaaS Platform

Workspace-based application platform prototype. Users sign up, create workspaces, and deploy isolated app instances (currently Apache Superset) via Docker Compose.

## Tech Stack

- **Next.js 16** (App Router) on port 3100, bound to 0.0.0.0
- **PostgreSQL 15** (Docker) on port 5433 — platform database
- **Prisma 7** with `@prisma/adapter-pg` driver adapter
- **Custom JWT auth** (jose + bcryptjs), HttpOnly cookie
- **Docker Compose** for app runtime isolation
- **Tailwind CSS v4** for UI

## Commands

```bash
# Start platform database
docker compose -f docker-compose.dev.yml up -d

# Start dev server (accessible on LAN)
npm run dev

# Prisma commands
npx prisma migrate dev --name <name>   # create migration
npx prisma generate                     # regenerate client
npx tsx prisma/seed.ts                  # seed app templates

# Build
npm run build
```

## Project Structure

- `src/lib/prisma.ts` — PrismaClient singleton (uses PrismaPg adapter, requires DATABASE_URL)
- `src/lib/auth.ts` — JWT sign/verify, password hash, getUser/requireUser helpers
- `src/lib/ports.ts` — port block allocator (10000-10999, blocks of 10)
- `src/lib/docker.ts` — Docker Compose orchestration (pull/deploy/stop/delete/status)
- `src/lib/templates/superset.ts` — generates docker-compose.yml + superset_config.py + init.sh
- `src/middleware.ts` — protects /dashboard/* routes (redirects to /login)
- `src/app/api/` — REST API routes for auth, workspaces, templates, apps
- `src/app/dashboard/` — workspace list, workspace detail with app catalog
- `runtime/` — generated per-deployment folders (gitignored)
- `docker-compose.dev.yml` — platform PostgreSQL
- `prisma.config.ts` — Prisma 7 config (datasource URL from env)

## Data Model

- **User** — email/password auth
- **Workspace** — owned by user, has unique slug
- **AppTemplate** — deployable app definition (seeded: Apache Superset)
- **InstalledApp** — deployed instance, tracks status/port/runtimePath, unique per (workspace, template)

## Key Patterns

- Prisma 7 does NOT support `url = env("DATABASE_URL")` in schema — URL is in `prisma.config.ts` for migrations and passed via PrismaPg adapter at runtime
- App deployment is async: API returns immediately with DEPLOYING status, background process pulls images and starts containers, updates DB on completion
- Each Superset deployment generates 3 files in `runtime/<slug>-<appId>/`: docker-compose.yml, superset_config.py, init.sh — config is volume-mounted, not embedded in YAML
- Superset default credentials: admin / admin
- `HOST_IP` env var controls the URL shown to users for deployed apps

## Environment Variables (.env)

- `DATABASE_URL` — platform PostgreSQL connection string
- `JWT_SECRET` — signing key for auth tokens
- `HOST_IP` — LAN IP for deployed app URLs (default: localhost)
