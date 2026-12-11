# DevLK

**A developer platform for managing project databases and media storage through one dashboard and one API.**

DevLK brings **Neon PostgreSQL** and **Cloudinary** together behind a unified project workflow and the TypeScript SDK currently included in this repository as `@imagehub/sdk`.

> **Bring your own infrastructure. Manage it from one place.**

Connect Neon and Cloudinary, create a DevLK project, then use its Project ID and API key from your server-side application.

Repository: [BinojCharuka/Dev.lk](https://github.com/BinojCharuka/Dev.lk)

## What DevLK provides

- Unified project workflow for database and media storage.
- Neon PostgreSQL project provisioning.
- Cloudinary media storage with project-specific folders.
- Unified `/api/v1/*` API for project information, database operations, storage, and usage.
- Scoped project API keys (`db:read`, `db:write`, `storage:read`, `storage:write`).
- Separate database and file-storage usage tracking.
- Included TypeScript SDK (`@imagehub/sdk`).
- Self-hosting through the included Docker configuration.

## How it works

```text
Your application
      |
      | DevLK Project ID + Project API key
      v
DevLK API gateway
      |
      +---- Neon PostgreSQL (project database)
      |
      +---- Cloudinary (project media folder)
```

DevLK also has a **control-plane database** for its own platform metadata. This is separate from each project's Neon database.

## Choose how to use DevLK

### Hosted DevLK

Use this route when a hosted DevLK service and its multi-user onboarding workflow are available.

1. Open the hosted DevLK website and create your account.
2. Verify your email if requested.
3. Open **Integrations** in your workspace.
4. Connect Neon using a Neon API key; select the organization if requested.
5. Connect Cloudinary using Cloud Name, API Key, and API Secret.
6. Validate both provider connections.
7. Create a project and select the connected integrations.
8. Wait for provisioning to complete.
9. Generate a project API key with only the permissions your app needs.
10. Store the Project ID and API key in your app's server-side environment.
11. Follow [the SDK guide](packages/sdk/README.md).

**Release note:** The repository contains multi-user identity, workspace, and provider-integration schema work. However, some current system and deployment documents still describe the legacy single-admin setup. Confirm hosted registration and per-workspace integrations are enabled in the exact deployed release before presenting them as live features.

### Self-host DevLK

#### Requirements

- Node.js and npm, or Docker.
- A PostgreSQL database for the DevLK control plane.
- A Neon account and Neon API key for project provisioning.
- A Cloudinary account and API credentials.
- Strong server-side secrets.

#### Run locally

```bash
git clone https://github.com/BinojCharuka/Dev.lk.git
cd Dev.lk
npm install
```

Create your `.env` file. Check whether `.env.example` exists in the checked-out revision. If it does not, use [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) and the environment-variable references in source code to prepare it. Never commit real credentials.

```bash
cp .env.example .env
```

Then prepare the database and start the application:

```bash
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

Open `http://localhost:3000/login` and sign in with the administrator credentials configured for your instance.

#### Run with Docker

```bash
cp .env.example .env
# Edit .env with your own production-ready values.
docker compose up -d --build
```

Read [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) before deploying publicly.

## Connect Neon

1. Create or sign in at [Neon](https://neon.tech/).
2. Create or select the organization where DevLK should create project databases.
3. Open Neon account settings and create an API key with the access needed for provisioning.
4. Copy and store the key securely.
5. In hosted mode, use the Integrations screen if enabled. In self-hosted mode, use the provider configuration supported by your release.
6. Validate the credentials and select the organization if prompted.
7. Create a DevLK project and wait for provisioning to complete.

See [docs/neon-setup.md](docs/neon-setup.md).

## Connect Cloudinary

1. Create or sign in at [Cloudinary](https://cloudinary.com/).
2. Open the Cloudinary Console / Dashboard.
3. Find the **Cloud Name**, **API Key**, and **API Secret**.
4. Copy the values securely. The API Secret must remain server-side.
5. In hosted mode, use the Integrations screen if enabled. In self-hosted mode, use the provider configuration supported by your release.
6. Validate the credentials.
7. Create a DevLK project and confirm its media folder is created.

See [docs/cloudinary-setup.md](docs/cloudinary-setup.md).

## Use DevLK from your application

The included SDK is intended for server-side use. Follow [packages/sdk/README.md](packages/sdk/README.md) for full installation and API details.

```ts
import { createImageHub } from "@imagehub/sdk";

const devlk = createImageHub({
  projectId: process.env.IMAGEHUB_PROJECT_ID!,
  apiKey: process.env.IMAGEHUB_API_KEY!,
  baseUrl: process.env.IMAGEHUB_BASE_URL!,
});

const products = await devlk.database
  .from("products")
  .eq("active", true)
  .order("created_at", "desc")
  .limit(20)
  .select("*");
```

Example server-side environment variables:

```env
IMAGEHUB_BASE_URL=https://your-devlk-host.example
IMAGEHUB_PROJECT_ID=your_project_id
IMAGEHUB_API_KEY=your_project_api_key
```

Use the actual API base URL supplied by your DevLK instance. Never expose the API key through a `NEXT_PUBLIC_*` variable or browser bundle.

## Security basics

- Keep Neon API keys, Cloudinary API Secrets, DevLK encryption keys, and project API keys on the server.
- Never commit `.env`, provider credentials, database URLs, or production secrets.
- Create project API keys with minimum required permissions.
- Rotate or revoke a project key immediately if it may have been exposed.
- Do not share screenshots showing API secrets, connection strings, or full API keys.
- Use HTTPS in production.

## Documentation

| Guide | Description |
|---|---|
| [Quick Start](docs/quick-start.md) | Beginner-friendly setup |
| [Neon Setup](docs/neon-setup.md) | Create and connect a Neon API key |
| [Cloudinary Setup](docs/cloudinary-setup.md) | Find and connect Cloudinary credentials |
| [System Documentation](docs/SYSTEM_DOCUMENTATION.md) | Detailed system and API description |
| [Architecture](docs/ARCHITECTURE.md) | Control plane and project infrastructure |
| [Deployment](docs/DEPLOYMENT.md) | Local, Docker, and Vercel deployment |
| [SDK Reference](packages/sdk/README.md) | TypeScript SDK usage |
| [Security Policy](SECURITY.md) | Report security issues |

## Development commands

```bash
npm run dev
npm run lint
npm run typecheck
npm run test:run
npm run build
```

## Contributing

Issues and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) and follow [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## Project naming and compatibility

The repository is named **Dev.lk** and the product is presented here as **DevLK**. Some source files, SDK identifiers, API headers, and internal documentation still use the historical **ImageHub** name (including `@imagehub/sdk` and `x-imagehub-project-id`). Those identifiers are retained where they reflect the current implementation. A full technical rename should be handled as a separate compatibility change.

---
Built for developers who want a simpler way to manage project data and media.
