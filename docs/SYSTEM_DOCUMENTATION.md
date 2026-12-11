# ImageHub — Complete System Documentation

**ImageHub** is a private, single-administrator Backend-as-a-Service (BaaS) control plane and unified API gateway. It allows you to manage multiple website projects from one dashboard, provisioning an isolated **Neon PostgreSQL** database and an isolated **Cloudinary** media storage folder per project, and exposing both services through a single unified API and TypeScript SDK (`@imagehub/sdk`).

---

## 1. System Architecture

ImageHub separates responsibilities into two distinct layers:

### A. Control Plane (ImageHub Internal PostgreSQL)
Managed via Prisma ORM (`prisma/schema.prisma`), this database stores only ImageHub's own operational state:
- Single administrator account & active sessions (`Admin`, `AdminSession`)
- Project registry & provisioning status (`Project`)
- Encrypted Neon project references & quotas (`ProjectDatabase`)
- Cloudinary folder namespaces, byte usage & reservations (`ProjectStorage`, `MediaAsset`, `UploadReservation`)
- Hashed API keys (`ApiKey`)
- Telemetry, request logs, audit trails, idempotency, and defaults (`UsageEvent`, `ApiRequestLog`, `AuditLog`, `IdempotencyKey`, `SystemSetting`)

### B. Project Infrastructure (Per-Website Isolation)
1. **Database Service (Neon PostgreSQL)**:
   - Each ImageHub project provisions its own isolated Neon PostgreSQL project via the official **Neon Management API v2** (`https://console.neon.tech/api/v2`).
   - If `NEON_ORG_ID` is not set in `.env`, `src/services/neon.service.ts` automatically resolves your organization ID via `GET /users/me/organizations`.
   - Connection URIs are encrypted at rest with **AES-256-GCM** before storage and are never returned to the browser or exposed in the UI.
2. **File Storage Service (Cloudinary)**:
   - Uses one centrally configured Cloudinary account with per-project folder isolation (`<CLOUDINARY_ROOT_FOLDER>/<project-slug>-<suffix>`).
   - Database storage and File storage are tracked **separately** with independent logical quotas.

---

## 2. Technology Stack & Project Structure

- **Framework**: Next.js 15 (App Router), React 19, TypeScript
- **Styling & UI**: Tailwind CSS v4, custom semantic design tokens (`src/app/globals.css`), Lucide icons, Recharts
- **Backend & ORM**: Next.js Route Handlers, Prisma 6 (`@prisma/client`), PostgreSQL (`pg`), Cloudinary Node SDK (`cloudinary`)
- **Security & Validation**: `@node-rs/argon2` (Argon2id), Node `crypto` (AES-256-GCM, HMAC-SHA256), `zod`
- **Testing**: Vitest (`tests/*.test.ts`)

```text
├── docs/
│   ├── ARCHITECTURE.md
│   ├── DESIGN_BRIEF.md
│   ├── DEPLOYMENT.md
│   └── SYSTEM_DOCUMENTATION.md
├── packages/
│   └── sdk/
│       ├── package.json
│       ├── tsconfig.json
│       ├── README.md
│       └── src/index.ts              # @imagehub/sdk client
├── prisma/
│   ├── schema.prisma                 # Control plane PostgreSQL schema
│   ├── seed.ts                       # Single-admin Argon2id seed script
│   └── migrations/                   # SQL migrations
├── src/
│   ├── middleware.ts                 # Protects /dashboard/* routes
│   ├── lib/
│   │   ├── api-gateway.ts            # Unified /api/v1 wrapper (auth, rate limit, logging)
│   │   ├── audit.ts                  # AuditLog writer & IP extractor
│   │   ├── auth.ts                   # Admin session cookies & Argon2id verification
│   │   ├── crypto.ts                 # AES-256-GCM, HMAC-SHA256, token generators
│   │   ├── format.ts                 # Byte/date/slug utilities
│   │   ├── prisma.ts                 # Prisma singleton
│   │   ├── rate-limit.ts             # Upstash Redis + in-memory sliding-window limiter
│   │   └── validation.ts             # Zod schemas & SQL identifier regex
│   ├── services/
│   │   ├── api-key.service.ts        # Project API key auth, creation, rotation, revocation
│   │   ├── cloudinary.service.ts     # Folder creation, upload, signed direct upload, verify, delete
│   │   ├── file-validation.ts        # Extension blocklist & magic-byte header verification
│   │   ├── neon.service.ts           # Neon API v2 provisioning, usage sync, health check
│   │   ├── project-database.service.ts # Parameterized SQL query/insert/update/delete gateway
│   │   ├── project.service.ts        # Project lifecycle, retry provisioning, safe deletion
│   │   └── quota.service.ts          # Atomic quota reservation, commit, release, reconciliation
│   ├── components/
│   │   ├── ui/                       # Button, Badge, Card, Input, Modal, Alert, ProgressBar, EmptyState
│   │   ├── layout/dashboard-shell.tsx# Responsive sidebar + header + theme toggle
│   │   ├── auth/login-form.tsx
│   │   ├── projects/                 # Projects list, 5-step Create Wizard, Project Details tabs
│   │   ├── dashboard/overview-chart.tsx
│   │   ├── analytics/analytics-charts.tsx
│   │   └── settings/settings-client.tsx
│   └── app/
│       ├── login/page.tsx
│       ├── dashboard/                # Overview, Projects, New, [id], Database, Storage, API Keys, Analytics, Integrations, Settings
│       └── api/
│           ├── admin/                # Admin-only endpoints
│           ├── v1/                   # Unified project API gateway
│           └── cron/reconcile/       # Scheduled cleanup & reservation recovery
└── tests/                            # Vitest unit & integration test suites
```

---

## 3. Security Architecture

1. **Single-Admin Authentication**:
   - No public signup or registration routes exist.
   - Admin password is hashed with **Argon2id** (`memoryCost: 19456`, `timeCost: 2`, `parallelism: 1`).
   - Sessions use random 256-bit tokens hashed with `SESSION_SECRET` (HMAC-SHA256) stored in `AdminSession`, delivered via `HttpOnly`, `SameSite=Lax`, `Secure` (in production) cookies (`ih_admin_session`).
   - Login is rate-limited (`5` attempts per `15 minutes` per IP + email).
2. **API Key Security**:
   - Keys have the format `ih_live_<48_hex_chars>`.
   - Raw keys are shown **once** upon creation or rotation and never stored. Only `keyPrefix` and `HMAC-SHA256(key, API_KEY_PEPPER)` are persisted.
   - Keys can be scoped to permissions (`db:read`, `db:write`, `storage:read`, `storage:write`), rotated atomically, or revoked immediately.
   - If a client supplies `x-imagehub-project-id`, the gateway verifies it matches the authenticated key's bound project (preventing cross-project access).
3. **SQL Injection Prevention**:
   - Public API keys cannot execute arbitrary raw SQL.
   - All table and column names are validated against `^[a-zA-Z_][a-zA-Z0-9_]{0,62}$` and double-quoted safely.
   - All filter and record values are passed as parameterized PostgreSQL bind parameters (`$1, $2, ...`).
4. **File Upload Security**:
   - Dangerous extensions (`.svg`, `.html`, `.htm`, `.js`, `.php`, `.exe`, `.sh`, etc.) are blocked by default.
   - Allowed types: `image/jpeg`, `image/png`, `image/webp`, `image/gif`, `image/avif`, `video/mp4`, `video/webm`, `video/quicktime`.
   - Server-side uploads verify actual **magic-byte signatures** in the file buffer before uploading to Cloudinary.
   - Direct browser-to-Cloudinary uploads use short-lived signed parameters and are verified server-side against the Cloudinary Admin API before committing.

---

## 4. Storage Quota & Concurrency Engine

File storage availability is governed by:

```text
Available = Limit - Used - Reserved
```

- **Atomic Reservations**: `reserveStorageQuota()` runs inside a `SERIALIZABLE` Prisma transaction using `SELECT ... FOR UPDATE` on `ProjectStorage`, preventing concurrent uploads from bypassing the project's quota.
- **Commit**: Upon Cloudinary upload completion, `commitStorageReservation()` records `MediaAsset` using Cloudinary's server-reported `bytes`, increments `usedBytes` and asset counters, decrements `reservedBytes`, and logs a `UsageEvent`.
- **Failure & Expiration Recovery**: Failed uploads immediately release their reservation via `releaseStorageReservation()`. Expired `PENDING` reservations (default TTL: 15 minutes) are automatically released before new reservations or via `POST /api/cron/reconcile`.
- **Deletion Reconciliation**: Deleting a file removes it from Cloudinary and atomically decrements `usedBytes` and asset counters.

---

## 5. API Reference

### A. Unified Project API (`/api/v1/*`)
All `/api/v1/*` endpoints require:
```http
Authorization: Bearer ih_live_xxxxxxxxxxxxxxxx
x-imagehub-project-id: ih_proj_xxxxxxxxxxxxxxxx
```

| Endpoint | Method | Permission | Purpose |
|---|---|---|---|
| `/api/v1/project/info` | `GET` | — | Project metadata & status |
| `/api/v1/project/usage` | `GET` | — | Separate DB & Storage usage summary |
| `/api/v1/database/query` | `POST` | `db:read` | Parameterized `SELECT` with filters, sorting, pagination |
| `/api/v1/database/insert` | `POST` | `db:write` | Parameterized batch `INSERT` (up to 100 rows) |
| `/api/v1/database/update` | `POST` | `db:write` | Parameterized `UPDATE` (requires >= 1 filter) |
| `/api/v1/database/delete` | `POST` | `db:write` | Parameterized `DELETE` (requires >= 1 filter) |
| `/api/v1/storage/upload` | `POST` | `storage:write` | Multipart server-validated upload |
| `/api/v1/storage/direct-upload/init` | `POST` | `storage:write` | Reserve quota & issue signed Cloudinary upload payload |
| `/api/v1/storage/direct-upload/complete` | `POST` | `storage:write` | Verify Cloudinary asset & commit usage |
| `/api/v1/storage/files` | `GET` | `storage:read` | Paginated media asset list |
| `/api/v1/storage/files/[id]` | `GET` | `storage:read` | Single media asset metadata |
| `/api/v1/storage/files/[id]` | `DELETE` | `storage:write` | Delete asset & reconcile storage quota |
| `/api/v1/storage/usage` | `GET` | `storage:read` | Storage quota, used, reserved & available bytes |

### B. Admin API (`/api/admin/*`)
Protected by the `ih_admin_session` HTTP-only cookie:
- `POST /api/admin/auth/login`, `POST /api/admin/auth/logout`, `GET /api/admin/auth/me`
- `GET / POST /api/admin/projects`
- `GET / PATCH / DELETE /api/admin/projects/[id]`
- `POST /api/admin/projects/[id]/retry` — Retry failed Neon or Cloudinary provisioning
- `GET / POST /api/admin/projects/[id]/api-keys` & `POST (rotate) / DELETE (revoke) /api/admin/projects/[id]/api-keys/[keyId]`
- `GET (health) / POST (sync usage) /api/admin/projects/[id]/database`
- `GET / POST (reconcile) / DELETE /api/admin/projects/[id]/storage`
- `GET /api/admin/analytics`, `GET / PATCH /api/admin/settings`

### C. Scheduled Reconciliation (`/api/cron/reconcile`)
`POST /api/cron/reconcile` with `Authorization: Bearer <CRON_SECRET>` releases expired upload reservations and purges expired admin sessions and idempotency keys. Configured in `vercel.json` to run hourly (`0 * * * *`).

---

## 6. Using `@imagehub/sdk` in Your Websites

> **Security Rule**: Never bundle `IMAGEHUB_API_KEY` into client-side browser code. Always call `@imagehub/sdk` from your website's server (Next.js Route Handlers, Server Actions, or Node.js backend).

```typescript
// lib/imagehub.ts (server-only)
import { createImageHub } from "@imagehub/sdk";

export const imagehub = createImageHub({
  projectId: process.env.IMAGEHUB_PROJECT_ID!,
  apiKey: process.env.IMAGEHUB_API_KEY!,
  baseUrl: process.env.IMAGEHUB_BASE_URL || "http://localhost:3001",
});
```

### Database Operations
```typescript
// Select with filters, ordering, and pagination
const { data: products } = await imagehub.database
  .from("products")
  .eq("active", true)
  .order("created_at", "desc")
  .limit(20)
  .select("id, name, price");

// Insert
await imagehub.database.from("products").insert({
  name: "Gift Box",
  price: 2500,
});

// Update
await imagehub.database
  .from("products")
  .eq("id", 1)
  .update({ price: 2900 });

// Delete
await imagehub.database
  .from("products")
  .eq("id", 1)
  .delete();
```

### Storage Operations
```typescript
// Server-side upload
const { file } = await imagehub.storage.upload(fileBlob, "banner.jpg");

// List files
const { files, total } = await imagehub.storage.list({ resourceType: "IMAGE" });

// Delete file
await imagehub.storage.delete(file.id);

// Direct browser upload (2-step):
// 1. On your server:
const { reservationId, upload } = await imagehub.storage.initDirectUpload({
  filename: "photo.png",
  mimeType: "image/png",
  expectedBytes: 245000,
});
// 2. Browser uploads FormData(file, api_key, timestamp, signature, folder, public_id) to upload.uploadUrl
// 3. On your server after browser completes:
const committed = await imagehub.storage.completeDirectUpload({
  reservationId,
  publicId: `${upload.folder}/${upload.publicId}`,
  resourceType: upload.resourceType,
  filename: "photo.png",
});
```

---

## 7. Commands & Operations

| Command | Purpose |
|---|---|
| `npm run dev` | Start Next.js development server |
| `npm run build` | Generate Prisma client and build production bundle |
| `npm run start` | Start production Next.js server |
| `npm run db:generate` | Regenerate Prisma Client |
| `npm run db:migrate` | Run Prisma dev migrations |
| `npm run db:seed` | Seed/update the single admin account from `.env` |
| `npm run test:run` | Run Vitest unit & integration test suite |
| `npm run typecheck` | Run TypeScript strict type checking (`tsc --noEmit`) |
| `npm run lint` | Run ESLint |
