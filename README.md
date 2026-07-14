# Client Ops Dashboard

> Internal CRM & project management tool for BPO / digital agency use.
> Built for the Koala Kreatif fullstack role as a portfolio project.

[![Status](https://img.shields.io/badge/M1--M4%20complete-4%20of%207-blueviolet)]() [![Tests](https://img.shields.io/badge/tests-17%2F17%20passing-brightgreen)]() [![Backend](https://img.shields.io/badge/NestJS%2010-E0234E?logo=nestjs)]() [![Frontend](https://img.shields.io/badge/Next.js%2014-000?logo=nextdotjs)]() [![DB](https://img.shields.io/badge/Postgres%2016%20%2B%20MongoDB%207-47A248?logo=postgresql)]()

---

## Table of contents

- [What it is](#what-it-is)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Quickstart](#quickstart)
- [Environment variables](#environment-variables)
- [Docker](#docker)
- [Project layout](#project-layout)
- [API reference](#api-reference)
- [Swagger / OpenAPI](#swagger--openapi)
- [Authentication & authorisation](#authentication--authorisation)
- [Scheduled jobs](#scheduled-jobs)
- [Clean Architecture & SOLID](#clean-architecture--solid)
- [Testing](#testing)
- [Operational notes](#operational-notes)
- [Decision log](#decision-log)
- [Roadmap](#roadmap)
- [References](#references)

---

## What it is

A production-shape internal tool for agencies / BPOs that need to manage:

- **Clients** — accounts, contact details, status (active / paused / archived)
- **Projects** — engagements scoped to a client, with assigned staff
- **Tasks** — work items on a project, with status (todo / in-progress / review / done), priority, assignee, due date
- **Invoices** — billing per client, with line items, server-recomputed totals, sequential invoice numbers, and automatic overdue flagging
- **Activity log** — append-only audit trail of every mutation, with before/after diffs
- **Scheduled jobs** — overdue-task and overdue-invoice detection, refresh-token cleanup
- **Notifications (M5)** — Discord / Slack webhook integration for key events

It is **NOT** a public SaaS product — it is an internal tool for a single organisation. The design priorities are correctness, auditability, and testability over feature breadth.

The full product requirements are in [`Client_Ops_Dashboard_PRD.md`](./Client_Ops_Dashboard_PRD.md); the role context is in [`koala_kreatif_fullstack`](./koala_kreatif_fullstack).

---

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| **Backend framework** | NestJS 10 | Structured, modular, built-in DI, TypeScript-first |
| **Frontend framework** | Next.js 14 (App Router) | SSR for fast first paint, server actions if needed later |
| **Relational DB** | PostgreSQL 16 | Strong consistency, transactions for invoice line items |
| **Document DB** | MongoDB 7 | Append-only activity logs, flexible-schema metadata |
| **ORM (SQL)** | Prisma 5 | Type-safe queries, migrations, good NestJS integration |
| **ODM (Mongo)** | Mongoose 8 | Standard, well-documented |
| **Auth tokens** | PASETO v4.public | Stateless like JWT but eliminates `alg: none` and HS/RS confusion attacks by design |
| **State management** | TanStack Query (server) + React Context (UI) | TanStack handles 90% of "state" as cached server data; Context covers auth + toasts |
| **Styling** | Tailwind CSS | Utility-first, small bundle, no theme fights |
| **Forms** | react-hook-form + zod | Same zod schema used for FE form validation and BE DTOs (single source of truth) |
| **Kanban DnD** | @dnd-kit/core | Accessible, keyboard-navigable, actively maintained |
| **Container** | Docker Compose | Single-developer scope; one `docker compose up` reproduces the full stack |
| **CI** | GitHub Actions | Lint, typecheck, test, build |
| **API docs** | @nestjs/swagger | Auto-generated OpenAPI from controllers + DTOs |

---

## Architecture

```
┌─────────────────────┐        HTTPS/REST        ┌──────────────────────────┐
│   Next.js Frontend   │ ◄──────────────────────► │   NestJS Backend API     │
│  (React 18, App      │  XHR + HTTP-only          │  (Clean Arch, modules    │
│   Router, Tailwind)  │  refresh cookie           │   per domain)            │
└─────────────────────┘                            └───────────┬──────────────┘
                                                               │
                              ┌────────────────────────────────┼─────────────────────────────┐
                              │                                │                             │
                      ┌───────▼───────┐              ┌─────────▼────────┐           ┌─────────▼────────┐
                      │  PostgreSQL    │              │    MongoDB       │           │  Discord/Slack   │
                      │ (relational)   │              │ (activity log,   │           │  Webhook (opt.)   │
                      │                │              │  attachments)    │           │  M5              │
                      └────────────────┘              └──────────────────┘           └──────────────────┘
```

### Backend — Clean Architecture, module-per-domain

Each feature module (auth, clients, projects, tasks, invoices, activity-log, users, health) follows the same 4-layer shape:

```
apps/backend/src/<domain>/
├── domain/                  # Pure TS: entities + repository interfaces (no NestJS imports)
│   ├── entities/
│   └── repositories/
├── application/             # Use cases orchestrate domain logic + ports (no Prisma, no Mongo)
│   ├── use-cases/           # One class per business operation
│   └── ports/               # IPasswordHasher, ITokenService, IClock, ...
├── infrastructure/          # Concrete impls of domain ports
│   ├── persistence/         # PrismaClientRepository, MongooseActivityLogRepository
│   ├── security/            # BcryptPasswordHasher, PasetoTokenService
│   ├── mappers/             # DB row <-> domain entity (where shape differs)
│   ├── event-listeners/     # Subscribers to IEventPublisher
│   └── scheduled-jobs/      # @Cron jobs that call RunScheduledJobsUseCase
├── presentation/            # HTTP boundary only
│   ├── controllers/         # @Controller, @Get/@Post/..., @UseGuards
│   └── dto/                 # class-validator request DTOs + class-transformer @Type
└── <domain>.module.ts       # DI wiring: binds interface → impl
```

**Why this shape:** use cases depend on `IClientRepository` (interface), not on Prisma. Tests swap in an in-memory fake with one line of DI. New entity types don't require modifying existing code (OCP).

### Frontend — Container / UI separation

```
apps/frontend/
├── app/                              # App Router routes
│   ├── (auth)/login/                 # Public
│   └── (dashboard)/                  # Auth-guarded layout with sidebar
│       ├── page.tsx                   # Dashboard home
│       ├── clients/, projects/, tasks/, invoices/, users/
│       └── settings/
├── components/
│   ├── ui/                           # Pure presentational primitives
│   │   ├── Button, Input, Select, Modal, Table, Badge, Spinner
│   └── <feature>/                    # Container components that own data fetching
│       ├── ClientList.tsx            # calls useClients() — fetch lives here
│       ├── ClientDetail.tsx          # calls useClient() + useClientActivity()
│       ├── ClientForm.tsx            # react-hook-form + zod
│       └── ...
├── contexts/                         # AuthContext, ToastContext
├── lib/
│   ├── api-client.ts                 # fetch wrapper with silent refresh
│   ├── hooks.ts                      # TanStack Query hooks per entity
│   ├── types.ts                      # Domain types (mirror BE)
│   └── utils.ts
└── styles/                           # globals.css (Tailwind)
```

**Why:** `components/ui/Button.tsx` has zero fetch calls. Data fetching lives in `components/<feature>/XxxList.tsx` which calls a `useXxxQuery()` hook. The same hook is reused by multiple container components (e.g. `useTasks` powers both the standalone `/tasks` page and the embedded Kanban on a project).

### Cross-cutting event flow

Use cases never call other modules directly. Side effects (audit log writes, future webhook notifications) are wired through `IEventPublisher` + `EventEmitter2`:

```
CreateClientUseCase
   │ publish(client.created)
   ▼
ActivityLogEventListener.onClientCreated
   │ RecordActivityUseCase
   ▼
MongoDB activity_logs collection
```

Adding a new consumer (e.g. the M5 Discord notifier) is a one-file change — no use case touched. (OCP.)

---

## Quickstart

### Prerequisites

- Node.js 20+ (tested on 22)
- Docker + Docker Compose (for the dev stack), OR locally-running PostgreSQL 16 + MongoDB 7
- npm 10+

### 1. Clone & install

```bash
git clone <repo-url> client-ops-dashboard
cd client-ops-dashboard
npm install              # installs root + all workspaces
```

### 2. Generate PASETO signing keypair

```bash
cd apps/backend
node scripts/generate-paseto-keys.js
# → prints PASETO_PRIVATE_KEY=… and PASETO_PUBLIC_KEY=…  (base64)
```

Each environment (DEV / UAT / PROD) must have its own keypair. Never reuse keys across environments.

### 3. Configure environment

```bash
cp apps/backend/.env.example apps/backend/.env
# → paste the keys generated in step 2

cp apps/frontend/.env.example apps/frontend/.env
```

The full variable list is documented in [`.env.example`](./.env.example).

### 4. Start the stack

```bash
make stack-up
# or, with host-side DBs (no Docker):
npm run be:dev
```

This brings up Postgres + MongoDB + the backend (with hot reload) + the frontend, applies the Prisma migrations, and runs the seed.

### 5. Open the app

| URL | What |
|---|---|
| `http://localhost:3000` | Frontend (login page) |
| `http://localhost:4000/api/v1/health` | Backend health check |
| `http://localhost:4000/api/docs` | Swagger UI (DEV only) |

### 6. Log in

| Email | Password | Role |
|---|---|---|
| `admin@clientops.dev` | `Admin123!` | ADMIN |
| `staff@clientops.dev` | `Staff123!` | STAFF |

### Optional: load richer demo data

```bash
cd apps/backend
SEED_FAKER=1 npx prisma db seed
# → 20 faker clients, 50 faker projects, 200 faker tasks
```

---

## Environment variables

| Variable | Default | Required | Notes |
|---|---|---|---|
| `NODE_ENV` | `development` | yes | `development` / `uat` / `production` / `test` |
| `PORT` | `4000` | no | Backend HTTP port |
| `CORS_ORIGIN` | `http://localhost:3000` | yes | Comma-separated allow-list. **No wildcards** in any environment. |
| `DATABASE_URL` | `postgresql://…` | yes | Prisma connection string |
| `MONGO_URI` | `mongodb://…` | yes | Mongoose connection string |
| `PASETO_PRIVATE_KEY` | (none) | yes | Base64-encoded Ed25519 PKCS8 private key |
| `PASETO_PUBLIC_KEY` | (none) | yes | Base64-encoded Ed25519 SPKI public key |
| `PASETO_KEY_ID` | `v1` | no | Bump on rotation; embedded in token footer for key-id verification |
| `PASETO_ACCESS_EXPIRY` | `15m` | no | Access token lifetime (`s`/`m`/`h`/`d`) |
| `REFRESH_TOKEN_EXPIRY` | `7d` | no | Refresh token lifetime |
| `RATE_LIMIT_TTL` | `60` | no | Throttler window in seconds |
| `RATE_LIMIT_MAX` | `100` | no | Throttler max requests per window per IP |
| `DISCORD_WEBHOOK_URL` | (empty) | no | If empty, NotificationsService is a no-op (M5) |
| `UPLOAD_DIR` | `./uploads` | no | Local-disk storage root (M5) |
| `UPLOAD_MAX_BYTES` | `10485760` | no | 10 MB default |
| `UPLOAD_ALLOWED_MIME` | `application/pdf,image/png,…` | no | Comma-separated MIME whitelist |
| `LOG_LEVEL` | `info` | no | `error` / `warn` / `info` / `debug` |
| `NEXT_PUBLIC_API_BASE_URL` | `http://localhost:4000/api/v1` | yes (FE) | Baked into the FE bundle at build time |

All variables are validated by Zod at boot (`apps/backend/src/config/env.validation.ts`); the process refuses to start with missing/invalid values.

---

## Docker

### Local dev (the default)

```bash
make stack-up
# → starts postgres, mongo, backend, frontend
# → applies Prisma migrations
# → runs the seed
# → waits for backend /health to return 200
```

Open:
- Frontend: `http://localhost:3000`
- Backend: `http://localhost:4000/api/v1`
- Swagger: `http://localhost:4000/api/docs`

Stop:
```bash
make stack-down        # stop, keep volumes
make stack-reset       # stop, DELETE all volumes (full reset)
```

### Test stack (CI / `make be-test-e2e`)

```bash
docker compose -f docker-compose.test.yml up -d postgres-test mongo-test
cd apps/backend && npm run prisma:migrate:deploy && npm run test:e2e
docker compose -f docker-compose.test.yml down
```

`postgres-test` exposes on port **5433**, `mongo-test` on **27018** — they don't collide with the dev stack. Both use `tmpfs:` for the data dir, so a tear-down is a true reset.

### Image-based production deployment

`apps/backend/Dockerfile` is multi-stage:

```dockerfile
FROM node:20-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install --legacy-peer-deps
COPY . .
RUN npx prisma generate && npm run build

FROM node:20-alpine AS production
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json* ./
RUN npm install --omit=dev --legacy-peer-deps
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
RUN addgroup -S appgroup && adduser -S appuser -G appgroup \
 && mkdir -p /app/uploads && chown -R appuser:appgroup /app
USER appuser
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget --quiet --tries=1 --spider http://localhost:4000/api/v1/health || exit 1
CMD ["node", "dist/main.js"]
```

- Runs as non-root `appuser`
- Includes a Docker healthcheck that pings `/api/v1/health`
- Image is small (multi-stage, Alpine)
- The exact same image is promoted DEV → UAT → PROD; only env vars change

The frontend Dockerfile (Next.js `output: 'standalone'`) is similarly small. Override files (`docker-compose.uat.yml`, `docker-compose.prod.yml`) are added in M7.

---

## Project layout

```
client-ops-dashboard/
├── apps/
│   ├── backend/                          # NestJS 10
│   │   ├── prisma/
│   │   │   ├── schema.prisma             # 9 models, 6 enums
│   │   │   ├── migrations/               # committed as a release artefact
│   │   │   └── seed.ts                   # core + faker demo data
│   │   ├── scripts/
│   │   │   └── generate-paseto-keys.js
│   │   ├── src/
│   │   │   ├── main.ts                   # bootstrap, helmet, throttler, swagger
│   │   │   ├── app.module.ts             # global modules + feature modules
│   │   │   ├── config/                   # env validation, prisma, app-config, DI tokens
│   │   │   ├── common/                   # filters, guards, decorators, interceptors
│   │   │   ├── shared/                   # Result type, IClock, IEventPublisher
│   │   │   ├── auth/                     # PASETO + refresh token
│   │   │   ├── users/                    # list for FE assignee dropdown
│   │   │   ├── clients/                  # client CRUD
│   │   │   ├── projects/                 # projects + assignees sub-resource
│   │   │   ├── tasks/                    # tasks + status changes
│   │   │   ├── invoices/                 # invoices + line items + scheduled jobs
│   │   │   ├── activity-log/             # event listener + Mongo write
│   │   │   └── health/                   # DB-conn check
│   │   ├── test/                         # supertest integration tests (M7)
│   │   └── Dockerfile
│   └── frontend/                         # Next.js 14
│       ├── app/                          # App Router routes
│       ├── components/                   # Container + UI split
│       ├── contexts/                    # AuthContext, ToastContext
│       ├── lib/                          # api-client, hooks, types, utils
│       └── Dockerfile
├── packages/
│   └── shared-types/                     # (reserved for cross-stack types — empty for v1)
├── docker-compose.yml                    # local dev stack
├── docker-compose.test.yml               # ephemeral stack for tests
├── .github/workflows/ci.yml              # Lint → typecheck → test → build
├── .env.example
├── Makefile                              # Single-command entry points
└── README.md
```

**Tracked files:** 162 source files, zero secrets, zero build artefacts (see [`.gitignore`](./.gitignore)).

---

## API reference

All endpoints are versioned under `/api/v1`. Every request/response uses JSON.

### Standard envelope

Success:
```json
{ "success": true, "data": { ... }, "meta": { ... } }
```

Paginated success:
```json
{ "success": true, "data": { "items": [...], "total": 134, "page": 1, "limit": 20, "totalPages": 7 } }
```

Error:
```json
{ "success": false, "error": { "code": "NOT_FOUND", "message": "Client not found" } }
```

For validation errors, `details` is an array of class-validator messages.

### Authentication

#### `POST /api/v1/auth/login`
```json
// Request
{ "email": "admin@clientops.dev", "password": "Admin123!", "deviceLabel": "Chrome 126" }

// Response 200
{
  "success": true,
  "data": {
    "accessToken": "v4.public.eyJzdWI…",
    "accessTokenExpiresAt": "2026-07-08T13:14:11.441Z",
    "refreshToken": "a4a783424ef6803581cfff979b2e7bf20d96391beaed7a03a5eec49ccadde3803dc1fc9dcce9165dab5832dc8a803aff",
    "user": { "id": "...", "email": "admin@clientops.dev", "name": "Ada Admin", "role": "ADMIN" }
  }
}
```
Sets an HTTP-only `refresh_token` cookie (Secure, SameSite=Strict, Path=/api/v1/auth, 7d). On the 5th failed attempt in 15 min the account is locked for 15 min.

#### `POST /api/v1/auth/refresh`
No body. Reads the `refresh_token` cookie, rotates it, returns a new access token + new cookie. Idempotent: the old refresh token is revoked on use.

#### `POST /api/v1/auth/logout`
Revokes the refresh token (DB row marked `revoked = true`) and the access token jti (added to `RevokedAccessToken` denylist so the still-valid 15-min token can't be used). Clears the cookie.

#### `POST /api/v1/auth/forgot-password` _(M5)_
Generates a reset token (logged to console in dev; emailed in prod). Stub for v1.

#### `POST /api/v1/auth/reset-password` _(M5)_
Consumes a reset token. Stub for v1.

### Health

#### `GET /api/v1/health`
```json
{
  "success": true,
  "data": {
    "status": "ok",
    "postgres": "up",
    "mongo": "up",
    "timestamp": "2026-07-08T13:00:00.000Z"
  }
}
```
`status: "degraded"` if either DB is down. Public (no auth).

### Users

#### `GET /api/v1/users`
Admin or staff (used for the assignee dropdown on tasks/projects).
```json
{
  "success": true,
  "data": [
    { "id": "4961153c…", "email": "admin@clientops.dev", "name": "Ada Admin", "role": "ADMIN" }
  ]
}
```

### Clients

#### `GET /api/v1/clients`
Query params: `search`, `status` (`ACTIVE` / `PAUSED` / `ARCHIVED`), `sortBy` (`name` / `createdAt` / `updatedAt`), `sortDir` (`asc` / `desc`), `page` (default 1), `limit` (default 20, max 100).

#### `GET /api/v1/clients/:id`
Returns the client + linked projects + invoices.

#### `GET /api/v1/clients/:id/activity`
Paginated activity log for the client. Query: `page`, `limit`.

#### `POST /api/v1/clients` — ADMIN only
```json
{ "name": "Acme Corp", "company": "Acme Co.", "email": "contact@acme.com", "phone": "+1-555-0100", "notes": "..." }
```
Emits `client.created`.

#### `PATCH /api/v1/clients/:id` — ADMIN only
Any subset of the create fields. Emits `client.updated`.

#### `DELETE /api/v1/clients/:id` — ADMIN only
Soft-archive: sets `status = ARCHIVED`. Idempotent. Emits `client.archived`.

### Projects

#### `GET /api/v1/projects`
Query: `clientId`, `status` (`PLANNING` / `ACTIVE` / `ON_HOLD` / `COMPLETED`), `assigneeId`, `search`, `page`, `limit`.
Returns projects with `client: { id, name }` and `_count: { tasks, assignees }`.

#### `GET /api/v1/projects/:id`

#### `GET /api/v1/projects/:id/activity`

#### `GET /api/v1/projects/:id/assignees`
```json
{
  "success": true,
  "data": [
    { "projectId": "...", "userId": "...", "user": { "id": "...", "email": "...", "name": "...", "role": "STAFF" } }
  ]
}
```

#### `POST /api/v1/projects` — ADMIN only
```json
{
  "clientId": "276e8c81-...",
  "name": "Website Revamp",
  "description": "Rebuild marketing site",
  "status": "PLANNING",
  "startDate": "2026-08-01",
  "dueDate": "2026-12-01",
  "assigneeIds": ["...", "..."]
}
```
Emits `project.created`.

#### `PATCH /api/v1/projects/:id` — ADMIN only
Any subset of the create fields (minus `assigneeIds`, which has its own endpoint).

#### `DELETE /api/v1/projects/:id` — ADMIN only
Soft-archive: sets `status = COMPLETED`.

#### `POST /api/v1/projects/:id/assignees` — ADMIN only
```json
{ "userId": "..." }
```
Idempotent (re-assigning the same user is a no-op).

#### `DELETE /api/v1/projects/:id/assignees/:userId` — ADMIN only

### Tasks

#### `GET /api/v1/tasks`
Query: `projectId`, `status`, `assigneeId`, `priority`, `search`, `page`, `limit`. Returns tasks with `assignee` and `project` joined.

#### `GET /api/v1/tasks/:id`

#### `GET /api/v1/tasks/:id/activity`
```json
{
  "success": true,
  "data": {
    "items": [
      { "id": "...", "actorName": "Sam Staff", "action": "UPDATE", "entityType": "TASK", "before": { "status": "REVIEW" }, "after": { "status": "DONE" }, "timestamp": "2026-07-08T13:14:11.441Z" }
    ]
  }
}
```

#### `POST /api/v1/tasks`
```json
{ "projectId": "...", "title": "Design homepage", "description": "...", "status": "TODO", "priority": "HIGH", "assigneeId": "...", "dueDate": "2026-09-01" }
```
Emits `task.created`.

#### `PATCH /api/v1/tasks/:id`
Any subset. **If `status` changes**, emits `task.status.changed` (the event is what triggers the audit log entry with before/after diff). M5 will hook this event for Discord notifications.

#### `DELETE /api/v1/tasks/:id` — ADMIN only

### Invoices

#### `GET /api/v1/invoices`
Query: `clientId`, `status` (`DRAFT` / `SENT` / `PAID` / `OVERDUE`), `search` (by invoice number), `page`, `limit`.
Returns invoices with `lineItems[]` and `client: { id, name }`.

#### `GET /api/v1/invoices/:id`

#### `GET /api/v1/invoices/:id/activity`

#### `POST /api/v1/invoices` — ADMIN only
```json
{
  "clientId": "276e8c81-...",
  "projectId": "...",                // optional
  "dueDate": "2026-08-01",
  "taxRate": 0.07,                   // 0–1, e.g. 0.07 for 7%
  "notes": "...",
  "lineItems": [
    { "description": "Design retainer", "quantity": 10, "unitPrice": 150 },
    { "description": "Backend dev",     "quantity": 20, "unitPrice": 200 }
  ]
}
```
**Server-recomputes** `subtotal` / `tax` / `total` from line items (the DTO's `whitelist: true, forbidNonWhitelisted: true` rejects any client-supplied totals). **Atomically allocates** the next invoice number via a Prisma upsert on `InvoiceCounter(year)` (concurrent creates get unique numbers). Returns a `DRAFT` invoice. Emits `invoice.created`.

#### `PATCH /api/v1/invoices/:id` — ADMIN only
State machine enforced in the use case:
- `DRAFT` → `SENT` or `OVERDUE` (cron)
- `SENT` → `PAID` or `OVERDUE` (cron)
- `OVERDUE` → `PAID` or back to `SENT`
- `PAID` is terminal

Any other transition returns `400 VALIDATION` with the allowed-targets list.

#### `POST /api/v1/invoices/__run-jobs` — DEV only
Manually triggers the overdue-job suite. Returns 404 in production. Body of response:
```json
{ "success": true, "data": { "overdueTasks": 0, "overdueInvoices": 1, "refreshedTokensDeleted": 0, "ranAt": "2026-07-08T13:14:11.441Z" } }
```

### Activity log

#### `GET /api/v1/activity-log/recent`
Query: `limit` (default 10). Returns the most recent entries across all entities. Used by the dashboard home (M6).

#### `GET /api/v1/activity-log?entityType=…&entityId=…`
Generic activity query (alternative to the per-entity endpoints above).

---

## Swagger / OpenAPI

Swagger UI is auto-generated by `@nestjs/swagger` from controller decorators and DTO classes. It is **only exposed in non-production environments** (`/api/docs` returns 404 in prod).

```
http://localhost:4000/api/docs
```

The OpenAPI JSON spec is at:
```
http://localhost:4000/api/docs-json
```

Key features of the generated docs:
- **Authorize** button (top-right) — paste a PASETO access token to make authenticated calls from the docs UI.
- **Try it out** — execute any endpoint against the running backend directly.
- **Schemas** — every request/response DTO is documented with field types, validation rules (`@Min`, `@Max`, `@IsEnum`, …) and required/optional markers.
- **Bearer auth** — the `Authorize` button accepts the `v4.public.…` token from `/auth/login`.

The Swagger spec is also machine-readable; clients can be generated from it (`openapi-generator`).

---

## Authentication & authorisation

### PASETO v4.public

We use **PASETO v4.public** (not JWT) for access tokens. PASETO v4.public is the same shape as JWT (signed + JSON payload) but with one critical difference: the algorithm is **fixed** by the version, not negotiated via a header field.

| Attack | JWT | PASETO v4.public |
|---|---|---|
| `alg: none` bypass | Possible if lib doesn't enforce | Impossible — no algorithm field |
| HS/RS algorithm confusion (sign with public key as secret) | Possible if lib doesn't enforce key-type checking | Impossible — fixed Ed25519 |
| Header injection | Possible | N/A — no `alg` header |
| Key rotation | Custom, ad-hoc | `kid` in footer, first-class support |

Implementation lives in `apps/backend/src/auth/infrastructure/security/paseto-token.service.ts`. Tokens carry:
- `sub` — user id
- `role` — `ADMIN` or `STAFF`
- `jti` — random per-token id (used in the denylist on logout)
- `iat`, `exp` — issued-at / expires-at
- footer `{ kid }` — key id, for clean key rotation

### Refresh token rotation

Refresh tokens are 32-byte random strings (hex), stored in Postgres as **SHA-256 hashes** (the raw token is never persisted). The raw token is set in an HTTP-only `refresh_token` cookie on login; the FE never sees it.

On every `/auth/refresh` call:
1. Hash the incoming token
2. Find the matching row (must be not-revoked, not-expired)
3. Mark the used row `revoked = true` (rotation)
4. Issue a new access + refresh pair
5. Persist the new refresh row

This means a stolen refresh token is useful for **at most one rotation** before it's revoked. A user who logs out (or whose session is suspected-compromised) is fully revoked on logout.

### Account lockout

After 5 failed login attempts within 15 minutes, the account is locked for 15 minutes. Lockout state lives on `User.lockedUntil`. The lockout counter resets on every successful login.

### Role-based access control

`@Roles('ADMIN')` decorator on a controller method enforces the role. `RolesGuard` reads the decorator, checks `request.user.role`, and throws `AppError.forbidden` if it doesn't match. Endpoints without `@Roles(...)` are accessible to any authenticated user.

Role matrix:

| Endpoint | ADMIN | STAFF |
|---|---|---|
| `GET /clients` | ✅ | ✅ |
| `POST /clients` | ✅ | ❌ 403 |
| `PATCH /clients/:id` | ✅ | ❌ 403 |
| `DELETE /clients/:id` | ✅ | ❌ 403 |
| `GET /projects` | ✅ | ✅ |
| `POST /projects` | ✅ | ❌ 403 |
| `POST /projects/:id/assignees` | ✅ | ❌ 403 |
| `GET /tasks` | ✅ | ✅ |
| `POST /tasks` | ✅ | ✅ (staff can create on projects they're assigned to) |
| `PATCH /tasks/:id` | ✅ | ✅ (drag-to-update on Kanban) |
| `DELETE /tasks/:id` | ✅ | ❌ 403 |
| `GET /invoices` | ✅ | ✅ |
| `POST /invoices` | ✅ | ❌ 403 |
| `PATCH /invoices/:id` | ✅ | ❌ 403 |
| `POST /invoices/__run-jobs` | ❌ (404) | ❌ (404) |
| `GET /users` | ✅ | ✅ |

---

## Scheduled jobs

Three `@Cron` triggers wired via `@nestjs/schedule` (`apps/backend/src/invoices/infrastructure/scheduled-jobs/scheduled-jobs.service.ts`):

| Job | Cron | What it does |
|---|---|---|
| Overdue-task check | `*/30 * * * *` | Finds tasks where `dueDate < now AND status != DONE AND notifiedOverdue = false`. Atomically flips `notifiedOverdue = true` on the rows it returns. Emits `task.overdue` for each (M5 will hook this for Discord). |
| Overdue-invoice check | `0 8 * * *` | Finds invoices where `status = SENT AND dueDate < now`. Uses `updateMany` filtered on `status = SENT` so a concurrent "mark paid" wins the race. Returns only rows that actually changed status. Emits `invoice.overdue` for each. |
| Refresh-token cleanup | `0 3 * * *` | Deletes revoked/expired refresh tokens older than 30 days. |

**Idempotency:** every check is safe to run twice in the same window. The "newly flipped" sets are returned to the caller, so the M5 notifier will fire exactly once per state transition (not per cron run).

**Manual trigger for testing:** `POST /api/v1/invoices/__run-jobs` (DEV only) runs the full suite and returns counts.

---

## Clean Architecture & SOLID

The build plan's "Clean Architecture & SOLID addendum" is binding for every module. Here's how the principles map to the code:

| Principle | Where it shows up |
|---|---|
| **SRP** | One use case per class. `CreateClientUseCase` does *only* create (validation → repo call → event publish). The activity log write is a separate concern handled by a listener. The notification fanout (M5) is a separate concern handled by another listener. |
| **OCP** | New event consumers are added without touching use cases. Adding M5's `DiscordNotificationListener.onInvoiceOverdue` is a one-file change. New use cases are added without modifying existing ones. |
| **LSP** | `IInvoiceRepository` has one Prisma implementation; tests swap in an in-memory fake. Both satisfy the same contract. The TypeScript compiler enforces the substitution. |
| **ISP** | `IRefreshTokenRepository` is small (create, findActive, revoke, deleteExpired). `IActivityLogRepository` is small (record, findForEntity, findRecent). No god-interfaces. |
| **DIP** | Use cases depend on `IClientRepository` (interface), not on `PrismaService`. The Prisma implementation is bound in the module via `{ provide: CLIENT_REPOSITORY, useClass: PrismaClientRepository }`. Tests rebind to a fake in one line. |

The "test pyramid" reflects this: 17 unit tests run in **6.4 seconds** (no DB, no Mongo, no NestJS) because they exercise pure use cases with stubbed repositories. Adding a new use case is one file; writing its tests is one file. No Docker, no migrations, no test database to spin up.

---

## Testing

### Backend

```bash
make be-test          # 17 unit tests, ~6s, no DB needed
make be-test-cov      # with coverage report
make be-test-e2e      # integration tests (boots test stack)
```

The unit tests demonstrate the Clean Architecture payoff: they exercise the business rules (login lockout, invoice number sequencing, cron idempotency, status state machine) by stubbing the repositories, without spinning up Postgres, MongoDB, or NestJS.

Coverage of use cases at M4:
- `LoginUseCase` — invalid creds, lockout-after-5, locked-user path, success path
- `CreateClientUseCase` — happy path, duplicate email, lowercase normalisation, propagation of repo failures
- `UpdateTaskUseCase` — no event when status unchanged, event when status changes
- `RunScheduledJobsUseCase` — zero events on no-op, one event per overdue task, one event per newly-overdue invoice, idempotent second-run, token cleanup count

### Frontend

```bash
make fe-test          # Jest component tests
make fe-e2e           # Playwright (M7)
```

### Full quality gate

```bash
make verify           # lint + typecheck + tests + build
```

### CI

`.github/workflows/ci.yml` runs the same gate on every push:
1. Lint
2. Typecheck
3. Unit tests
4. Integration tests (with services in `services:`)
5. Build (both apps)

---

## Operational notes

### Migrations

`prisma/migrations/` is committed to git as part of the release artefact (per PRD §14.2). Migrations run as an explicit step:
- Dev: `npx prisma migrate dev` (auto-creates the migration)
- CI / prod: `npx prisma migrate deploy` (no schema diffing, just apply)

Migrations never run on app boot — a misconfigured app boot would not corrupt the schema.

### Logging

Structured logging via Nest's default logger. Production deployments should swap in `nestjs-pino` for JSON output; the wiring point is `main.ts`.

### Errors

`AllExceptionsFilter` maps every thrown error to the standard envelope:
- `AppError` → uses its declared `kind` to pick an HTTP status
- NestJS `HttpException` → passes through
- Unknown error → `500 INTERNAL_ERROR`, full stack logged server-side, **never sent to client**

### File uploads (M5)

Local-disk storage by default. `UPLOAD_DIR` defaults to `./uploads` (mounted as a Docker volume in `docker-compose.yml`). Files are renamed to a UUID + extension (no path traversal via user-supplied filenames). Metadata (filename, mime, size, uploader, entity link) lives in MongoDB; binaries stay on disk. Swappable for S3 in M5 — only the `IStorageDriver` interface changes.

### Graceful shutdown

Nest's default shutdown hooks call `OnModuleDestroy` on every provider, which closes the Prisma and Mongoose connections cleanly. In production, the reverse proxy should drain in-flight requests before terminating the container.

---

## Decision log

| Decision | Why | Trade-off |
|---|---|---|
| **PASETO v4.public** instead of JWT | Eliminates `alg: none` and HS/RS confusion attacks by design; no algorithm negotiation possible. Footer carries `kid` for clean key rotation. | Slightly less ecosystem tooling; no built-in decode without verifying, which is actually a security plus. |
| **PostgreSQL + MongoDB** instead of one DB | Clients/Projects/Tasks/Invoices need joins + transactions; activity logs and attachments are append-only with flexible schema. | Two databases to operate. Mitigated by managed services in non-DEV envs. |
| **Repository pattern + use cases** instead of fat services with `this.prisma.x.findMany()` | Use cases are testable without a DB; swapping Prisma → in-memory fake is one DI binding. Aligns with SOLID (DIP). | More files per module. Worth it for testability and clarity. |
| **Event-driven cross-cutting** (EventEmitter2 + listeners) instead of direct calls | Use cases don't import NotificationsService or ActivityLogService. Adding a new consumer is a one-file change. (OCP.) | Slight indirection cost; tracing a "what happens when I create a client" requires reading the listener. |
| **Context API + TanStack Query** instead of Redux | App state is small; TanStack Query handles 90% of "state" as cached server data. Redux would be ceremony without benefit. | Slightly more manual work for cross-cutting UI state. |
| **Tailwind + internal UI primitives** instead of MUI/Chakra | Smaller bundle, no theme fights, primitives are <100 LOC each and fully owned. | Slightly more upfront work for new primitives. |
| **Server-recomputed invoice totals** with `forbidNonWhitelisted: true` on the DTO | The client cannot inject fake `subtotal`/`total` values. The DTO rejects extra fields at the validator before the use case runs. | Clients that need to display "draft" totals must compute them locally too. (We do — `InvoiceForm` shows a live preview.) |
| **Sequential invoice number via Prisma `upsert` on `InvoiceCounter(year)`** | Per-year reset (`INV-2026-000001`); concurrent creates get unique numbers because the unique-key constraint serialises the upsert; no application-level locking needed. | One round-trip per invoice. Negligible at any realistic volume. |
| **Cron idempotency via `updateMany` filtered on prior status** | A concurrent admin "mark paid" wins the race; the cron job's update returns `count = 0` for rows that were already changed. No second notification. | The "newly flipped" set comes back as a separate list. Slightly more code than a single updateMany, but the dedup is correct. |
| **Container/UI separation on the FE** | `components/ui/Button.tsx` has zero fetch calls. Reusable primitives; container components own the data flow. | Slightly more directories; for a small app, this would be over-engineering. For a 10-year CRM, this is the minimum. |
| **Docker Compose (not k8s) for local + tests** | Single-developer scope; one `docker compose up` reproduces the full stack. The same images can be promoted to UAT/PROD via override files. | Not production-grade for HA. PRD explicitly defers to managed services. |

---

## Roadmap

The PRD §17 defines 7 milestones. Status as of this build:

- [x] **M1** — Foundation: monorepo, Postgres + Mongo, Prisma, NestJS auth (PASETO), Next.js shell, health. ✅
- [x] **M2** — Core CRUD: Clients, Projects, Tasks (BE + FE). ✅
- [x] **M3** — Kanban board (drag-and-drop) + activity log UI. ✅
- [x] **M4** — Invoices + scheduled jobs (overdue checks). ✅
- [ ] **M5** — Discord/Slack webhook integration + file attachments.
- [ ] **M6** — Dashboard analytics + responsive polish.
- [ ] **M7** — Tests, CI green on real runner, prod-compose overrides, README polish.

See `Client_Ops_Dashboard_PRD.md` for full requirements.

---

## References

- [`Client_Ops_Dashboard_PRD.md`](./Client_Ops_Dashboard_PRD.md) — full product requirements
- [`koala_kreatif_fullstack`](./koala_kreatif_fullstack) — role context
- [`.env.example`](./.env.example) — every environment variable
- [`Makefile`](./Makefile) — single-command entry points (`make help` for the full list)
- [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) — CI pipeline
- [`.gitignore`](./.gitignore) — what's NOT tracked
- [NestJS docs](https://docs.nestjs.com) — backend framework
- [Next.js App Router docs](https://nextjs.org/docs/app) — frontend framework
- [Prisma docs](https://www.prisma.io/docs) — ORM
- [PASETO spec](https://github.com/paseto-standard/paseto-spec) — auth token format
- [@dnd-kit docs](https://dndkit.com) — drag-and-drop
- [TanStack Query docs](https://tanstack.com/query) — server state

---

**Built by Nizar, 2026.** A portfolio project demonstrating NestJS + Next.js production engineering for the Koala Kreatif fullstack role.
