import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Layers,
  Database,
  HardDrive,
  KeyRound,
  ShieldCheck,
  ArrowRight,
  Terminal,
} from "lucide-react";
import { getCurrentSession } from "@/lib/auth";
import {
  getDeploymentMode,
  getInstanceSettings,
  needsFirstRunSetup,
} from "@/lib/deployment";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  if (await needsFirstRunSetup()) {
    redirect("/setup");
  }

  const session = await getCurrentSession();
  if (session) {
    redirect("/dashboard");
  }

  const mode = getDeploymentMode();
  const settings = await getInstanceSettings();

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Top Navbar */}
      <header className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[var(--accent)] text-[var(--on-accent)]">
              <Layers className="h-4 w-4" aria-hidden="true" />
            </div>
            <span className="text-sm font-semibold tracking-tight">
              {settings.instanceName}
            </span>
          </Link>

          <nav className="flex items-center gap-3">
            <Link
              href="/docs"
              className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Docs
            </Link>
            <Link href="/login">
              <Button size="sm" variant="secondary">
                Sign in
              </Button>
            </Link>
            {settings.allowPublicRegistration && (
              <Link href="/register">
                <Button size="sm" variant="primary">
                  Create Account
                </Button>
              </Link>
            )}
          </nav>
        </div>
      </header>

      {/* Hero */}
      <main className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-2 lg:items-center">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs text-[var(--text-muted)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
              <span>
                {mode === "hosted"
                  ? "Hosted Multi-Tenant BaaS"
                  : "Self-Hosted Open-Source BaaS"}
              </span>
            </div>

            <h1 className="text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-4xl leading-tight">
              One unified API for your Neon PostgreSQL databases and Cloudinary media.
            </h1>

            <p className="max-w-xl text-sm text-[var(--text-secondary)] leading-relaxed">
              Connect your own Neon and Cloudinary accounts, provision isolated website
              projects with separate database and file storage quotas, and integrate
              both through a single TypeScript SDK.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              {settings.allowPublicRegistration ? (
                <Link href="/register">
                  <Button size="lg" variant="primary">
                    <span>Get Started</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </Link>
              ) : (
                <Link href="/login">
                  <Button size="lg" variant="primary">
                    <span>Sign in to Dashboard</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </Link>
              )}
              <Link href="/docs">
                <Button size="lg" variant="secondary">
                  Read Documentation
                </Button>
              </Link>
            </div>
          </div>

          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <div className="mb-3 flex items-center justify-between border-b border-[var(--border-subtle)] pb-2.5">
              <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
                <Terminal className="h-3.5 w-3.5 text-[var(--accent-text)]" aria-hidden="true" />
                <span>@imagehub/sdk — Server Integration</span>
              </div>
              <span className="font-mono text-[11px] text-[var(--text-muted)]">
                TypeScript
              </span>
            </div>
            <pre className="overflow-x-auto font-mono text-xs text-[var(--text-primary)] leading-relaxed">
{`import { createImageHub } from "@imagehub/sdk";

const imagehub = createImageHub({
  projectId: process.env.IMAGEHUB_PROJECT_ID!,
  apiKey: process.env.IMAGEHUB_API_KEY!,
  baseUrl: process.env.IMAGEHUB_BASE_URL!,
});

// Query your project's Neon PostgreSQL database
const { data } = await imagehub.database
  .from("products")
  .eq("active", true)
  .select("id, name, price");

// Upload media to your project's Cloudinary folder
const { file } = await imagehub.storage.upload(fileBlob);`}
            </pre>
          </div>
        </div>

        {/* Core Capabilities */}
        <section className="mt-20 border-t border-[var(--border-subtle)] pt-12">
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-2">
              <Database className="h-5 w-5 text-[var(--accent-text)]" aria-hidden="true" />
              <h2 className="text-sm font-semibold">Bring Your Own Neon</h2>
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                Connect your Neon API key to automatically provision isolated PostgreSQL projects with parameterized query APIs.
              </p>
            </div>
            <div className="space-y-2">
              <HardDrive className="h-5 w-5 text-[var(--accent-text)]" aria-hidden="true" />
              <h2 className="text-sm font-semibold">Bring Your Own Cloudinary</h2>
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                Organize each website into its own Cloudinary folder with atomic upload reservations and magic-byte verification.
              </p>
            </div>
            <div className="space-y-2">
              <KeyRound className="h-5 w-5 text-[var(--accent-text)]" aria-hidden="true" />
              <h2 className="text-sm font-semibold">Unified API Keys</h2>
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                Scoped, rotatable HMAC-SHA256 keys that authenticate both database and media requests for a single project.
              </p>
            </div>
            <div className="space-y-2">
              <ShieldCheck className="h-5 w-5 text-[var(--accent-text)]" aria-hidden="true" />
              <h2 className="text-sm font-semibold">Tenant-Isolated Encryption</h2>
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                Provider secrets are encrypted with AES-256-GCM bound to your workspace ID and never exposed to browsers.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
