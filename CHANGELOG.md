# Changelog

## 2.0.0
- Added multi-user authentication (`User`, `Session`, email verification, password reset, Argon2id).
- Added multi-tenant `Workspace` isolation and `PLATFORM_OWNER` / `DEVELOPER` roles.
- Added per-workspace `ProviderIntegration` management for Neon and Cloudinary with workspace-bound AES-256-GCM encryption.
- Added `IMAGEHUB_DEPLOYMENT_MODE` (`hosted` | `self-hosted`) and first-run `/setup` wizard.
- Added public landing page (`/`), `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/docs`.
- Added `Dockerfile`, `docker-compose.yml`, and open-source repository documentation.
- Added non-breaking `prisma/migrate-to-2.0.ts` migration preserving v1.0 projects, keys, and assets.

## 1.0.0
- Initial single-admin ImageHub control plane, Neon & Cloudinary provisioning, unified `/api/v1/*` API, quota reservation engine, and `@imagehub/sdk`.
