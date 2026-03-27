# PaaS Platform

A minimal workspace-based application platform prototype. Users sign up, create isolated workspaces, and deploy applications from a catalog with one click.

Currently supports deploying **Apache Superset** as a fully isolated instance (with its own PostgreSQL, Redis, and Celery worker) per workspace.

## Architecture

```
Browser ──> Next.js (port 3100) ──> PostgreSQL (port 5433)
                 │
                 │  deploy / stop / delete
                 ▼
           Docker Compose
                 │
       ┌─────────┼─────────┐
       ▼         ▼         ▼
   Workspace A  Workspace B  ...
   ┌──────────┐ ┌──────────┐
   │ Superset │ │ Superset │
   │ Postgres │ │ Postgres │
   │ Redis    │ │ Redis    │
   │ Celery   │ │ Celery   │
   └──────────┘ └──────────┘
   port 10000   port 10010
```

## Features

- User registration and login (JWT-based)
- Create and manage workspaces
- App catalog with one-click deploy
- Each deployed app runs in a fully isolated Docker Compose stack
- Automatic port allocation (10000-10999)
- App lifecycle management: deploy, stop, start, delete
- Live status polling and error reporting
- LAN-accessible (configurable via `HOST_IP`)

## Prerequisites

- **Node.js** >= 20
- **Docker** and **Docker Compose** v2+
- ~2GB free RAM per Superset instance

## Quick Start

```bash
# 1. Clone and install
git clone <repo-url> && cd paas
npm install

# 2. Configure environment
cp .env.example .env
# Edit .env: set HOST_IP to your machine's LAN IP

# 3. Start platform database
docker compose -f docker-compose.dev.yml up -d

# 4. Run database migrations
npx prisma generate
npx prisma migrate dev

# 5. Seed app catalog
npx tsx prisma/seed.ts

# 6. Start the platform
npm run dev
```

Open **http://\<HOST_IP\>:3100** in your browser.

## Usage

1. **Register** an account at `/register`
2. **Create a workspace** from the dashboard
3. **Deploy Superset** by clicking "Deploy" in the app catalog
4. Wait 1-2 minutes for initialization (status auto-polls)
5. Once RUNNING, click the URL to access Superset
6. **Superset login**: `admin` / `admin`

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 16 (App Router), Tailwind CSS v4 |
| Backend | Next.js API Routes (Server-side) |
| Database | PostgreSQL 15 (Docker) |
| ORM | Prisma 7 |
| Auth | Custom JWT (jose + bcryptjs) |
| App Runtime | Docker Compose |

## Data Model

- **User** - email/password authentication
- **Workspace** - isolated environment owned by a user
- **AppTemplate** - catalog of deployable applications
- **InstalledApp** - deployed instance with status, port, and URL

## Project Structure

```
src/
  lib/
    auth.ts              # JWT + password helpers
    prisma.ts            # Database client
    ports.ts             # Port allocation (10000-10999)
    docker.ts            # Docker Compose orchestration
    templates/
      superset.ts        # Superset stack generator
  middleware.ts           # Route protection
  app/
    api/                  # REST API endpoints
      auth/               #   register, login, logout, me
      workspaces/         #   CRUD + by-slug lookup
      templates/          #   list app catalog
      apps/               #   deploy, stop, restart, delete, status
    dashboard/            # Protected UI pages
      [workspaceSlug]/    #   workspace detail + app management
    login/                # Login page
    register/             # Registration page
prisma/
  schema.prisma           # Data model
  seed.ts                 # Seed Apache Superset template
runtime/                  # Generated deployment files (gitignored)
docker-compose.dev.yml    # Platform PostgreSQL
```

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `DATABASE_URL` | PostgreSQL connection string | (required) |
| `JWT_SECRET` | JWT signing secret | (required) |
| `HOST_IP` | LAN IP for deployed app URLs | `localhost` |

## License

MIT
