import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { DevLKIcon, DevLKWordmark } from "@/components/brand/devlk-brand";
import { Button } from "@/components/ui/button";

export default function DocsPage() {
  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <DevLKIcon className="h-7 w-7 shrink-0" />
            <DevLKWordmark className="h-5 w-auto" />
            <span className="text-xs font-medium text-[var(--text-muted)]">Docs</span>
          </Link>
          <Link href="/dashboard">
            <Button size="sm" variant="secondary">
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Dashboard</span>
            </Button>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-8 px-4 py-10 sm:px-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Unified API & SDK Documentation
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Connect any website to your project&apos;s Neon PostgreSQL database and Cloudinary storage folder using one ImageHub API key.
          </p>
        </div>

        <section className="space-y-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <h2 className="text-base font-semibold">1. Server-Side Configuration</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Never bundle <code>IMAGEHUB_API_KEY</code> into client-side browser code. Always initialize the SDK on your server.
          </p>
          <pre className="overflow-x-auto rounded-md border border-[var(--border-subtle)] bg-[var(--bg-sunken)] p-4 font-mono text-xs leading-relaxed">
{`IMAGEHUB_PROJECT_ID=ih_proj_xxxxxxxxx
IMAGEHUB_API_KEY=ih_live_xxxxxxxxx
IMAGEHUB_BASE_URL=https://your-imagehub-instance.com

import { createImageHub } from "@imagehub/sdk";

export const imagehub = createImageHub({
  projectId: process.env.IMAGEHUB_PROJECT_ID!,
  apiKey: process.env.IMAGEHUB_API_KEY!,
  baseUrl: process.env.IMAGEHUB_BASE_URL!,
});`}
          </pre>
        </section>

        <section className="space-y-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <h2 className="text-base font-semibold">2. Database Operations (Parameterized)</h2>
          <pre className="overflow-x-auto rounded-md border border-[var(--border-subtle)] bg-[var(--bg-sunken)] p-4 font-mono text-xs leading-relaxed">
{`const { data } = await imagehub.database
  .from("products")
  .eq("active", true)
  .order("created_at", "desc")
  .limit(20)
  .select("id, name, price");

await imagehub.database.from("products").insert({ name: "Gift Box", price: 2500 });
await imagehub.database.from("products").eq("id", 1).update({ price: 2900 });
await imagehub.database.from("products").eq("id", 1).delete();`}
          </pre>
        </section>

        <section className="space-y-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <h2 className="text-base font-semibold">3. Media Storage Operations</h2>
          <pre className="overflow-x-auto rounded-md border border-[var(--border-subtle)] bg-[var(--bg-sunken)] p-4 font-mono text-xs leading-relaxed">
{`const uploaded = await imagehub.storage.upload(fileBlob, "banner.jpg");
const files = await imagehub.storage.list({ resourceType: "IMAGE" });
await imagehub.storage.delete(uploaded.file.id);`}
          </pre>
        </section>
      </main>
    </div>
  );
}
