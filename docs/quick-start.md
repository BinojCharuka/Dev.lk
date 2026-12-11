# DevLK Quick Start

This guide explains the first-time setup in beginner-friendly steps.

## Choose a deployment mode

- **Hosted:** create an account on a hosted DevLK service and connect provider accounts in the dashboard when that workflow is enabled.
- **Self-hosted:** deploy your own instance and configure its control-plane database and provider credentials.

The repository includes a self-host deployment path. Hosted multi-user onboarding depends on the exact deployed release.

## Hosted user journey

1. Open your hosted DevLK URL.
2. Create an account and verify your email if requested.
3. Open **Integrations**.
4. Connect Neon ([guide](neon-setup.md)).
5. Connect Cloudinary ([guide](cloudinary-setup.md)).
6. Validate both connections.
7. Create a project and wait for provisioning.
8. Generate a project API key with only the permissions your app needs.
9. Save the Project ID and API key in your app's server-side environment.
10. Follow the [SDK reference](../packages/sdk/README.md).

## Self-hosted first run

1. Install Node.js and npm, or use Docker.
2. Clone the repository:

   ```bash
   git clone https://github.com/BinojCharuka/Dev.lk.git
   cd Dev.lk
   npm install
   ```

3. Check whether `.env.example` exists in the selected revision. If not, consult [Deployment](DEPLOYMENT.md) and the environment-variable references in source code to prepare `.env`.
4. Configure a PostgreSQL database for the control plane.
5. Configure Neon and Cloudinary credentials using the method supported by your release.
6. Generate unique, strong secrets. Never reuse development secrets in production.
7. Run:

   ```bash
   npm run db:generate
   npm run db:migrate
   npm run db:seed
   npm run dev
   ```

8. Open `http://localhost:3000/login` and sign in with the configured instance administrator.

For production, use [Deployment](DEPLOYMENT.md) and the included Docker configuration. Do not expose a development server directly to the public internet.

## Before connecting your application

- Create a DevLK project and wait until provisioning is ready.
- Create a project API key.
- Select only the required scopes: `db:read`, `db:write`, `storage:read`, `storage:write`.
- Store the Project ID and API key in server-side environment variables.
- Follow [SDK Reference](../packages/sdk/README.md).

## Troubleshooting

- **Neon validation fails:** check the API key and access to the selected organization.
- **Cloudinary validation fails:** confirm Cloud Name, API Key, and API Secret.
- **Provisioning fails:** inspect project status and server logs; check provider permissions and network access.
- **SDK request is unauthorized:** confirm Project ID, API key, base URL, and key scopes.
- **Environment file missing:** use the deployment guide and source references for your exact release; do not paste production secrets into documentation.
