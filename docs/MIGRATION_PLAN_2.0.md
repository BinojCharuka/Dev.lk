# ImageHub 2.0 — Repository Audit & Zero-Breakage Migration Plan

## 1. Baseline Verification (Observed)
- `npm run test:run`: **3 test files, 13 tests passed**
- `npm run typecheck`: **`tsc --noEmit` exited 0**
- `npm run lint`: **`eslint` exited 0**
- Existing Prisma migration: `prisma/migrations/20261211052559_init`

## 2. Preserved Core Components
- **Unified API Gateway** (`src/lib/api-gateway.ts`, `src/app/api/v1/*`)
- **TypeScript SDK** (`packages/sdk/src/index.ts`)
- **Atomic Quota & Reservation Engine** (`src/services/quota.service.ts`)
- **File Validation & Magic Bytes** (`src/services/file-validation.ts`)
- **Crypto & Key Hashing** (`src/lib/crypto.ts`)
- **Neon & Cloudinary Services** (`src/services/neon.service.ts`, `src/services/cloudinary.service.ts`)

## 3. Gap Analysis (v1.0 -> v2.0)
| Area | v1.0 State | v2.0 Target |
|---|---|---|
| Deployment Mode | Single-mode private admin | `IMAGEHUB_DEPLOYMENT_MODE=hosted \| self-hosted` + first-run `/setup` |
| Identity | Single `Admin` table, seed-only | `User`, `Session`, `EmailVerificationToken`, `PasswordResetToken`, `UserRole` |
| Multi-Tenancy | None (global projects) | `Workspace`, `WorkspaceMember`, strict `workspaceId` scoping on all queries |
| Provider Credentials | Global `.env` `NEON_API_KEY` & `CLOUDINARY_*` | Per-workspace `ProviderIntegration` with AES-256-GCM + workspace AAD binding & key versioning |
| Public & Auth UI | `/login` only | `/`, `/docs`, `/pricing`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/setup` |
| Dashboard UI | Single-admin dashboard | Developer dashboard + Workspace switcher + Integrations CRUD + Account/Workspace settings |
| Open-Source & Self-Host | Vercel docs only | `Dockerfile`, `docker-compose.yml`, `LICENSE`, `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, `CHANGELOG.md` |

## 4. Non-Breaking Migration Strategy
1. **Additive Prisma Schema**: Keep existing `Admin`/`AdminSession` tables intact during transition, add `User`, `Session`, `Workspace`, `WorkspaceMember`, `ProviderIntegration`, and add `workspaceId`, `neonIntegrationId`, `cloudinaryIntegrationId` (nullable initially for zero-downtime migration) on `Project`.
2. **Idempotent Data Migration (`prisma/migrate-to-2.0.ts`)**:
   - Migrates existing `Admin` -> `User` (`PLATFORM_OWNER`, preserving existing Argon2id `passwordHash` and email).
   - Creates default `Workspace` ("Personal Workspace") and `WorkspaceMember (OWNER)`.
   - Migrates existing env-based Neon/Cloudinary configs (if present) into workspace `ProviderIntegration` rows.
   - Attaches all existing `Project` rows to the migrated `Workspace` without touching `ApiKey`, `ProjectDatabase`, `ProjectStorage`, `MediaAsset`, `UsageEvent`, or `AuditLog`.
3. **Backward Compatibility**:
   - Existing `ih_proj_*` and `ih_live_*` API keys continue working with zero changes for connected websites.
   - If a project was created in v1.0 before per-user integrations, its `ProjectDatabase` and `ProjectStorage` continue to function via its `encryptedConnectionUri` and workspace `ProviderIntegration` (with safe fallback only for migrated v1.0 owner projects, never for other users).
