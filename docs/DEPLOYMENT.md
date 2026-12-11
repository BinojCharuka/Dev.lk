# ImageHub — Setup & Vercel Deployment Guide

## 1. Prerequisites
- A Neon PostgreSQL database for the ImageHub **Control Plane** (`DATABASE_URL`).
- A Neon Management API key (`NEON_API_KEY`) to provision isolated per-project databases.
- A Cloudinary account (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`).
- (Optional) Upstash Redis (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`) for distributed rate limiting across serverless instances.

## 2. Local Development Setup
1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Generate 32-byte hex secrets for `SESSION_SECRET`, `ENCRYPTION_KEY`, `API_KEY_PEPPER`, and `CRON_SECRET`:
   ```bash
   openssl rand -hex 32
   ```
3. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` (at least 12 characters) in `.env`.
4. Push or migrate the Prisma schema and seed the single administrator:
   ```bash
   npm run db:generate
   npm run db:migrate
   npm run db:seed
   ```
5. Start the development server:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000/login` and sign in with your seeded admin credentials.

## 3. Production Deployment on Vercel
1. Push this repository to GitHub/GitLab/Bitbucket and import it into Vercel.
2. Add all environment variables from `.env.example` in **Vercel Project Settings -> Environment Variables**.
3. Ensure `DATABASE_URL` points to your production Neon Control Plane database.
4. Run migrations and seed once against production:
   ```bash
   npx prisma migrate deploy
   npm run db:seed
   ```
5. `vercel.json` configures a daily Vercel Cron job (`0 0 * * *`) calling `/api/cron/reconcile` (authenticated via `CRON_SECRET`) to release expired upload reservations, purge expired sessions/tokens, and purge expired idempotency keys.
   - **Vercel Plan Note**: Vercel Hobby supports **daily** cron jobs only (`0 0 * * *`). More frequent Vercel Cron schedules (such as hourly) require an eligible paid Vercel plan. Note that expired upload reservations are also reconciled automatically before new quota reservations are created.
6. Build command in `package.json` is `prisma generate && next build`.
