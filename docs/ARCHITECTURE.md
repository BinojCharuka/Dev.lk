# ImageHub — System Architecture

## 1. Two-Layer Infrastructure

### A. Control Plane (ImageHub Internal PostgreSQL + Prisma)
Stores:
- `Admin` & `AdminSession` (single-admin authentication, Argon2id password hash, HTTP-only session tokens)
- `Project` (UUID, `ih_proj_*` public ID, slug, status, provisioning state)
- `ProjectDatabase` (Neon project/branch/endpoint metadata, AES-256-GCM encrypted connection URI, logical DB quota bytes, measured/estimated usage bytes)
- `ProjectStorage` (Cloudinary folder namespace, logical storage quota bytes, `usedBytes`, `reservedBytes`, asset counters)
- `ApiKey` (key prefix, HMAC-SHA256 hash, scoped permissions, status, last used)
- `MediaAsset` (Cloudinary public_id, resource_type, format, mime_type, bytes, width/height/duration, secure_url, delivery_type)
- `UploadReservation` (atomic byte reservations with expiration for concurrent upload safety)
- `UsageEvent`, `ApiRequestLog`, `AuditLog`, `IdempotencyKey`, `SystemSetting`

### B. Project Infrastructure
- **Database Service (Neon)**: Each ImageHub project provisions an isolated Neon PostgreSQL project via the official Neon Management API (`https://console.neon.tech/api/v2`). Connection URIs are encrypted at rest with AES-256-GCM and never exposed to browsers or returned via API.
- **File Storage Service (Cloudinary)**: Uses one centrally configured Cloudinary account with isolated per-project folders (`imagehub/<project_slug>_<short_id>`). Supports server-mediated uploads and signed direct browser-to-Cloudinary uploads with server-side verification.

## 2. Quota & Concurrency Model
- Database storage and File storage are tracked **separately** (in `BigInt` bytes).
- File storage availability formula:
  `Available = Limit - Used - Reserved`
- Before any upload (server or direct signed upload), an atomic Prisma transaction checks `usedBytes + reservedBytes + incomingBytes <= quotaBytes` and increments `reservedBytes` while creating an `UploadReservation`.
- On upload completion, Cloudinary's server-reported `bytes` is verified, `MediaAsset` is created, `usedBytes` is incremented by the actual size, and `reservedBytes` is decremented by the reserved size.
- On failure or expiration (`expiresAt < now()`), reservations are released via recovery/reconciliation.

## 3. Unified API (`/api/v1/*`)
Authenticated via `Authorization: Bearer <IMAGEHUB_API_KEY>` + `x-imagehub-project-id: <IMAGEHUB_PROJECT_ID>` (verified against the key's bound project).
- `POST /api/v1/database/query` — Parameterized SELECT with filters, sorting, pagination
- `POST /api/v1/database/insert` — Parameterized INSERT
- `POST /api/v1/database/update` — Parameterized UPDATE with WHERE filters
- `POST /api/v1/database/delete` — Parameterized DELETE with WHERE filters
- `POST /api/v1/storage/upload` — Server-side validated multipart upload
- `POST /api/v1/storage/direct-upload/init` — Reserve quota + issue short-lived Cloudinary signed upload params
- `POST /api/v1/storage/direct-upload/complete` — Verify upload with Cloudinary API + commit asset & usage
- `GET /api/v1/storage/files` — Paginated project media list
- `GET /api/v1/storage/files/[id]` & `DELETE /api/v1/storage/files/[id]` — File details & deletion with usage reconciliation
- `GET /api/v1/storage/usage` — Project storage quota & usage
- `GET /api/v1/project/info` & `GET /api/v1/project/usage` — Project metadata & combined usage summary

## 4. Security Controls
- Single-admin auth only (no public registration).
- Argon2id password hashing + HTTP-only `SameSite=Lax` session cookies.
- Sliding-window rate limiting on `/api/admin/auth/login` and `/api/v1/*`.
- Strict SQL identifier validation (`^[a-zA-Z_][a-zA-Z0-9_]*$`) + parameterized queries (`$1, $2...`).
- Magic-byte file signature validation + MIME allowlist (safe images & videos; dangerous types blocked).
- Audit logging for all admin mutations, key rotations, and provisioning actions.
