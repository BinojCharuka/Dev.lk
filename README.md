# ImageHub

**ImageHub** is an open-source, multi-user Backend-as-a-Service (BaaS) platform that unifies **Neon PostgreSQL** databases and **Cloudinary** media storage behind a single project configuration, unified API gateway, and TypeScript SDK (`@imagehub/sdk`).

It supports two deployment modes from one codebase:
- **Hosted Mode** (`IMAGEHUB_DEPLOYMENT_MODE=hosted`): Multi-tenant developer platform with registration, email verification, password reset, workspaces, and per-user Neon/Cloudinary integrations.
- **Self-Hosted Mode** (`IMAGEHUB_DEPLOYMENT_MODE=self-hosted`): Clone and run on your own infrastructure with a guided first-run owner setup (`/setup`) and configurable registration controls.

## Features
- **Bring Your Own Neon & Cloudinary**: Each workspace connects and validates its own Neon API key and Cloudinary credentials, encrypted at rest with AES-256-GCM bound to the workspace ID.
- **Unified Project API (`/api/v1/*`)**: Parameterized PostgreSQL CRUD (`query`, `insert`, `update`, `delete`) and validated media storage (`upload`, `direct-upload`, `list`, `delete`).
- **Atomic Quota Engine**: Separate logical quotas for database and file storage (`Available = Limit - Used - Reserved`) with `SERIALIZABLE` transactions and reservation recovery.
- **TypeScript SDK (`@imagehub/sdk`)**: Clean server-side developer experience with browser-bundle secret guards.

## Quick Start (Self-Hosted)

```bash
git clone https://github.com/YOUR_USERNAME/imagehub.git
cd imagehub
npm install
cp .env.example .env
# Generate secrets with: openssl rand -hex 32
npx prisma migrate deploy
npm run dev
```

Visit `http://localhost:3000/setup` to create your instance owner account.

## Docker Deployment

```bash
cp .env.example .env
# Fill in SESSION_SECRET, ENCRYPTION_KEY, API_KEY_PEPPER, CRON_SECRET in .env
docker compose up -d --build
```

## Documentation
- [System Documentation](docs/SYSTEM_DOCUMENTATION.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
- [Migration Plan 2.0](docs/MIGRATION_PLAN_2.0.md)
- [SDK Reference](packages/sdk/README.md)
# Dev.lk
