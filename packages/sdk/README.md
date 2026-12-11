# `@imagehub/sdk`

Official server-side TypeScript SDK for ImageHub.

> **Security notice**: Never bundle `IMAGEHUB_API_KEY` into client-side browser code. Always initialize `createImageHub` on your server (Next.js Route Handlers, Server Actions, Node.js API). For direct browser-to-Cloudinary uploads, call `imagehub.storage.initDirectUpload(...)` on your server and return the short-lived signed payload to the browser.

## Usage

```typescript
import { createImageHub } from "@imagehub/sdk";

const imagehub = createImageHub({
  projectId: process.env.IMAGEHUB_PROJECT_ID!,
  apiKey: process.env.IMAGEHUB_API_KEY!,
  baseUrl: process.env.IMAGEHUB_BASE_URL || "https://your-imagehub.vercel.app",
});

// Database query
const products = await imagehub.database
  .from("products")
  .eq("active", true)
  .order("created_at", "desc")
  .limit(20)
  .select("*");

// Database insert
await imagehub.database.from("products").insert({
  name: "Gift Box",
  price: 2500,
});

// Upload image
const uploaded = await imagehub.storage.upload(file);

// List & delete
const files = await imagehub.storage.list({ resourceType: "IMAGE" });
await imagehub.storage.delete(uploaded.file.id);
```

## Limitations
- Raw arbitrary SQL execution is intentionally disabled for API keys. Use the structured `.from(table)` query builder (`select`, `insert`, `update`, `delete` with `where`/`eq`/`neq`/`gt`/`gte`/`lt`/`lte`/`ilike`).
- Relational joins across tables are not yet exposed via the query builder; perform separate queries or create a PostgreSQL view in your Neon database and query the view.
