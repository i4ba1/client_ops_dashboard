# Product Requirements Document (PRD)
## Client Ops Dashboard — Internal CRM & Project Management Tool

**Document version:** 1.0
**Author:** Nizar
**Status:** Draft for portfolio project
**Last updated:** 2026-07-08

---

## 1. Overview

### 1.1 Purpose
Client Ops Dashboard is a full-stack internal business tool that simulates the kind of CRM/admin system a BPO or digital agency (e.g. Koala Kreatif) would use to manage clients, projects, tasks, and invoices for its own customers. The project is designed to demonstrate production-level, full-stack engineering competency across the Node.js + React/Next.js stack, covering relational and document databases, authentication, third-party integrations, security, and performance practices.

### 1.2 Problem Statement
Agencies and BPOs juggling multiple U.S.-based clients need a lightweight internal system to:
- Track which clients they serve and the status of each engagement
- Break client engagements into projects and tasks assigned to staff
- Monitor task progress via a visual board
- Generate and track simple invoices per client
- Maintain an audit trail of all changes for accountability
- Notify the team in real time when key events occur (e.g., task completed, invoice overdue)

### 1.3 Goals
1. Build a secure, role-based multi-user system (Admin vs Staff)
2. Model both relational data (clients, projects, invoices) and semi-structured data (activity logs, attachments) using PostgreSQL and MongoDB respectively
3. Provide a responsive, SSR-enabled dashboard UI built with Next.js
4. Integrate at least one real third-party service (Discord/Slack webhook notifications)
5. Demonstrate secure coding and performance-conscious engineering practices
6. Ship with tests, CI-friendly structure, and Docker-based deployment

### 1.4 Non-Goals
- No multi-tenant SaaS billing system (single organization only)
- No mobile native app (responsive web only)
- No real payment processing (Stripe integration is mocked/test-mode only)
- No offline support / PWA capabilities

---

## 2. Target Users & Personas

| Persona | Description | Key Needs |
|---|---|---|
| **Admin (Ops Manager)** | Manages client relationships, oversees all projects, assigns staff, generates invoices | Full visibility, user management, financial overview |
| **Staff (Developer/Support Agent)** | Assigned to specific projects/tasks | Clear task list, ability to update status, minimal noise |
| **(Future) Client Viewer** | Read-only external stakeholder | Out of scope for v1, noted as future extension |

---

## 3. Scope Summary

### 3.1 In-Scope Features (v1)
- Authentication & Authorization (JWT, role-based access control)
- Client management (CRUD)
- Project management (CRUD, linked to clients)
- Task management (CRUD, Kanban board, linked to projects)
- Invoice management (CRUD, status tracking: draft/sent/paid/overdue)
- Activity/audit log (Mongo-backed, immutable log of all mutating actions)
- File attachment metadata (Mongo-backed; actual files stored via local disk or S3-compatible mock)
- Real-time-ish notifications via Discord/Slack webhook on key events
- Dashboard analytics widgets (tasks completed per week, revenue per client, overdue invoices)
- Search, sort, filter, and pagination on all list views
- Responsive design (mobile, tablet, desktop breakpoints)

### 3.2 Out of Scope (v1)
- Real payment gateway processing
- Multi-organization / tenant isolation
- Email delivery system (can be stubbed)
- Native push notifications
- Granular per-field permissions (only role-level: Admin/Staff)

---

## 4. System Architecture

### 4.1 High-Level Architecture

```
┌─────────────────────┐        HTTPS/REST        ┌──────────────────────────┐
│   Next.js Frontend   │◄─────────────────────────►│   NestJS Backend API     │
│  (React 18, SSR/CSR) │                            │  (Node.js, Express core) │
└─────────────────────┘                            └───────────┬──────────────┘
                                                                │
                                       ┌────────────────────────┼───────────────────────┐
                                       │                        │                        │
                               ┌───────▼───────┐        ┌───────▼───────┐       ┌────────▼────────┐
                               │  PostgreSQL    │        │    MongoDB     │       │ Discord/Slack    │
                               │ (relational:    │        │ (activity log, │       │ Webhook (3rd     │
                               │ clients,        │        │  attachments   │       │ party service)   │
                               │ projects,       │        │  metadata)     │       │                  │
                               │ tasks, invoices,│        └────────────────┘       └──────────────────┘
                               │ users)          │
                               └────────────────┘
```

### 4.2 Architectural Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Backend framework | NestJS | Structured, modular, built-in DI, TypeScript-first, matches job posting preference |
| Frontend framework | Next.js 14 (App Router) | SSR/SSG for dashboard pages, built-in routing (no React Router needed), API routes if needed for BFF pattern |
| Relational DB | PostgreSQL | Structured, relational data with strong consistency needs (clients, projects, invoices) |
| Document DB | MongoDB | Schema-flexible data: audit logs, attachment metadata, notification history |
| ORM (SQL) | Prisma | Type-safe queries, migrations, good NestJS integration |
| ODM (Mongo) | Mongoose | Standard, well-documented, schema validation |
| State management | React Context API (+ optional Zustand for scale) | App is not complex enough to justify Redux boilerplate; Context is explicitly listed as acceptable in target job posting |
| Styling | Tailwind CSS | Utility-first, fast to build responsive layouts, widely required in job postings |
| Auth | PASETO (v4.public, access + refresh token pattern) | Stateless like JWT, but eliminates the "alg confusion" / algorithm-substitution attack class entirely by design (no `alg` header, no `none` algorithm, no key-type ambiguity). Purpose-built for the exact access/refresh pattern JWT is normally used for, with a much smaller footgun surface. |
| Containerization | Docker + docker-compose | Local dev parity, easy deployment demonstration |
| CI | GitHub Actions | Lint, test, build on push |

---

## 5. Functional Requirements

### 5.1 Authentication & Authorization
- FR-1.1: Users can register (Admin-invite only in v1 — no public self-signup) — Admin creates Staff accounts
- FR-1.2: Users can log in with email + password
- FR-1.3: System issues a short-lived **PASETO v4.public** access token (15 min), signed with an Ed25519 private key, plus a long-lived opaque refresh token (7 days, HTTP-only + `Secure` + `SameSite=Strict` cookie)
- FR-1.4: Refresh token rotation on every use; refresh tokens stored **hashed** (SHA-256) in DB for revocation, never stored or transmitted in plaintext server-side
- FR-1.5: Passwords hashed with bcrypt (cost factor 12)
- FR-1.6: Role-based guard middleware restricts endpoints to `ADMIN` or `STAFF`, implemented as a custom NestJS `PasetoAuthGuard` + `RolesGuard`
- FR-1.7: Users can log out (revokes refresh token)
- FR-1.8: Account lockout after 5 failed login attempts within 15 minutes (basic brute-force protection)
- FR-1.9: Forgot-password flow stubbed (generates reset token, logs to console/email stub — no real email delivery required for v1)
- FR-1.10: PASETO tokens carry a `footer` with a key-id (`kid`) claim to support future key rotation without breaking already-issued tokens
- FR-1.11: PASETO access token payload includes `sub` (user id), `role`, `iat`, `exp`, `jti` (unique token id, checked against a short-lived denylist on logout so a still-valid access token can be forcibly invalidated on logout/security event)

### 5.2 Client Management
- FR-2.1: Admin can create, view, edit, archive (soft-delete) clients
- FR-2.2: Client record includes: name, company, contact email, phone, status (active/paused/archived), notes, created/updated timestamps
- FR-2.3: Staff can view clients assigned to their projects (read-only)
- FR-2.4: Client list supports search (by name/company), filter (by status), sort (name, created date), and pagination (default 20/page)
- FR-2.5: Client detail page shows linked projects, invoices, and recent activity log entries

### 5.3 Project Management
- FR-3.1: Admin can create, edit, archive projects; each project linked to exactly one client
- FR-3.2: Project fields: name, description, status (planning/active/on-hold/completed), start date, due date, assigned staff (many-to-many)
- FR-3.3: Staff can view/update only projects they are assigned to
- FR-3.4: Project detail page shows a Kanban board of its tasks

### 5.4 Task Management (Kanban)
- FR-4.1: Tasks belong to exactly one project; fields: title, description, status (todo/in-progress/review/done), priority (low/med/high), assignee, due date
- FR-4.2: Kanban board with drag-and-drop between status columns (updates status via API on drop)
- FR-4.3: Task status change triggers: (a) activity log entry, (b) webhook notification if status becomes "done" or task is overdue
- FR-4.4: Task list view (alternative to board) with filter by assignee/priority/status and pagination

### 5.5 Invoice Management
- FR-5.1: Admin can create invoices linked to a client (optionally linked to a project)
- FR-5.2: Invoice fields: invoice number (auto-generated, sequential), line items (description, qty, unit price), subtotal, tax, total, status (draft/sent/paid/overdue), due date
- FR-5.3: System auto-flags invoices as "overdue" via scheduled job when due date passes and status is not "paid"
- FR-5.4: Invoice PDF export (basic template) — stretch goal, see Section 12
- FR-5.5: Overdue invoice triggers webhook notification to Admin channel

### 5.6 Activity Log / Audit Trail
- FR-6.1: Every create/update/delete on Client, Project, Task, Invoice writes an entry to MongoDB `activity_logs` collection
- FR-6.2: Log entry includes: actor (user id + name), action type, entity type, entity id, before/after diff (for updates), timestamp
- FR-6.3: Activity log is read-only via API (no edit/delete — append-only, immutable by design)
- FR-6.4: Client detail page and Project detail page show a filtered, paginated activity feed

### 5.7 Attachments
- FR-7.1: Users can upload a file attachment to a Project or Task (e.g., a design mockup, a contract)
- FR-7.2: File binary stored on local disk (`/uploads`) in dev, structured to be swappable for S3-compatible storage in prod
- FR-7.3: File metadata (filename, size, mime type, uploader, entity link, storage path/URL) stored in MongoDB `attachments` collection
- FR-7.4: Max file size 10MB; allowed types: pdf, png, jpg, jpeg, docx, xlsx (validated both client and server side)

### 5.8 Notifications (Third-Party Integration)
- FR-8.1: System sends a message to a configured Discord (or Slack) webhook URL when:
  - A task is marked "done"
  - A task becomes overdue (checked via scheduled job)
  - An invoice becomes overdue
  - A new client is onboarded
- FR-8.2: Webhook calls are made asynchronously (do not block the triggering request) and retried once on failure with exponential backoff
- FR-8.3: Webhook failures are logged (not surfaced as user-facing errors)

### 5.9 Dashboard & Analytics
- FR-9.1: Landing dashboard (SSR page) shows:
  - Count of active clients, active projects, open tasks, overdue invoices
  - Bar/line chart: tasks completed per week (last 8 weeks)
  - Table: top 5 clients by outstanding invoice amount
  - Recent activity feed (last 10 entries)
- FR-9.2: All dashboard data fetched server-side on initial load (Next.js Server Components / `getServerSideProps`-equivalent) for fast first paint, with client-side refresh option

### 5.10 Search, Filter, Sort, Pagination (cross-cutting)
- FR-10.1: All list endpoints (clients, projects, tasks, invoices) accept query params: `search`, `status`, `sortBy`, `sortDir`, `page`, `limit`
- FR-10.2: Default `limit` = 20, max `limit` = 100 (server-enforced cap to prevent abuse)
- FR-10.3: Pagination responses include `total`, `page`, `limit`, `totalPages` metadata

---

## 6. Non-Functional Requirements

### 6.1 Security
- NFR-1.1: All endpoints (except login/health-check) require a valid, non-expired, non-denylisted PASETO v4.public access token
- NFR-1.2: Role guards enforced at controller level (NestJS Guards); PASETO signature verified against the current public key before any claim is trusted
- NFR-1.12: Ed25519 keypair used for PASETO signing stored as secrets (private key only ever on the backend, never shipped to frontend); public key may be exposed for external verification if ever needed
- NFR-1.3: Input validation on every DTO using `class-validator` (whitelist unknown properties, reject on extra fields)
- NFR-1.4: Sanitize all user-generated content rendered in UI (prevent XSS) — React's default escaping + explicit sanitization for any `dangerouslySetInnerHTML` usage (avoided entirely if possible)
- NFR-1.5: Parameterized queries only (Prisma prevents raw SQL injection by default; no raw query concatenation)
- NFR-1.6: CORS configured with explicit allow-list of origins (no wildcard `*` in production)
- NFR-1.7: Rate limiting on API (e.g., 100 req/min per IP globally, 5 req/min on `/auth/login`) via `@nestjs/throttler`
- NFR-1.8: HTTP security headers via `helmet` middleware
- NFR-1.9: Secrets (DB credentials, JWT secret, webhook URLs) loaded via environment variables, never committed to repo (`.env.example` provided, `.env` gitignored)
- NFR-1.10: HTTPS enforced in production (reverse proxy/Nginx termination)
- NFR-1.11: File upload validation: MIME type check + extension check + size limit, files renamed on storage (no path traversal via original filename)

### 6.2 Performance
- NFR-2.1: API list endpoints must respond in <300ms at p95 for datasets up to 10,000 rows (achieved via proper indexing)
- NFR-2.2: Database indexes on: `clients.status`, `projects.client_id`, `tasks.project_id`, `tasks.status`, `invoices.client_id`, `invoices.status`, `invoices.due_date`
- NFR-2.3: Frontend list views use pagination (never load full table into browser)
- NFR-2.4: Heavy dashboard aggregation queries cached for 60 seconds (in-memory cache or Redis, stretch goal)
- NFR-2.5: React components memoized where re-render cost is non-trivial (e.g., Kanban board columns, large tables) using `React.memo` / `useMemo`
- NFR-2.6: Images/assets served with Next.js `<Image>` component for automatic optimization

### 6.3 Reliability & Availability
- NFR-3.1: Scheduled jobs (overdue checks) must be idempotent — safe to re-run without duplicate notifications (track `notifiedAt` field)
- NFR-3.2: Graceful shutdown handling (drain in-flight requests before process exit)
- NFR-3.3: Health check endpoint `/health` returns DB connectivity status (Postgres + Mongo)

### 6.4 Maintainability
- NFR-4.1: Backend follows NestJS modular structure (one module per domain: auth, users, clients, projects, tasks, invoices, activity-log, attachments, notifications)
- NFR-4.2: Consistent naming conventions (camelCase in code, snake_case in DB columns, mapped via Prisma `@map`)
- NFR-4.3: Shared DTOs/types between frontend and backend where feasible (monorepo or published types package — see Section 9)
- NFR-4.4: ESLint + Prettier enforced via pre-commit hook (Husky + lint-staged)
- NFR-4.5: All environment-specific config centralized in a validated config module (using `@nestjs/config` + Joi schema validation)

### 6.5 Usability / Accessibility
- NFR-5.1: Responsive breakpoints: mobile (< 640px), tablet (640–1024px), desktop (> 1024px)
- NFR-5.2: Keyboard navigable forms and modals; focus trapping in modals
- NFR-5.3: Sufficient color contrast (WCAG AA) for status badges and text
- NFR-5.4: Loading states (skeletons) and empty states for all async data views
- NFR-5.5: Toast notifications for success/error feedback on all mutating actions

### 6.6 Observability
- NFR-6.1: Structured logging (JSON) via `nestjs-pino` or `winston`, including request id correlation
- NFR-6.2: Log levels: error, warn, info, debug — configurable via env var
- NFR-6.3: All unhandled exceptions caught by a global exception filter, logged with stack trace, returned to client as sanitized generic error (no stack trace leaked to client)

---

## 7. Data Models

### 7.1 PostgreSQL Schema (Prisma)

```prisma
model User {
  id            String   @id @default(uuid())
  email         String   @unique
  passwordHash  String   @map("password_hash")
  name          String
  role          Role     @default(STAFF)
  failedLoginAttempts Int @default(0) @map("failed_login_attempts")
  lockedUntil   DateTime? @map("locked_until")
  createdAt     DateTime @default(now()) @map("created_at")
  updatedAt     DateTime @updatedAt @map("updated_at")

  assignedProjects ProjectAssignee[]
  assignedTasks    Task[]            @relation("TaskAssignee")
  refreshTokens    RefreshToken[]

  @@map("users")
}

enum Role {
  ADMIN
  STAFF
}

model RefreshToken {
  id        String   @id @default(uuid())
  userId    String   @map("user_id")
  tokenHash String   @map("token_hash")   // SHA-256 hash of the opaque refresh token; raw value never stored
  expiresAt DateTime @map("expires_at")
  revoked   Boolean  @default(false)
  createdAt DateTime @default(now()) @map("created_at")

  user User @relation(fields: [userId], references: [id])

  @@map("refresh_tokens")
}

model RevokedAccessToken {
  jti       String   @id                  // PASETO access-token jti, denylisted on manual logout/security event
  expiresAt DateTime @map("expires_at")    // mirrors token exp; row auto-cleaned by scheduled job once past this

  @@map("revoked_access_tokens")
}

model Client {
  id        String       @id @default(uuid())
  name      String
  company   String?
  email     String
  phone     String?
  status    ClientStatus @default(ACTIVE)
  notes     String?
  createdAt DateTime     @default(now()) @map("created_at")
  updatedAt DateTime     @updatedAt @map("updated_at")

  projects Project[]
  invoices Invoice[]

  @@index([status])
  @@map("clients")
}

enum ClientStatus {
  ACTIVE
  PAUSED
  ARCHIVED
}

model Project {
  id          String        @id @default(uuid())
  clientId    String        @map("client_id")
  name        String
  description String?
  status      ProjectStatus @default(PLANNING)
  startDate   DateTime?     @map("start_date")
  dueDate     DateTime?     @map("due_date")
  createdAt   DateTime      @default(now()) @map("created_at")
  updatedAt   DateTime      @updatedAt @map("updated_at")

  client    Client            @relation(fields: [clientId], references: [id])
  tasks     Task[]
  assignees ProjectAssignee[]
  invoices  Invoice[]

  @@index([clientId])
  @@map("projects")
}

enum ProjectStatus {
  PLANNING
  ACTIVE
  ON_HOLD
  COMPLETED
}

model ProjectAssignee {
  projectId String @map("project_id")
  userId    String @map("user_id")

  project Project @relation(fields: [projectId], references: [id])
  user    User    @relation(fields: [userId], references: [id])

  @@id([projectId, userId])
  @@map("project_assignees")
}

model Task {
  id          String     @id @default(uuid())
  projectId   String     @map("project_id")
  title       String
  description String?
  status      TaskStatus @default(TODO)
  priority    Priority   @default(MEDIUM)
  assigneeId  String?    @map("assignee_id")
  dueDate     DateTime?  @map("due_date")
  notifiedOverdue Boolean @default(false) @map("notified_overdue")
  createdAt   DateTime   @default(now()) @map("created_at")
  updatedAt   DateTime   @updatedAt @map("updated_at")

  project  Project @relation(fields: [projectId], references: [id])
  assignee User?   @relation("TaskAssignee", fields: [assigneeId], references: [id])

  @@index([projectId])
  @@index([status])
  @@map("tasks")
}

enum TaskStatus {
  TODO
  IN_PROGRESS
  REVIEW
  DONE
}

enum Priority {
  LOW
  MEDIUM
  HIGH
}

model Invoice {
  id            String        @id @default(uuid())
  invoiceNumber String        @unique @map("invoice_number")
  clientId      String        @map("client_id")
  projectId     String?       @map("project_id")
  status        InvoiceStatus @default(DRAFT)
  subtotal      Decimal       @db.Decimal(12, 2)
  tax           Decimal       @db.Decimal(12, 2) @default(0)
  total         Decimal       @db.Decimal(12, 2)
  dueDate       DateTime      @map("due_date")
  notifiedOverdue Boolean     @default(false) @map("notified_overdue")
  createdAt     DateTime      @default(now()) @map("created_at")
  updatedAt     DateTime      @updatedAt @map("updated_at")

  client     Client        @relation(fields: [clientId], references: [id])
  project    Project?      @relation(fields: [projectId], references: [id])
  lineItems  InvoiceLineItem[]

  @@index([clientId])
  @@index([status])
  @@index([dueDate])
  @@map("invoices")
}

enum InvoiceStatus {
  DRAFT
  SENT
  PAID
  OVERDUE
}

model InvoiceLineItem {
  id          String  @id @default(uuid())
  invoiceId   String  @map("invoice_id")
  description String
  quantity    Int
  unitPrice   Decimal @db.Decimal(12, 2) @map("unit_price")

  invoice Invoice @relation(fields: [invoiceId], references: [id])

  @@map("invoice_line_items")
}
```

### 7.2 MongoDB Schemas (Mongoose)

```javascript
// activity_logs collection
const ActivityLogSchema = new Schema({
  actorId:     { type: String, required: true, index: true },
  actorName:   { type: String, required: true },
  action:      { type: String, enum: ['CREATE', 'UPDATE', 'DELETE'], required: true },
  entityType:  { type: String, enum: ['CLIENT', 'PROJECT', 'TASK', 'INVOICE'], required: true, index: true },
  entityId:    { type: String, required: true, index: true },
  before:      { type: Schema.Types.Mixed, default: null },
  after:       { type: Schema.Types.Mixed, default: null },
  timestamp:   { type: Date, default: Date.now, index: true }
}, { collection: 'activity_logs' });

// attachments collection
const AttachmentSchema = new Schema({
  filename:    { type: String, required: true },
  originalName:{ type: String, required: true },
  mimeType:    { type: String, required: true },
  sizeBytes:   { type: Number, required: true },
  storagePath: { type: String, required: true },
  uploadedBy:  { type: String, required: true },
  entityType:  { type: String, enum: ['PROJECT', 'TASK'], required: true },
  entityId:    { type: String, required: true, index: true },
  uploadedAt:  { type: Date, default: Date.now }
}, { collection: 'attachments' });

// notification_logs collection (record of outgoing webhook attempts)
const NotificationLogSchema = new Schema({
  eventType:   { type: String, required: true },
  payload:     { type: Schema.Types.Mixed },
  status:      { type: String, enum: ['SENT', 'FAILED', 'RETRIED'], required: true },
  errorMessage:{ type: String, default: null },
  createdAt:   { type: Date, default: Date.now }
}, { collection: 'notification_logs' });
```

---

## 8. API Design (REST)

Base URL: `/api/v1`

### 8.1 Auth
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/auth/login` | Public | Email + password → access + refresh token |
| POST | `/auth/refresh` | Refresh cookie | Issue new access token |
| POST | `/auth/logout` | JWT | Revoke refresh token |
| POST | `/auth/forgot-password` | Public | Stub: generates reset token |
| POST | `/auth/reset-password` | Public | Consumes reset token |

### 8.2 Users
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/users` | Admin | List all users |
| POST | `/users` | Admin | Create staff/admin user |
| GET | `/users/:id` | Admin | Get user detail |
| PATCH | `/users/:id` | Admin | Update user (role, active status) |
| DELETE | `/users/:id` | Admin | Deactivate user |

### 8.3 Clients
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/clients?search=&status=&sortBy=&sortDir=&page=&limit=` | JWT | Paginated list |
| POST | `/clients` | Admin | Create client |
| GET | `/clients/:id` | JWT | Client detail (incl. linked projects/invoices) |
| PATCH | `/clients/:id` | Admin | Update client |
| DELETE | `/clients/:id` | Admin | Soft-delete (archive) |
| GET | `/clients/:id/activity` | JWT | Paginated activity log for client |

### 8.4 Projects
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/projects?clientId=&status=&page=&limit=` | JWT | Paginated list |
| POST | `/projects` | Admin | Create project |
| GET | `/projects/:id` | JWT | Detail incl. tasks summary |
| PATCH | `/projects/:id` | Admin | Update project |
| DELETE | `/projects/:id` | Admin | Archive project |
| POST | `/projects/:id/assignees` | Admin | Assign staff to project |
| DELETE | `/projects/:id/assignees/:userId` | Admin | Unassign staff |

### 8.5 Tasks
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/tasks?projectId=&status=&assigneeId=&priority=&page=&limit=` | JWT | Paginated list |
| POST | `/tasks` | JWT | Create task |
| GET | `/tasks/:id` | JWT | Task detail |
| PATCH | `/tasks/:id` | JWT (owner or admin) | Update task (incl. drag-drop status change) |
| DELETE | `/tasks/:id` | Admin | Delete task |

### 8.6 Invoices
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/invoices?clientId=&status=&page=&limit=` | JWT | Paginated list |
| POST | `/invoices` | Admin | Create invoice with line items |
| GET | `/invoices/:id` | JWT | Invoice detail |
| PATCH | `/invoices/:id` | Admin | Update invoice / mark as paid |
| DELETE | `/invoices/:id` | Admin | Delete draft invoice |
| GET | `/invoices/:id/pdf` | JWT | Generate/download PDF (stretch) |

### 8.7 Attachments
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/attachments` | JWT | Upload file (multipart/form-data) |
| GET | `/attachments?entityType=&entityId=` | JWT | List attachments for entity |
| DELETE | `/attachments/:id` | JWT (owner or admin) | Delete attachment |

### 8.8 Dashboard
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/dashboard/summary` | JWT | Counts: active clients, projects, open tasks, overdue invoices |
| GET | `/dashboard/tasks-completed-weekly` | JWT | Data for weekly chart |
| GET | `/dashboard/top-outstanding-clients` | JWT | Top 5 clients by unpaid invoice total |
| GET | `/dashboard/recent-activity` | JWT | Last 10 activity log entries |

### 8.9 Health
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/health` | Public | Returns `{status, postgres, mongo}` |

### 8.10 Standard Response Envelope
```json
{
  "success": true,
  "data": { },
  "meta": { "page": 1, "limit": 20, "total": 134, "totalPages": 7 }
}
```
Error response:
```json
{
  "success": false,
  "error": { "code": "VALIDATION_ERROR", "message": "Email is required", "details": [] }
}
```

---

## 9. Frontend Architecture (Next.js)

### 9.1 Routing (App Router structure)
```
app/
├── (auth)/
│   ├── login/page.tsx
├── (dashboard)/
│   ├── layout.tsx              # sidebar + auth guard
│   ├── page.tsx                # dashboard home (SSR)
│   ├── clients/
│   │   ├── page.tsx            # client list (SSR + client-side filters)
│   │   └── [id]/page.tsx       # client detail
│   ├── projects/
│   │   ├── page.tsx
│   │   └── [id]/page.tsx       # project detail incl. Kanban board
│   ├── invoices/
│   │   ├── page.tsx
│   │   └── [id]/page.tsx
│   └── settings/
│       └── users/page.tsx      # admin-only user management
├── api/                          # optional BFF routes (proxy/auth cookie handling)
├── layout.tsx
└── globals.css
```

### 9.2 State Management
- **Server state** (data from API): fetched via SSR on initial load where possible; client-side re-fetching/mutations handled with **TanStack Query** (React Query) for caching, retries, and optimistic updates (e.g., optimistic Kanban drag-drop)
- **Global UI state** (current user/session, active modal, toast queue, sidebar collapsed): **React Context API** with a small set of providers (`AuthProvider`, `UIProvider`)
- Redux explicitly **not used** — justified by app scope; noted in README as a documented architectural decision

### 9.3 Component Library / Styling
- Tailwind CSS for utility styling
- Small internal component library: `Button`, `Input`, `Select`, `Modal`, `Table`, `Badge`, `Toast`, `KanbanBoard`, `KanbanCard`
- Icons via `lucide-react`

### 9.4 Forms & Validation
- `react-hook-form` + `zod` for schema validation, mirroring backend DTO validation rules to give immediate client-side feedback

### 9.5 Kanban Board Implementation
- `@dnd-kit/core` for drag-and-drop (accessible, actively maintained)
- Optimistic UI update on drop, rollback on API failure with toast error

---

## 10. Third-Party Integration Detail (Discord/Slack Webhook)

### 10.1 Flow
1. Domain event occurs (e.g., `task.status.changed` to `DONE`)
2. Backend emits an internal event via NestJS `EventEmitter2`
3. `NotificationsService` listens for relevant events, builds a formatted message payload
4. `NotificationsService` POSTs to the configured webhook URL asynchronously (fire-and-forget with retry)
5. Attempt logged to `notification_logs` Mongo collection regardless of outcome

### 10.2 Example Payload (Discord)
```json
{
  "content": "✅ Task **Fix login bug** in project **Acme CRM Revamp** marked as Done by Nizar."
}
```

### 10.3 Retry Policy
- 1 retry after 5 seconds on failure (network error or non-2xx)
- After final failure, log as `FAILED`, no further retries, no user-facing error

---

## 11. Scheduled Jobs

| Job | Schedule | Description |
|---|---|---|
| Overdue task check | Every 15 minutes (`@Cron('*/15 * * * *')`) | Finds tasks with `dueDate < now` and `status != DONE` and `notifiedOverdue = false`; sends webhook, sets flag |
| Overdue invoice check | Daily at 08:00 | Finds invoices with `dueDate < now` and `status NOT IN (PAID)`; updates status to `OVERDUE`, sends webhook, sets flag |
| Refresh token cleanup | Daily at 03:00 | Deletes expired/revoked refresh tokens older than 30 days |

Implemented with `@nestjs/schedule`.

---

## 12. Stretch Goals (Post-v1, if time allows)

- Invoice PDF generation (e.g., via `pdf-lib` or Puppeteer-rendered HTML template)
- Redis caching layer for dashboard aggregation queries
- WebSocket-based live updates (e.g., Socket.IO) instead of polling for Kanban board multi-user sync
- CSV export for clients/invoices lists
- Dark mode toggle
- E2E deployment to a cloud provider (Render/Railway/Fly.io) with live demo link

---

## 13. Testing Strategy

### 13.1 Backend
- **Unit tests** (Jest): services (business logic), guards, pipes — target 80%+ coverage on service layer
- **Integration tests**: controller + service + test database (Dockerized Postgres/Mongo, seeded and reset per test run) using `supertest`
- **Key test cases to include explicitly**:
  - Auth: login success/failure, lockout after 5 attempts, token refresh flow
  - Role guard: Staff cannot access Admin-only endpoints (403)
  - Client CRUD: validation errors on missing required fields
  - Task status transition triggers activity log entry
  - Overdue invoice job correctly flags invoices and does not double-notify
  - File upload rejects disallowed mime types and oversized files

### 13.2 Frontend
- **Unit tests** (Jest + React Testing Library): components in isolation (forms, badges, Kanban card)
- **E2E tests** (Playwright): 
  - Login → view dashboard → create client → create project → create task → drag task across Kanban columns → verify status persisted
  - Invoice creation → mark as paid → verify status badge updates
  - Access control: Staff user attempting to reach `/settings/users` is redirected/blocked

### 13.3 CI Pipeline (GitHub Actions)
1. Install deps (cache node_modules)
2. Lint (ESLint)
3. Type-check (`tsc --noEmit`)
4. Unit tests
5. Spin up Docker services (Postgres, Mongo) → run integration tests
6. Build (backend + frontend)
7. (Optional) Run Playwright E2E against built app

---

## 14. Deployment & DevOps

### 14.1 Environment Strategy Overview

Three fully isolated environments, each with its own databases, secrets, and PASETO keypair (a leaked or rotated key in one environment never affects another):

| Environment | Purpose | Branch trigger | Data | Deploy approval |
|---|---|---|---|---|
| **DEV** | Active development, integration testing, feature preview | Auto-deploy on every push to `develop` | Seeded fake/synthetic data, freely reset | None (automatic) |
| **UAT** | Stakeholder/QA sign-off on release candidates | Auto-deploy on merge of `develop` → `release/*` branch, or on tag `v*.*.*-rc*` | Sanitized, production-like data (no real client PII) | None (automatic), but Slack/Discord notification posted for QA to pick up |
| **PROD** | Live system | Manual trigger on tag `v*.*.*` after UAT sign-off | Real data, backed up | **Manual approval gate** (GitHub Environments protection rule — a designated approver must click "approve") |

This is a **trunk-based development with environment promotion** model: the same immutable Docker image that passed CI is promoted DEV → UAT → PROD rather than being rebuilt per environment — this guarantees the artifact tested in UAT is bit-for-bit the artifact running in PROD.

### 14.2 Deployment Mechanism (the "how")

**Mechanism: Containerized, image-based, GitOps-style CI/CD with rolling/blue-green deploy behind a reverse proxy.**

1. **Build once**: On every push, GitHub Actions builds a single versioned Docker image per app (`backend:<git-sha>`, `frontend:<git-sha>`) and pushes to a container registry (GitHub Container Registry — `ghcr.io`).
2. **Promote, don't rebuild**: The exact same image tag is redeployed to DEV, then UAT, then PROD. Only environment variables/secrets differ per environment (injected at container start, never baked into the image).
3. **Migrations run as a release step, not on app boot**: `prisma migrate deploy` executes as a separate CI job before the new container is put into rotation, so schema changes are explicit, ordered, and logged — never triggered implicitly by app startup.
4. **Rollout strategy**:
   - **DEV/UAT**: simple rolling restart (single instance is acceptable — brief downtime tolerated)
   - **PROD**: **blue-green deployment** — new containers ("green") start alongside the running ones ("blue"), pass a health-check (`/health` returns 200 with both DB connections OK) before the reverse proxy (Nginx/Traefik) cuts traffic over. If the health check fails, the new release is never exposed and the old one keeps serving — zero-downtime, automatic rollback-on-failure.
   - **Manual rollback**: re-promote the previous known-good image tag through the same pipeline (since every image is immutable and retained in the registry, rollback = redeploy an older tag, not a code revert).
5. **Config/secrets management**: Environment-specific secrets (DB URLs, PASETO keys, webhook URLs) are stored in **GitHub Environments' encrypted secrets** (or swappable for a dedicated secret manager like AWS Secrets Manager/Doppler if hosted there instead) — never committed, never shared across environments, and each environment's PASETO keypair is unique so a compromised DEV key cannot forge a valid PROD token.
6. **Infrastructure target (portable, not locked to one vendor)**: The whole stack is defined via `docker-compose.<env>.yml`, so it can run on a single VM (via SSH deploy step in the pipeline), a small Docker Swarm, or be lifted into Kubernetes later without changing application code — only the deployment step of the pipeline changes.

### 14.3 CI/CD Pipeline Stages (GitHub Actions)

```
on: push (develop, release/*, tags v*.*.*)

1. lint            → ESLint + Prettier check (backend & frontend)
2. type-check       → tsc --noEmit
3. unit-test        → Jest (backend services, frontend components)
4. integration-test → docker-compose up postgres+mongo (ephemeral) → supertest suite
5. e2e-test         → Playwright against a locally built preview instance
6. build-image      → docker build, tag with git SHA, push to ghcr.io
7. deploy-dev        → (only on develop push) pull image, run migrations, rolling restart on DEV host
8. deploy-uat        → (only on release/* or -rc tag) same, on UAT host
9. approval-gate     → (only on v*.*.* tag) — GitHub Environment protection rule, requires manual approval
10. deploy-prod      → pull image, run migrations, blue-green cutover on PROD host, post release notes to Discord
```

### 14.4 Local Development
```
docker-compose.yml
├── postgres        (port 5432)
├── mongo           (port 27017)
├── backend         (NestJS, port 4000)
└── frontend        (Next.js, port 3000)
```
- `.env.example` provided for both backend and frontend with all required variables documented
- `docker-compose up` spins up the full stack locally with hot-reload volumes mounted
- `docker-compose.uat.yml` and `docker-compose.prod.yml` override files disable hot-reload/volumes, point at managed DBs, and add resource limits + `restart: always`

### 14.5 Environment Variables (illustrative, non-exhaustive)
```
# Backend
NODE_ENV=development|uat|production
DATABASE_URL=postgresql://user:pass@host:5432/client_ops
MONGO_URI=mongodb://host:27017/client_ops_logs
PASETO_PRIVATE_KEY=          # base64 Ed25519 private key — unique per environment
PASETO_PUBLIC_KEY=           # base64 Ed25519 public key, paired with above
PASETO_KEY_ID=v1             # bumped on rotation, embedded in token footer
PASETO_ACCESS_EXPIRY=15m
REFRESH_TOKEN_EXPIRY=7d
DISCORD_WEBHOOK_URL=
CORS_ORIGIN=https://app.example.com
RATE_LIMIT_TTL=60
RATE_LIMIT_MAX=100
SENTRY_DSN=

# Frontend
NEXT_PUBLIC_API_BASE_URL=https://api.example.com/api/v1
NEXT_PUBLIC_SENTRY_DSN=
```

### 14.6 Production Infrastructure Notes
- Managed Postgres (Neon/Supabase/RDS) and managed MongoDB (Atlas) in UAT/PROD; local containers only in DEV
- Automated nightly Postgres backups (point-in-time recovery enabled) and Mongo snapshot backups in PROD, retained 30 days
- HTTPS terminated at Nginx/Traefik with Let's Encrypt (auto-renewed) in front of both blue and green containers
- Centralized log shipping (e.g., to a hosted log sink) and error tracking via Sentry in UAT/PROD (DEV logs to console only)
- Uptime monitoring on `/health` with alerting to Discord/email if PROD health check fails for >2 consecutive checks

---

## 15. Project Structure (Monorepo)

```
client-ops-dashboard/
├── apps/
│   ├── backend/                 # NestJS app
│   │   ├── src/
│   │   │   ├── auth/
│   │   │   ├── users/
│   │   │   ├── clients/
│   │   │   ├── projects/
│   │   │   ├── tasks/
│   │   │   ├── invoices/
│   │   │   ├── attachments/
│   │   │   ├── activity-log/
│   │   │   ├── notifications/
│   │   │   ├── dashboard/
│   │   │   ├── common/           # guards, filters, interceptors, decorators
│   │   │   ├── config/
│   │   │   └── main.ts
│   │   ├── prisma/
│   │   │   ├── schema.prisma
│   │   │   └── migrations/
│   │   ├── test/
│   │   └── Dockerfile
│   └── frontend/                # Next.js app
│       ├── app/
│       ├── components/
│       ├── lib/                  # API client, hooks
│       ├── contexts/
│       ├── styles/
│       ├── e2e/                  # Playwright tests
│       └── Dockerfile
├── packages/
│   └── shared-types/             # DTOs/enums shared between FE and BE
├── docker-compose.yml
├── .github/workflows/ci.yml
├── .env.example
└── README.md
```

---

## 16. Risks & Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Scope creep (too many features for a portfolio project) | Delays completion, dilutes polish | Strictly timebox to Section 3.1 scope; stretch goals only after v1 is fully working and tested |
| Over-engineering (e.g., adding Redux unnecessarily) | Looks like poor judgment to reviewers | Explicitly documented decision in README on why Context API/React Query chosen over Redux |
| Webhook rate limits from Discord/Slack | Notifications silently fail during heavy testing | Add basic debounce/retry-once logic, log all attempts |
| Mongo used only superficially (feels bolted-on) | Undermines the "why Mongo" justification | Ensure activity logs and attachments are genuinely schema-flexible and actively used across most features, not just for show |
| Time investment vs. job application deadline | Portfolio project not finished in time | Deliver v1 core (auth, clients, projects, tasks, invoices) first; treat dashboard analytics and notifications as second milestone |

---

## 17. Milestones / Build Order

1. **M1 — Foundation**: Repo scaffold, Docker Compose, Prisma schema + migrations, Mongo connection, NestJS auth module (JWT, guards), basic Next.js shell with login page
2. **M2 — Core CRUD**: Clients, Projects, Tasks (API + UI list/detail/forms), role-based access enforced
3. **M3 — Kanban + Activity Log**: Drag-and-drop board, Mongo activity logging wired into all mutations
4. **M4 — Invoices + Scheduled Jobs**: Invoice CRUD, overdue-check cron jobs
5. **M5 — Notifications + Attachments**: Discord webhook integration, file upload
6. **M6 — Dashboard & Polish**: Analytics widgets, responsive pass, loading/empty states, error handling audit
7. **M7 — Testing & Deployment**: Fill test coverage gaps, CI pipeline green, deploy live demo, write README with architecture diagram and decision rationale

---

## 18. Definition of Done (v1)

- [ ] All FR items in Section 5 implemented and manually verified
- [ ] All NFR items in Section 6 addressed (security checklist fully passed)
- [ ] Unit + integration test suites passing in CI
- [ ] At least one E2E Playwright flow passing end-to-end
- [ ] Dockerized local setup runs with a single command
- [ ] README includes: architecture diagram, setup instructions, decision rationale (esp. SQL+Mongo split, Context API vs Redux), and screenshots/GIF of Kanban board + dashboard
- [ ] Live demo deployed and linked (stretch, but strongly recommended for job application)

---

## 19. Gap Analysis — Additions Since v1.0

A re-review surfaced the following items that were implied but not explicit enough for a production build. All are now folded into the requirements above; listed here for traceability:

| Gap found | Resolution |
|---|---|
| Auth mechanism was JWT | Replaced end-to-end with **PASETO v4.public** (Section 5.1, 6.1, 7.1, 14.5) — see FR-1.3, FR-1.10, FR-1.11 |
| No API documentation requirement | Added: NestJS Swagger module (`@nestjs/swagger`) auto-generates OpenAPI spec at `/api/docs`, gated behind Basic Auth in UAT/PROD, open in DEV |
| No explicit timezone handling, despite job posting requiring US Eastern Time alignment | Added: all `dueDate`/`dueDate`-like fields stored as UTC in DB; API always returns ISO-8601 UTC; frontend renders in user's local timezone by default with an explicit "Show in ET" toggle on dashboards, since the team operates on ET |
| No monitoring/alerting requirement | Added: Sentry (or self-hosted GlitchTip) for error tracking in UAT/PROD; uptime check on `/health` (Section 14.6) |
| No password policy specifics | Added: minimum 10 characters, must include letter + number, checked against a small common-password denylist at signup/reset (not full breach-database checking, to keep scope realistic) |
| No concurrent-session / device management | Added: refresh tokens are per-device (device fingerprint stored alongside token hash); users can view and revoke active sessions in Settings — small addition to FR-1 series, low effort, high signal in an interview |
| No explicit backup/disaster-recovery plan | Added: Section 14.6 — nightly Postgres PITR backups, Mongo snapshots, 30-day retention |
| No secrets-management mechanism named | Added: GitHub Environments encrypted secrets per environment (Section 14.2/14.3), swappable for Doppler/AWS Secrets Manager |
| No explicit key-rotation plan for signing keys | Added: PASETO footer carries `kid`; rotation runbook = generate new keypair → deploy with both old (verify-only) and new (sign) keys accepted for one token lifetime → drop old key |
| No load/performance testing step in CI | Added as an explicit stretch item: k6 or Artillery smoke-load test against UAT before PROD promotion (documented in Section 12, not blocking v1 Definition of Done) |
| No data seeding strategy for demos/UAT | Added: `prisma db seed` script producing realistic fake clients/projects/tasks/invoices via `@faker-js/faker`, run automatically on DEV/UAT deploy, never on PROD |
| No explicit CORS/environment separation | Added: `CORS_ORIGIN` is environment-specific and strict (Section 14.5); no wildcard in any environment, including DEV |
| No mention of what happens to in-flight refresh tokens during a blue-green cutover | Clarified: refresh tokens are validated against the shared Postgres store, not against any in-memory state on a specific container, so cutover is transparent to logged-in users |

---

## 20. Appendix A — Reference Implementation

This appendix contains a working reference implementation of the highest-risk, highest-signal pieces of the system: PASETO-based auth end-to-end, the Clients module as the canonical CRUD pattern (repeat this shape for Projects/Tasks/Invoices), Mongo-backed activity logging, security middleware, and the full DEV/UAT/PROD deployment configuration described in Section 14. It is a scaffold to build from, not a finished product — Projects, Tasks, Invoices, Attachments, Notifications, and the dashboard analytics endpoints follow the same patterns shown here and are left as the next implementation slices per the build order in Section 17.

### A.1 Backend (NestJS + Prisma + Mongoose + PASETO)

**`apps/backend/.env.example`**
```bash
# Runtime
NODE_ENV=development
PORT=4000

# Databases
DATABASE_URL=postgresql://client_ops:client_ops@localhost:5432/client_ops
MONGO_URI=mongodb://localhost:27017/client_ops_logs

# PASETO (generate with: node scripts/generate-paseto-keys.js)
PASETO_PRIVATE_KEY=
PASETO_PUBLIC_KEY=
PASETO_KEY_ID=v1
PASETO_ACCESS_EXPIRY=15m
REFRESH_TOKEN_EXPIRY=7d

# Security / networking
CORS_ORIGIN=http://localhost:3000
RATE_LIMIT_TTL=60
RATE_LIMIT_MAX=100

# Integrations
DISCORD_WEBHOOK_URL=

# Observability
SENTRY_DSN=
```

**`apps/backend/Dockerfile`**
```dockerfile
# ---- Build stage ----
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm install --legacy-peer-deps
COPY . .
RUN npx prisma generate
RUN npm run build

# ---- Production stage ----
FROM node:20-alpine AS production
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm install --omit=dev --legacy-peer-deps
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma

# Non-root user for defense in depth
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
USER appuser

EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget --quiet --tries=1 --spider http://localhost:4000/api/v1/health || exit 1

CMD ["node", "dist/main.js"]
```

**`apps/backend/nest-cli.json`**
```json
{
  "$schema": "https://json.schemastore.org/nest-cli",
  "collection": "@nestjs/schematics",
  "sourceRoot": "src",
  "compilerOptions": {
    "deleteOutDir": true
  }
}
```

**`apps/backend/package.json`**
```json
{
  "name": "client-ops-backend",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "build": "nest build",
    "start": "node dist/main.js",
    "start:dev": "nest start --watch",
    "prisma:generate": "prisma generate",
    "prisma:migrate:dev": "prisma migrate dev",
    "prisma:migrate:deploy": "prisma migrate deploy",
    "prisma:seed": "ts-node prisma/seed.ts",
    "test": "jest",
    "test:cov": "jest --coverage",
    "lint": "eslint \"src/**/*.ts\""
  },
  "dependencies": {
    "@nestjs/common": "^10.4.0",
    "@nestjs/config": "^3.2.0",
    "@nestjs/core": "^10.4.0",
    "@nestjs/mongoose": "^10.0.0",
    "@nestjs/platform-express": "^10.4.0",
    "@nestjs/schedule": "^4.1.0",
    "@nestjs/swagger": "^7.4.0",
    "@nestjs/throttler": "^6.0.0",
    "@prisma/client": "^5.20.0",
    "bcrypt": "^5.1.1",
    "class-transformer": "^0.5.1",
    "class-validator": "^0.14.1",
    "helmet": "^7.1.0",
    "mongoose": "^8.6.0",
    "paseto": "^3.1.4",
    "reflect-metadata": "^0.2.2",
    "rxjs": "^7.8.1"
  },
  "devDependencies": {
    "@nestjs/cli": "^10.4.5",
    "@nestjs/testing": "^10.4.0",
    "@types/bcrypt": "^5.0.2",
    "@types/express": "^4.17.21",
    "@types/jest": "^29.5.12",
    "@types/node": "^20.14.0",
    "@types/supertest": "^6.0.2",
    "jest": "^29.7.0",
    "prisma": "^5.20.0",
    "supertest": "^7.0.0",
    "ts-jest": "^29.2.5",
    "ts-node": "^10.9.2",
    "typescript": "^5.5.4"
  }
}
```

**`apps/backend/prisma/schema.prisma`**
```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum Role {
  ADMIN
  STAFF
}

enum ClientStatus {
  ACTIVE
  PAUSED
  ARCHIVED
}

enum ProjectStatus {
  PLANNING
  ACTIVE
  ON_HOLD
  COMPLETED
}

enum TaskStatus {
  TODO
  IN_PROGRESS
  REVIEW
  DONE
}

enum Priority {
  LOW
  MEDIUM
  HIGH
}

enum InvoiceStatus {
  DRAFT
  SENT
  PAID
  OVERDUE
}

model User {
  id                  String    @id @default(uuid())
  email               String    @unique
  passwordHash        String    @map("password_hash")
  name                String
  role                Role      @default(STAFF)
  failedLoginAttempts Int       @default(0) @map("failed_login_attempts")
  lockedUntil         DateTime? @map("locked_until")
  createdAt           DateTime  @default(now()) @map("created_at")
  updatedAt           DateTime  @updatedAt @map("updated_at")

  refreshTokens    RefreshToken[]
  assignedProjects ProjectAssignee[]
  assignedTasks    Task[]            @relation("TaskAssignee")

  @@map("users")
}

model RefreshToken {
  id           String   @id @default(uuid())
  userId       String   @map("user_id")
  tokenHash    String   @map("token_hash")
  deviceLabel  String?  @map("device_label")
  expiresAt    DateTime @map("expires_at")
  revoked      Boolean  @default(false)
  createdAt    DateTime @default(now()) @map("created_at")

  user User @relation(fields: [userId], references: [id])

  @@index([userId])
  @@map("refresh_tokens")
}

model RevokedAccessToken {
  jti       String   @id
  expiresAt DateTime @map("expires_at")

  @@map("revoked_access_tokens")
}

model Client {
  id        String       @id @default(uuid())
  name      String
  company   String?
  email     String
  phone     String?
  status    ClientStatus @default(ACTIVE)
  notes     String?
  createdAt DateTime     @default(now()) @map("created_at")
  updatedAt DateTime     @updatedAt @map("updated_at")

  projects Project[]
  invoices Invoice[]

  @@index([status])
  @@map("clients")
}

model Project {
  id          String        @id @default(uuid())
  clientId    String        @map("client_id")
  name        String
  description String?
  status      ProjectStatus @default(PLANNING)
  startDate   DateTime?     @map("start_date")
  dueDate     DateTime?     @map("due_date")
  createdAt   DateTime      @default(now()) @map("created_at")
  updatedAt   DateTime      @updatedAt @map("updated_at")

  client    Client            @relation(fields: [clientId], references: [id])
  tasks     Task[]
  assignees ProjectAssignee[]
  invoices  Invoice[]

  @@index([clientId])
  @@map("projects")
}

model ProjectAssignee {
  projectId String @map("project_id")
  userId    String @map("user_id")

  project Project @relation(fields: [projectId], references: [id])
  user    User    @relation(fields: [userId], references: [id])

  @@id([projectId, userId])
  @@map("project_assignees")
}

model Task {
  id              String     @id @default(uuid())
  projectId       String     @map("project_id")
  title           String
  description     String?
  status          TaskStatus @default(TODO)
  priority        Priority   @default(MEDIUM)
  assigneeId      String?    @map("assignee_id")
  dueDate         DateTime?  @map("due_date")
  notifiedOverdue Boolean    @default(false) @map("notified_overdue")
  createdAt       DateTime   @default(now()) @map("created_at")
  updatedAt       DateTime   @updatedAt @map("updated_at")

  project  Project @relation(fields: [projectId], references: [id])
  assignee User?   @relation("TaskAssignee", fields: [assigneeId], references: [id])

  @@index([projectId])
  @@index([status])
  @@map("tasks")
}

model Invoice {
  id              String        @id @default(uuid())
  invoiceNumber   String        @unique @map("invoice_number")
  clientId        String        @map("client_id")
  projectId       String?       @map("project_id")
  status          InvoiceStatus @default(DRAFT)
  subtotal        Decimal       @db.Decimal(12, 2)
  tax             Decimal       @db.Decimal(12, 2) @default(0)
  total           Decimal       @db.Decimal(12, 2)
  dueDate         DateTime      @map("due_date")
  notifiedOverdue Boolean       @default(false) @map("notified_overdue")
  createdAt       DateTime      @default(now()) @map("created_at")
  updatedAt       DateTime      @updatedAt @map("updated_at")

  client    Client            @relation(fields: [clientId], references: [id])
  project   Project?          @relation(fields: [projectId], references: [id])
  lineItems InvoiceLineItem[]

  @@index([clientId])
  @@index([status])
  @@index([dueDate])
  @@map("invoices")
}

model InvoiceLineItem {
  id          String  @id @default(uuid())
  invoiceId   String  @map("invoice_id")
  description String
  quantity    Int
  unitPrice   Decimal @db.Decimal(12, 2) @map("unit_price")

  invoice Invoice @relation(fields: [invoiceId], references: [id])

  @@map("invoice_line_items")
}
```

**`apps/backend/prisma/seed.ts`**
```typescript
import { PrismaClient, Role, ClientStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

/**
 * Seed script — safe for DEV/UAT only.
 * Never run against PROD (guarded in CI pipeline; not invoked on prod deploy step).
 */
async function main() {
  const adminPasswordHash = await bcrypt.hash('Admin123!', 12);
  const staffPasswordHash = await bcrypt.hash('Staff123!', 12);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@clientops.dev' },
    update: {},
    create: {
      email: 'admin@clientops.dev',
      passwordHash: adminPasswordHash,
      name: 'Ada Admin',
      role: Role.ADMIN,
    },
  });

  const staff = await prisma.user.upsert({
    where: { email: 'staff@clientops.dev' },
    update: {},
    create: {
      email: 'staff@clientops.dev',
      passwordHash: staffPasswordHash,
      name: 'Sam Staff',
      role: Role.STAFF,
    },
  });

  const client = await prisma.client.create({
    data: {
      name: 'Acme Corp',
      company: 'Acme Corporation',
      email: 'contact@acme.example.com',
      status: ClientStatus.ACTIVE,
      notes: 'Seeded demo client for DEV/UAT.',
    },
  });

  const project = await prisma.project.create({
    data: {
      clientId: client.id,
      name: 'Website Revamp',
      description: 'Rebuild marketing site on Next.js',
      assignees: { create: [{ userId: staff.id }] },
    },
  });

  await prisma.task.createMany({
    data: [
      { projectId: project.id, title: 'Set up Next.js scaffold', assigneeId: staff.id },
      { projectId: project.id, title: 'Design homepage wireframe', assigneeId: staff.id },
      { projectId: project.id, title: 'Integrate CMS', assigneeId: staff.id },
    ],
  });

  console.log('Seed complete:', { admin: admin.email, staff: staff.email, client: client.name });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
```

**`apps/backend/scripts/generate-paseto-keys.js`**
```javascript
#!/usr/bin/env node
/**
 * Generates a fresh Ed25519 keypair for PASETO v4.public signing.
 * Run once per environment (DEV / UAT / PROD each get their OWN keypair —
 * never reuse a keypair across environments).
 *
 * Usage:
 *   node scripts/generate-paseto-keys.js
 *
 * Copy the printed values into that environment's secret store
 * (GitHub Environment secrets / Doppler / AWS Secrets Manager, etc.)
 * as PASETO_PRIVATE_KEY and PASETO_PUBLIC_KEY.
 */
const { generateKeyPairSync } = require('crypto');

const { publicKey, privateKey } = generateKeyPairSync('ed25519');

const privatePem = privateKey.export({ type: 'pkcs8', format: 'pem' });
const publicPem = publicKey.export({ type: 'spki', format: 'pem' });

console.log('PASETO_PRIVATE_KEY=' + Buffer.from(privatePem).toString('base64'));
console.log('PASETO_PUBLIC_KEY=' + Buffer.from(publicPem).toString('base64'));
console.log(
  '\n⚠️  Store the private key only in your backend secret manager. Never commit it, never send it to the frontend.',
);
```

**`apps/backend/src/activity-log/activity-log.module.ts`**
```typescript
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ActivityLog, ActivityLogSchema } from './activity-log.schema';
import { ActivityLogService } from './activity-log.service';

@Module({
  imports: [MongooseModule.forFeature([{ name: ActivityLog.name, schema: ActivityLogSchema }])],
  providers: [ActivityLogService],
  exports: [ActivityLogService],
})
export class ActivityLogModule {}
```

**`apps/backend/src/activity-log/activity-log.schema.ts`**
```typescript
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type ActivityLogDocument = ActivityLog & Document;

@Schema({ collection: 'activity_logs' })
export class ActivityLog {
  @Prop({ required: true, index: true })
  actorId: string;

  @Prop({ required: true })
  actorName: string;

  @Prop({ required: true, enum: ['CREATE', 'UPDATE', 'DELETE'] })
  action: string;

  @Prop({ required: true, enum: ['CLIENT', 'PROJECT', 'TASK', 'INVOICE'], index: true })
  entityType: string;

  @Prop({ required: true, index: true })
  entityId: string;

  @Prop({ type: Object, default: null })
  before: Record<string, unknown> | null;

  @Prop({ type: Object, default: null })
  after: Record<string, unknown> | null;

  @Prop({ default: Date.now, index: true })
  timestamp: Date;
}

export const ActivityLogSchema = SchemaFactory.createForClass(ActivityLog);
```

**`apps/backend/src/activity-log/activity-log.service.ts`**
```typescript
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ActivityLog, ActivityLogDocument } from './activity-log.schema';

@Injectable()
export class ActivityLogService {
  constructor(
    @InjectModel(ActivityLog.name) private readonly model: Model<ActivityLogDocument>,
  ) {}

  async record(entry: {
    actorId: string;
    actorName: string;
    action: 'CREATE' | 'UPDATE' | 'DELETE';
    entityType: 'CLIENT' | 'PROJECT' | 'TASK' | 'INVOICE';
    entityId: string;
    before?: Record<string, unknown> | null;
    after?: Record<string, unknown> | null;
  }) {
    return this.model.create({ ...entry, timestamp: new Date() });
  }

  async findForEntity(entityType: string, entityId: string, page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      this.model
        .find({ entityType, entityId })
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      this.model.countDocuments({ entityType, entityId }),
    ]);
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findRecent(limit = 10) {
    return this.model.find().sort({ timestamp: -1 }).limit(limit).lean();
  }
}
```

**`apps/backend/src/app.module.ts`**
```typescript
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { ThrottlerModule } from '@nestjs/throttler';
import { ScheduleModule } from '@nestjs/schedule';
import { validateEnv } from './config/env.validation';
import { AuthModule } from './auth/auth.module';
import { ClientsModule } from './clients/clients.module';
import { ActivityLogModule } from './activity-log/activity-log.module';
import { HealthModule } from './health/health.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    MongooseModule.forRootAsync({
      useFactory: () => ({ uri: process.env.MONGO_URI }),
    }),
    ThrottlerModule.forRoot([
      {
        ttl: Number(process.env.RATE_LIMIT_TTL ?? 60) * 1000,
        limit: Number(process.env.RATE_LIMIT_MAX ?? 100),
      },
    ]),
    ScheduleModule.forRoot(),
    AuthModule,
    ClientsModule,
    ActivityLogModule,
    HealthModule,
  ],
})
export class AppModule {}
```

**`apps/backend/src/auth/auth.controller.ts`**
```typescript
import { Body, Controller, Post, Req, Res, HttpCode, HttpStatus } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Request, Response } from 'express';
import { ApiTags } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { LoginDto, RefreshDto } from './dto/login.dto';

const REFRESH_COOKIE_NAME = 'refresh_token';
const COOKIE_OPTS = {
  httpOnly: true,
  secure: true,
  sameSite: 'strict' as const,
  path: '/api/v1/auth',
};

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @Throttle({ default: { limit: 5, ttl: 60_000 } }) // 5 req/min on login specifically
  @HttpCode(HttpStatus.OK)
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response) {
    const result = await this.authService.login(dto.email, dto.password, dto.deviceLabel);
    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, {
      ...COOKIE_OPTS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    return { success: true, data: { accessToken: result.accessToken, user: result.user } };
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
    const result = await this.authService.refresh(rawRefreshToken);
    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, {
      ...COOKIE_OPTS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    return { success: true, data: { accessToken: result.accessToken } };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
    if (rawRefreshToken) {
      await this.authService.logout(rawRefreshToken);
    }
    res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/v1/auth' });
    return { success: true, data: null };
  }
}
```

**`apps/backend/src/auth/auth.module.ts`**
```typescript
import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { PasetoService } from './paseto.service';
import { PrismaService } from '../config/prisma.service';

@Module({
  controllers: [AuthController],
  providers: [AuthService, PasetoService, PrismaService],
  exports: [PasetoService],
})
export class AuthModule {}
```

**`apps/backend/src/auth/auth.service.ts`**
```typescript
import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'crypto';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../config/prisma.service';
import { PasetoService } from './paseto.service';

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

@Injectable()
export class AuthService {
  private readonly refreshExpiryMs: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly paseto: PasetoService,
    private readonly config: ConfigService,
  ) {
    this.refreshExpiryMs = this.parseExpiryMs(
      this.config.get<string>('REFRESH_TOKEN_EXPIRY', '7d'),
    );
  }

  private parseExpiryMs(expr: string): number {
    const match = /^(\d+)([smhd])$/.exec(expr);
    if (!match) return 7 * 24 * 60 * 60 * 1000;
    const value = Number(match[1]);
    const unit = match[2];
    const multipliers: Record<string, number> = {
      s: 1000,
      m: 60000,
      h: 3600000,
      d: 86400000,
    };
    return value * multipliers[unit];
  }

  private hashOpaqueToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  async login(email: string, password: string, deviceLabel?: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) throw new UnauthorizedException('Invalid credentials');

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new ForbiddenException(
        'Account temporarily locked due to repeated failed login attempts. Try again later.',
      );
    }

    const passwordValid = await bcrypt.compare(password, user.passwordHash);
    if (!passwordValid) {
      const attempts = user.failedLoginAttempts + 1;
      const shouldLock = attempts >= MAX_FAILED_ATTEMPTS;
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: shouldLock ? 0 : attempts,
          lockedUntil: shouldLock
            ? new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000)
            : null,
        },
      });
      throw new UnauthorizedException('Invalid credentials');
    }

    // Reset failure counter on successful login
    await this.prisma.user.update({
      where: { id: user.id },
      data: { failedLoginAttempts: 0, lockedUntil: null },
    });

    const { token: accessToken } = await this.paseto.signAccessToken(
      user.id,
      user.role,
    );
    const refreshToken = randomBytes(48).toString('hex');

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: this.hashOpaqueToken(refreshToken),
        deviceLabel: deviceLabel ?? 'unknown-device',
        expiresAt: new Date(Date.now() + this.refreshExpiryMs),
      },
    });

    return {
      accessToken,
      refreshToken,
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
    };
  }

  async refresh(rawRefreshToken: string) {
    const tokenHash = this.hashOpaqueToken(rawRefreshToken);
    const stored = await this.prisma.refreshToken.findFirst({
      where: { tokenHash, revoked: false, expiresAt: { gt: new Date() } },
      include: { user: true },
    });
    if (!stored) throw new UnauthorizedException('Invalid or expired refresh token');

    // Rotation: revoke the used token, issue a brand new one
    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revoked: true },
    });

    const newRefreshToken = randomBytes(48).toString('hex');
    await this.prisma.refreshToken.create({
      data: {
        userId: stored.userId,
        tokenHash: this.hashOpaqueToken(newRefreshToken),
        deviceLabel: stored.deviceLabel,
        expiresAt: new Date(Date.now() + this.refreshExpiryMs),
      },
    });

    const { token: accessToken } = await this.paseto.signAccessToken(
      stored.user.id,
      stored.user.role,
    );

    return { accessToken, refreshToken: newRefreshToken };
  }

  async logout(rawRefreshToken: string, accessTokenJti?: string, accessExpiresAt?: Date) {
    const tokenHash = this.hashOpaqueToken(rawRefreshToken);
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash },
      data: { revoked: true },
    });

    if (accessTokenJti && accessExpiresAt) {
      // Denylist the still-valid access token so it can't be used post-logout
      await this.prisma.revokedAccessToken.create({
        data: { jti: accessTokenJti, expiresAt: accessExpiresAt },
      });
    }
  }
}
```

**`apps/backend/src/auth/dto/login.dto.ts`**
```typescript
import { IsEmail, IsNotEmpty, IsOptional, IsString, MinLength } from 'class-validator';

export class LoginDto {
  @IsEmail()
  email: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(8)
  password: string;

  @IsOptional()
  @IsString()
  deviceLabel?: string;
}

export class RefreshDto {
  @IsString()
  @IsNotEmpty()
  refreshToken: string;
}
```

**`apps/backend/src/auth/paseto.service.ts`**
```typescript
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as paseto from 'paseto';
import { randomUUID } from 'crypto';

const { V4 } = paseto;

export interface AccessTokenPayload {
  sub: string; // user id
  role: 'ADMIN' | 'STAFF';
  jti: string; // unique token id, checked against denylist on logout
  iat?: string;
  exp?: string;
}

/**
 * Wraps the `paseto` library to issue and verify PASETO v4.public tokens.
 *
 * Why PASETO v4.public instead of JWT/HS256/RS256:
 * - No `alg` header to attack (no "alg: none" bypass, no HS/RS confusion attack)
 * - Versioned, purpose-built format — v4.public uses Ed25519 signatures with no
 *   configurable algorithm negotiation, which is where most JWT libraries get
 *   exploited in the wild.
 * - Footer supports a key-id (kid) claim for clean key rotation without a
 *   breaking change to already-issued tokens.
 */
@Injectable()
export class PasetoService {
  private readonly privateKeyPem: string;
  private readonly publicKeyPem: string;
  private readonly keyId: string;
  private readonly accessExpirySeconds: number;

  constructor(private readonly config: ConfigService) {
    this.privateKeyPem = Buffer.from(
      this.config.getOrThrow<string>('PASETO_PRIVATE_KEY'),
      'base64',
    ).toString('utf-8');
    this.publicKeyPem = Buffer.from(
      this.config.getOrThrow<string>('PASETO_PUBLIC_KEY'),
      'base64',
    ).toString('utf-8');
    this.keyId = this.config.get<string>('PASETO_KEY_ID', 'v1');
    this.accessExpirySeconds = this.parseExpiry(
      this.config.get<string>('PASETO_ACCESS_EXPIRY', '15m'),
    );
  }

  private parseExpiry(expr: string): number {
    const match = /^(\d+)([smhd])$/.exec(expr);
    if (!match) return 900; // default 15 min
    const value = Number(match[1]);
    const unit = match[2];
    const multipliers: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 };
    return value * multipliers[unit];
  }

  /**
   * Issues a signed PASETO v4.public access token.
   */
  async signAccessToken(userId: string, role: 'ADMIN' | 'STAFF'): Promise<{ token: string; jti: string }> {
    const jti = randomUUID();
    const key = await V4.bkFromPEM(this.privateKeyPem).catch(() => this.privateKeyPem);

    const token = await V4.sign(
      { sub: userId, role, jti },
      this.privateKeyPem,
      {
        expiresIn: `${this.accessExpirySeconds}s`,
        footer: JSON.stringify({ kid: this.keyId }),
      },
    );

    return { token, jti };
  }

  /**
   * Verifies a PASETO v4.public token's signature and expiry.
   * Throws UnauthorizedException on any failure — never leaks the underlying
   * crypto error to the caller.
   */
  async verifyAccessToken(token: string): Promise<AccessTokenPayload> {
    try {
      const payload = (await V4.verify(token, this.publicKeyPem, {
        complete: false,
      })) as unknown as AccessTokenPayload;
      return payload;
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }
  }
}
```

**`apps/backend/src/clients/clients.controller.ts`**
```typescript
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ClientsService } from './clients.service';
import { CreateClientDto, ListClientsQueryDto, UpdateClientDto } from './dto/client.dto';
import { PasetoAuthGuard } from '../common/guards/paseto-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser, RequestUser } from '../common/decorators/current-user.decorator';

@ApiTags('clients')
@ApiBearerAuth()
@UseGuards(PasetoAuthGuard, RolesGuard)
@Controller('clients')
export class ClientsController {
  constructor(private readonly clientsService: ClientsService) {}

  @Get()
  findAll(@Query() query: ListClientsQueryDto) {
    return this.clientsService.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.clientsService.findOne(id);
  }

  @Get(':id/activity')
  findActivity(
    @Param('id') id: string,
    @Query('page') page = '1',
    @Query('limit') limit = '20',
  ) {
    return this.clientsService.findActivity(id, Number(page), Number(limit));
  }

  @Post()
  @Roles('ADMIN')
  create(@Body() dto: CreateClientDto, @CurrentUser() user: RequestUser) {
    return this.clientsService.create(dto, user);
  }

  @Patch(':id')
  @Roles('ADMIN')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateClientDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.clientsService.update(id, dto, user);
  }

  @Delete(':id')
  @Roles('ADMIN')
  archive(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.clientsService.archive(id, user);
  }
}
```

**`apps/backend/src/clients/clients.module.ts`**
```typescript
import { Module } from '@nestjs/common';
import { ClientsController } from './clients.controller';
import { ClientsService } from './clients.service';
import { PrismaService } from '../config/prisma.service';
import { ActivityLogModule } from '../activity-log/activity-log.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [ActivityLogModule, AuthModule],
  controllers: [ClientsController],
  providers: [ClientsService, PrismaService],
})
export class ClientsModule {}
```

**`apps/backend/src/clients/clients.service.ts`**
```typescript
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../config/prisma.service';
import { ActivityLogService } from '../activity-log/activity-log.service';
import { CreateClientDto, ListClientsQueryDto, UpdateClientDto } from './dto/client.dto';
import { RequestUser } from '../common/decorators/current-user.decorator';

const MAX_LIMIT = 100;
const DEFAULT_LIMIT = 20;

@Injectable()
export class ClientsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activityLog: ActivityLogService,
  ) {}

  async findAll(query: ListClientsQueryDto) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(MAX_LIMIT, Number(query.limit) || DEFAULT_LIMIT);
    const skip = (page - 1) * limit;

    const where: any = {};
    if (query.status) where.status = query.status;
    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { company: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const sortBy = ['name', 'createdAt', 'updatedAt'].includes(query.sortBy ?? '')
      ? query.sortBy!
      : 'createdAt';
    const sortDir = query.sortDir === 'asc' ? 'asc' : 'desc';

    const [items, total] = await Promise.all([
      this.prisma.client.findMany({
        where,
        orderBy: { [sortBy]: sortDir },
        skip,
        take: limit,
      }),
      this.prisma.client.count({ where }),
    ]);

    return {
      success: true,
      data: items,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: string) {
    const client = await this.prisma.client.findUnique({
      where: { id },
      include: { projects: true, invoices: true },
    });
    if (!client) throw new NotFoundException('Client not found');
    return { success: true, data: client };
  }

  async create(dto: CreateClientDto, actor: RequestUser & { name?: string }) {
    const client = await this.prisma.client.create({ data: dto as any });

    await this.activityLog.record({
      actorId: actor.id,
      actorName: actor.name ?? actor.id,
      action: 'CREATE',
      entityType: 'CLIENT',
      entityId: client.id,
      before: null,
      after: client as any,
    });

    return { success: true, data: client };
  }

  async update(id: string, dto: UpdateClientDto, actor: RequestUser & { name?: string }) {
    const before = await this.prisma.client.findUnique({ where: { id } });
    if (!before) throw new NotFoundException('Client not found');

    const after = await this.prisma.client.update({ where: { id }, data: dto as any });

    await this.activityLog.record({
      actorId: actor.id,
      actorName: actor.name ?? actor.id,
      action: 'UPDATE',
      entityType: 'CLIENT',
      entityId: id,
      before: before as any,
      after: after as any,
    });

    return { success: true, data: after };
  }

  async archive(id: string, actor: RequestUser & { name?: string }) {
    const before = await this.prisma.client.findUnique({ where: { id } });
    if (!before) throw new NotFoundException('Client not found');

    const after = await this.prisma.client.update({
      where: { id },
      data: { status: 'ARCHIVED' },
    });

    await this.activityLog.record({
      actorId: actor.id,
      actorName: actor.name ?? actor.id,
      action: 'DELETE',
      entityType: 'CLIENT',
      entityId: id,
      before: before as any,
      after: after as any,
    });

    return { success: true, data: after };
  }

  async findActivity(id: string, page: number, limit: number) {
    return this.activityLog.findForEntity('CLIENT', id, page, limit);
  }
}
```

**`apps/backend/src/clients/dto/client.dto.ts`**
```typescript
import { IsEmail, IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export enum ClientStatusDto {
  ACTIVE = 'ACTIVE',
  PAUSED = 'PAUSED',
  ARCHIVED = 'ARCHIVED',
}

export class CreateClientDto {
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  company?: string;

  @IsEmail()
  email: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string;

  @IsOptional()
  @IsEnum(ClientStatusDto)
  status?: ClientStatusDto;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

export class UpdateClientDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  company?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string;

  @IsOptional()
  @IsEnum(ClientStatusDto)
  status?: ClientStatusDto;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

export class ListClientsQueryDto {
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsEnum(ClientStatusDto)
  status?: ClientStatusDto;

  @IsOptional()
  @IsString()
  sortBy?: string;

  @IsOptional()
  @IsString()
  sortDir?: 'asc' | 'desc';

  @IsOptional()
  page?: number;

  @IsOptional()
  limit?: number;
}
```

**`apps/backend/src/common/decorators/current-user.decorator.ts`**
```typescript
import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export interface RequestUser {
  id: string;
  role: 'ADMIN' | 'STAFF';
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): RequestUser => {
    const request = ctx.switchToHttp().getRequest();
    return request.user;
  },
);
```

**`apps/backend/src/common/decorators/roles.decorator.ts`**
```typescript
import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: Array<'ADMIN' | 'STAFF'>) => SetMetadata(ROLES_KEY, roles);
```

**`apps/backend/src/common/filters/http-exception.filter.ts`**
```typescript
import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionFilter');

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    const isHttp = exception instanceof HttpException;
    const status = isHttp ? (exception as HttpException).getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const exceptionResponse = isHttp ? (exception as HttpException).getResponse() : null;

    const message = isHttp
      ? typeof exceptionResponse === 'string'
        ? exceptionResponse
        : (exceptionResponse as any)?.message ?? 'Unexpected error'
      : 'Internal server error';

    if (!isHttp) {
      // Never leak stack traces to the client; log full detail server-side only.
      this.logger.error(exception instanceof Error ? exception.stack : exception);
    }

    response.status(status).json({
      success: false,
      error: {
        code: isHttp ? (exception as HttpException).name : 'INTERNAL_ERROR',
        message,
        details: Array.isArray((exceptionResponse as any)?.message)
          ? (exceptionResponse as any).message
          : [],
      },
    });
  }
}
```

**`apps/backend/src/common/guards/paseto-auth.guard.ts`**
```typescript
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { PasetoService } from '../../auth/paseto.service';
import { PrismaService } from '../../config/prisma.service';

@Injectable()
export class PasetoAuthGuard implements CanActivate {
  constructor(
    private readonly paseto: PasetoService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader: string | undefined = request.headers['authorization'];

    if (!authHeader?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing bearer token');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    const payload = await this.paseto.verifyAccessToken(token);

    const denylisted = await this.prisma.revokedAccessToken.findUnique({
      where: { jti: payload.jti },
    });
    if (denylisted) {
      throw new UnauthorizedException('Token has been revoked');
    }

    request.user = { id: payload.sub, role: payload.role };
    return true;
  }
}
```

**`apps/backend/src/common/guards/roles.guard.ts`**
```typescript
import { CanActivate, ExecutionContext, Injectable, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../decorators/roles.decorator';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles || requiredRoles.length === 0) return true;

    const { user } = context.switchToHttp().getRequest();
    if (!user || !requiredRoles.includes(user.role)) {
      throw new ForbiddenException('Insufficient role for this action');
    }
    return true;
  }
}
```

**`apps/backend/src/config/env.validation.ts`**
```typescript
import { plainToInstance } from 'class-transformer';
import { IsEnum, IsNotEmpty, IsNumberString, IsOptional, IsString, validateSync } from 'class-validator';

enum NodeEnv {
  Development = 'development',
  Uat = 'uat',
  Production = 'production',
  Test = 'test',
}

class EnvironmentVariables {
  @IsEnum(NodeEnv)
  NODE_ENV: NodeEnv;

  @IsString()
  @IsNotEmpty()
  DATABASE_URL: string;

  @IsString()
  @IsNotEmpty()
  MONGO_URI: string;

  @IsString()
  @IsNotEmpty()
  PASETO_PRIVATE_KEY: string;

  @IsString()
  @IsNotEmpty()
  PASETO_PUBLIC_KEY: string;

  @IsOptional()
  @IsString()
  PASETO_KEY_ID?: string;

  @IsOptional()
  @IsString()
  PASETO_ACCESS_EXPIRY?: string;

  @IsOptional()
  @IsString()
  REFRESH_TOKEN_EXPIRY?: string;

  @IsString()
  @IsNotEmpty()
  CORS_ORIGIN: string;

  @IsOptional()
  @IsString()
  DISCORD_WEBHOOK_URL?: string;

  @IsOptional()
  @IsNumberString()
  PORT?: string;
}

export function validateEnv(config: Record<string, unknown>) {
  const validated = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });
  const errors = validateSync(validated, { skipMissingProperties: false });

  if (errors.length > 0) {
    throw new Error(
      `Invalid environment configuration:\n${errors
        .map((e) => Object.values(e.constraints ?? {}).join(', '))
        .join('\n')}`,
    );
  }
  return validated;
}
```

**`apps/backend/src/config/prisma.service.ts`**
```typescript
import { INestApplication, Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }

  async enableShutdownHooks(app: INestApplication) {
    process.on('beforeExit', async () => {
      await app.close();
    });
  }
}
```

**`apps/backend/src/health/health.controller.ts`**
```typescript
import { Controller, Get } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection } from 'mongoose';
import { PrismaService } from '../config/prisma.service';

@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    @InjectConnection() private readonly mongoConnection: Connection,
  ) {}

  @Get()
  async check() {
    let postgres = 'down';
    let mongo = 'down';

    try {
      await this.prisma.$queryRaw`SELECT 1`;
      postgres = 'up';
    } catch {
      postgres = 'down';
    }

    mongo = this.mongoConnection.readyState === 1 ? 'up' : 'down';

    const healthy = postgres === 'up' && mongo === 'up';

    return {
      status: healthy ? 'ok' : 'degraded',
      postgres,
      mongo,
      timestamp: new Date().toISOString(),
    };
  }
}
```

**`apps/backend/src/health/health.module.ts`**
```typescript
import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';
import { PrismaService } from '../config/prisma.service';

@Module({
  controllers: [HealthController],
  providers: [PrismaService],
})
export class HealthModule {}
```

**`apps/backend/src/main.ts`**
```typescript
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import helmet from 'helmet';
import * as cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/http-exception.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.use(helmet());
  app.use(cookieParser());

  app.enableCors({
    origin: process.env.CORS_ORIGIN,
    credentials: true,
  });

  app.setGlobalPrefix('api/v1');

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.useGlobalFilters(new AllExceptionsFilter());

  if (process.env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('Client Ops Dashboard API')
      .setDescription('Internal CRM / project management API')
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document);
  }

  const port = process.env.PORT ?? 4000;
  await app.listen(port);
  // eslint-disable-next-line no-console
  console.log(`Client Ops backend listening on port ${port} [${process.env.NODE_ENV}]`);
}

bootstrap();
```

**`apps/backend/tsconfig.json`**
```json
{
  "compilerOptions": {
    "module": "commonjs",
    "declaration": true,
    "removeComments": true,
    "emitDecoratorMetadata": true,
    "experimentalDecorators": true,
    "allowSyntheticDefaultImports": true,
    "target": "ES2021",
    "sourceMap": true,
    "outDir": "./dist",
    "baseUrl": "./",
    "incremental": true,
    "skipLibCheck": true,
    "strictNullChecks": true,
    "noImplicitAny": true,
    "strictBindCallApply": true,
    "forceConsistentCasingInFileNames": true,
    "noFallthroughCasesInSwitch": true
  }
}
```

### A.2 Frontend (Next.js App Router)

**`apps/frontend/app/(auth)/login/page.tsx`**
```tsx
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../../contexts/AuthContext';

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      router.push('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-8 shadow-sm"
      >
        <h1 className="mb-1 text-xl font-semibold">Client Ops Dashboard</h1>
        <p className="mb-6 text-sm text-slate-500">Sign in to your account</p>

        {error && (
          <div className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
        )}

        <label className="mb-1 block text-sm font-medium">Email</label>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mb-4 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
        />

        <label className="mb-1 block text-sm font-medium">Password</label>
        <input
          type="password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mb-6 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
        />

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {submitting ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </div>
  );
}
```

**`apps/frontend/app/(dashboard)/layout.tsx`**
```tsx
'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '../../contexts/AuthContext';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login');
    }
  }, [loading, user, router]);

  if (loading) return <div className="p-8 text-sm text-slate-500">Loading…</div>;
  if (!user) return null;

  return (
    <div className="flex min-h-screen">
      <aside className="w-56 shrink-0 border-r border-slate-200 bg-white p-4">
        <div className="mb-6 text-sm font-semibold">Client Ops</div>
        <nav className="space-y-1 text-sm">
          <Link href="/" className="block rounded-md px-3 py-2 hover:bg-slate-100">
            Dashboard
          </Link>
          <Link href="/clients" className="block rounded-md px-3 py-2 hover:bg-slate-100">
            Clients
          </Link>
          {user.role === 'ADMIN' && (
            <Link href="/settings/users" className="block rounded-md px-3 py-2 hover:bg-slate-100">
              Users
            </Link>
          )}
        </nav>
        <button
          onClick={() => logout().then(() => router.push('/login'))}
          className="mt-6 w-full rounded-md border border-slate-200 px-3 py-2 text-left text-sm hover:bg-slate-100"
        >
          Log out
        </button>
      </aside>
      <main className="flex-1 p-8">{children}</main>
    </div>
  );
}
```

**`apps/frontend/app/(dashboard)/page.tsx`**
```tsx
export default function DashboardHome() {
  return (
    <div>
      <h1 className="mb-4 text-lg font-semibold">Dashboard</h1>
      <p className="text-sm text-slate-500">
        Summary widgets (active clients, open tasks, overdue invoices, weekly task chart) render
        here — wired to <code>GET /dashboard/summary</code> and friends per the PRD.
      </p>
    </div>
  );
}
```

**`apps/frontend/app/globals.css`**
```css
@tailwind base;
@tailwind components;
@tailwind utilities;
```

**`apps/frontend/app/layout.tsx`**
```tsx
import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '../contexts/AuthContext';

export const metadata: Metadata = {
  title: 'Client Ops Dashboard',
  description: 'Internal CRM & project management tool',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-50 text-slate-900">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
```

**`apps/frontend/contexts/AuthContext.tsx`**
```tsx
'use client';

import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react';
import { apiClient, setAccessToken } from '../lib/api-client';

interface CurrentUser {
  id: string;
  email: string;
  name: string;
  role: 'ADMIN' | 'STAFF';
}

interface AuthContextValue {
  user: CurrentUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // On mount, attempt a silent refresh using the HTTP-only cookie so a page
    // reload doesn't force a re-login.
    apiClient
      .post<{ data: { accessToken: string } }>('/auth/refresh')
      .then((res) => {
        setAccessToken(res.data.accessToken);
      })
      .catch(() => {
        /* not logged in — fine, user will see the login page */
      })
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiClient.post<{ data: { accessToken: string; user: CurrentUser } }>(
      '/auth/login',
      { email, password, deviceLabel: navigator.userAgent },
    );
    setAccessToken(res.data.accessToken);
    setUser(res.data.user);
  }, []);

  const logout = useCallback(async () => {
    await apiClient.post('/auth/logout').catch(() => undefined);
    setAccessToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
```

**`apps/frontend/lib/api-client.ts`**
```typescript
const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:4000/api/v1';

/**
 * In-memory access token store — deliberately NOT persisted to
 * localStorage/sessionStorage, to keep the PASETO access token out of any
 * storage an XSS payload could read. The refresh token lives only in an
 * HTTP-only cookie set by the backend, invisible to JS entirely.
 */
let accessToken: string | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function getAccessToken() {
  return accessToken;
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  retry = true,
): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    credentials: 'include', // send the refresh_token HTTP-only cookie
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...options.headers,
    },
  });

  if (res.status === 401 && retry) {
    const refreshed = await tryRefresh();
    if (refreshed) {
      return request<T>(path, options, false);
    }
  }

  const body = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(body?.error?.message ?? `Request failed with status ${res.status}`);
  }
  return body as T;
}

async function tryRefresh(): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    });
    if (!res.ok) return false;
    const body = await res.json();
    setAccessToken(body?.data?.accessToken ?? null);
    return true;
  } catch {
    return false;
  }
}

export const apiClient = {
  get: <T>(path: string) => request<T>(path, { method: 'GET' }),
  post: <T>(path: string, data?: unknown) =>
    request<T>(path, { method: 'POST', body: data ? JSON.stringify(data) : undefined }),
  patch: <T>(path: string, data?: unknown) =>
    request<T>(path, { method: 'PATCH', body: data ? JSON.stringify(data) : undefined }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
};
```

**`apps/frontend/package.json`**
```json
{
  "name": "client-ops-frontend",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint"
  },
  "dependencies": {
    "@tanstack/react-query": "^5.56.0",
    "lucide-react": "^0.446.0",
    "next": "14.2.13",
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "react-hook-form": "^7.53.0",
    "zod": "^3.23.8"
  },
  "devDependencies": {
    "@types/node": "^20.14.0",
    "@types/react": "^18.3.5",
    "@types/react-dom": "^18.3.0",
    "autoprefixer": "^10.4.20",
    "eslint": "^8.57.0",
    "eslint-config-next": "14.2.13",
    "postcss": "^8.4.47",
    "tailwindcss": "^3.4.11",
    "typescript": "^5.5.4"
  }
}
```

### A.3 Docker Compose — Dev / UAT / Prod

**`docker-compose.yml`** (base — DEV defaults, hot reload)
```yaml
version: '3.9'
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: client_ops
      POSTGRES_PASSWORD: client_ops
      POSTGRES_DB: client_ops
    ports: ["5432:5432"]
    volumes: ["pgdata:/var/lib/postgresql/data"]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U client_ops"]
      interval: 5s
      timeout: 5s
      retries: 5

  mongo:
    image: mongo:7
    ports: ["27017:27017"]
    volumes: ["mongodata:/data/db"]
    healthcheck:
      test: ["CMD", "mongosh", "--eval", "db.adminCommand('ping')"]
      interval: 5s
      timeout: 5s
      retries: 5

  backend:
    build: ./apps/backend
    env_file: ./apps/backend/.env
    ports: ["4000:4000"]
    volumes: ["./apps/backend/src:/app/src"]
    depends_on:
      postgres: { condition: service_healthy }
      mongo: { condition: service_healthy }

  frontend:
    build: ./apps/frontend
    env_file: ./apps/frontend/.env
    ports: ["3000:3000"]
    volumes: ["./apps/frontend:/app"]
    depends_on: [backend]

volumes:
  pgdata:
  mongodata:
```

**`docker-compose.uat.yml`** (override — no hot reload, resource limits, managed DB URLs via env)
```yaml
version: '3.9'
services:
  backend:
    build: ./apps/backend
    volumes: []            # no source mount — run the built image as-is
    restart: always
    deploy:
      resources:
        limits: { cpus: '0.75', memory: 512M }
    environment:
      NODE_ENV: uat

  frontend:
    build: ./apps/frontend
    volumes: []
    restart: always
    deploy:
      resources:
        limits: { cpus: '0.5', memory: 384M }
    environment:
      NODE_ENV: uat

  # postgres/mongo omitted — UAT points at managed Postgres/Atlas via DATABASE_URL/MONGO_URI secrets
```

**`docker-compose.prod.yml`** (override — same shape as UAT, higher limits, no debug ports exposed)
```yaml
version: '3.9'
services:
  backend:
    volumes: []
    restart: always
    deploy:
      resources:
        limits: { cpus: '1.5', memory: 1024M }
      update_config:
        order: start-first        # blue-green: new container starts, passes healthcheck, then old is stopped
        failure_action: rollback
    environment:
      NODE_ENV: production
    ports: []                     # not exposed directly — only the reverse proxy talks to it

  frontend:
    volumes: []
    restart: always
    deploy:
      resources:
        limits: { cpus: '1', memory: 768M }
      update_config:
        order: start-first
        failure_action: rollback
    environment:
      NODE_ENV: production
    ports: []

  reverse-proxy:
    image: traefik:v3.1
    command:
      - "--providers.docker=true"
      - "--entrypoints.web.address=:80"
      - "--entrypoints.websecure.address=:443"
      - "--certificatesresolvers.le.acme.httpchallenge=true"
      - "--certificatesresolvers.le.acme.email=ops@example.com"
      - "--certificatesresolvers.le.acme.storage=/letsencrypt/acme.json"
    ports: ["80:80", "443:443"]
    volumes:
      - "/var/run/docker.sock:/var/run/docker.sock:ro"
      - "letsencrypt:/letsencrypt"

volumes:
  letsencrypt:
```

---

### A.4 CI/CD Pipeline — GitHub Actions

**`.github/workflows/ci-cd.yml`**
```yaml
name: CI/CD

on:
  push:
    branches: [develop, "release/**"]
    tags: ["v*.*.*", "v*.*.*-rc*"]
  pull_request:
    branches: [develop]

jobs:
  lint-test:
    runs-on: ubuntu-latest
    strategy:
      matrix:
        app: [backend, frontend]
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: npm, cache-dependency-path: apps/${{ matrix.app }}/package-lock.json }
      - run: npm ci
        working-directory: apps/${{ matrix.app }}
      - run: npm run lint
        working-directory: apps/${{ matrix.app }}
      - run: npx tsc --noEmit
        working-directory: apps/${{ matrix.app }}
      - run: npm test -- --ci --coverage
        working-directory: apps/${{ matrix.app }}

  integration-test:
    runs-on: ubuntu-latest
    needs: lint-test
    services:
      postgres:
        image: postgres:16-alpine
        env: { POSTGRES_USER: test, POSTGRES_PASSWORD: test, POSTGRES_DB: test }
        ports: ["5432:5432"]
        options: >-
          --health-cmd "pg_isready -U test" --health-interval 5s --health-timeout 5s --health-retries 5
      mongo:
        image: mongo:7
        ports: ["27017:27017"]
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20 }
      - run: npm ci
        working-directory: apps/backend
      - run: npx prisma migrate deploy
        working-directory: apps/backend
        env:
          DATABASE_URL: postgresql://test:test@localhost:5432/test
      - run: npm run test:e2e
        working-directory: apps/backend
        env:
          DATABASE_URL: postgresql://test:test@localhost:5432/test
          MONGO_URI: mongodb://localhost:27017/test

  build-image:
    runs-on: ubuntu-latest
    needs: integration-test
    strategy:
      matrix:
        app: [backend, frontend]
    steps:
      - uses: actions/checkout@v4
      - uses: docker/login-action@v3
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
      - uses: docker/build-push-action@v6
        with:
          context: apps/${{ matrix.app }}
          push: true
          tags: ghcr.io/${{ github.repository }}/${{ matrix.app }}:${{ github.sha }}

  deploy-dev:
    if: github.ref == 'refs/heads/develop'
    needs: build-image
    runs-on: ubuntu-latest
    environment: dev
    steps:
      - uses: appleboy/ssh-action@v1
        with:
          host: ${{ secrets.DEV_HOST }}
          username: deploy
          key: ${{ secrets.DEPLOY_SSH_KEY }}
          script: |
            cd /srv/client-ops
            export IMAGE_TAG=${{ github.sha }}
            docker compose -f docker-compose.yml pull
            docker compose -f docker-compose.yml run --rm backend npx prisma migrate deploy
            docker compose -f docker-compose.yml up -d

  deploy-uat:
    if: startsWith(github.ref, 'refs/heads/release/') || contains(github.ref, '-rc')
    needs: build-image
    runs-on: ubuntu-latest
    environment: uat
    steps:
      - uses: appleboy/ssh-action@v1
        with:
          host: ${{ secrets.UAT_HOST }}
          username: deploy
          key: ${{ secrets.DEPLOY_SSH_KEY }}
          script: |
            cd /srv/client-ops
            export IMAGE_TAG=${{ github.sha }}
            docker compose -f docker-compose.yml -f docker-compose.uat.yml pull
            docker compose -f docker-compose.yml -f docker-compose.uat.yml run --rm backend npx prisma migrate deploy
            docker compose -f docker-compose.yml -f docker-compose.uat.yml up -d

  deploy-prod:
    if: startsWith(github.ref, 'refs/tags/v') && !contains(github.ref, '-rc')
    needs: build-image
    runs-on: ubuntu-latest
    environment: production   # <-- GitHub Environment protection rule enforces manual approval here
    steps:
      - uses: appleboy/ssh-action@v1
        with:
          host: ${{ secrets.PROD_HOST }}
          username: deploy
          key: ${{ secrets.DEPLOY_SSH_KEY }}
          script: |
            cd /srv/client-ops
            export IMAGE_TAG=${{ github.sha }}
            docker compose -f docker-compose.yml -f docker-compose.prod.yml pull
            docker compose -f docker-compose.yml -f docker-compose.prod.yml run --rm backend npx prisma migrate deploy
            docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --no-deps --build backend frontend
      - name: Notify release
        run: |
          curl -H "Content-Type: application/json" -d '{"content":"🚀 Client Ops Dashboard '"${{ github.ref_name }}"' deployed to production."}' ${{ secrets.DISCORD_WEBHOOK_URL }}
```

**Rollback:** re-run `deploy-prod` with a `workflow_dispatch` input pinned to a previous `IMAGE_TAG` (older SHA already sitting in `ghcr.io`) — no rebuild needed, same promotion path in reverse.


---

*End of document.*
