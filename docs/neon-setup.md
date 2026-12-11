# Connect a Neon Account to DevLK

DevLK uses Neon PostgreSQL for project databases. A Neon API key allows the server-side integration to validate your account and provision projects.

## 1. Create a Neon account

1. Go to [Neon](https://neon.tech/).
2. Sign up or sign in.
3. Create or select the organization where you want DevLK to create databases.

## 2. Create an API key

1. Open your Neon account settings.
2. Find the API keys section.
3. Create a new API key for DevLK.
4. Give it only the access needed for the Neon project operations DevLK performs.
5. Copy the key and store it securely.

Do not put the key in frontend code, a public repository, screenshots, or support messages.

## 3. Connect Neon to DevLK

### Hosted deployment

1. Sign in to DevLK.
2. Open your workspace's **Integrations** area, if available in your release.
3. Choose **Neon**.
4. Enter the API key in the secure server-validated form.
5. Select your Neon organization if prompted.
6. Run **Test connection** / **Validate**.
7. Save the integration after successful validation.

### Self-hosted deployment

The existing deployment guide lists `NEON_API_KEY` and optional `NEON_ORG_ID` environment settings. Store these only in your server environment.

## 4. Create a DevLK project

1. Open **Projects** and choose **New Project**.
2. Enter a project name.
3. Select the connected Neon integration or configured Neon provider, depending on your release.
4. Choose a region if offered.
5. Start provisioning and wait for the project to become ready.

DevLK stores the resulting database connection URI encrypted server-side. Never copy it into browser code or public documentation.

## Troubleshooting

- Re-check the API key and selected organization.
- Confirm the key has sufficient permissions.
- Confirm that the provider account is active and accessible.
- Redact secrets before sharing server logs.

Official resource: [Neon documentation](https://neon.tech/docs).
