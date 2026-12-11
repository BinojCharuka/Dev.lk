# Connect a Cloudinary Account to DevLK

DevLK uses Cloudinary to store and deliver project media such as images and videos.

## 1. Create a Cloudinary account

1. Go to [Cloudinary](https://cloudinary.com/).
2. Sign up or sign in.
3. Open the Cloudinary Console / Dashboard.

## 2. Find your credentials

In the account details area, locate:

- **Cloud Name**
- **API Key**
- **API Secret**

Copy these values securely. The API Secret is private and must only be used by trusted server-side code.

## 3. Connect Cloudinary to DevLK

### Hosted deployment

1. Sign in to DevLK.
2. Open your workspace's **Integrations** area, if available in your release.
3. Choose **Cloudinary**.
4. Enter Cloud Name, API Key, and API Secret.
5. Run connection validation.
6. Save the integration only after validation succeeds.

### Self-hosted deployment

The current deployment guide lists `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` for the existing environment-based configuration. Keep all three values on the server.

## 4. Create a DevLK project

1. Open **Projects** and choose **New Project**.
2. Enter a project name.
3. Select the Cloudinary provider / integration if the project wizard offers that choice.
4. Complete project creation.
5. Confirm the project storage folder is created and the project reports a successful status.

DevLK uses project-specific folder namespaces and tracks file storage usage separately from database usage.

## Security checklist

- Never expose the API Secret in React components or browser requests.
- Never commit provider credentials to Git.
- Rotate the API Secret if it is exposed.
- Redact credentials and signed upload parameters from screenshots and logs.

Official resource: [Cloudinary documentation](https://cloudinary.com/documentation).
