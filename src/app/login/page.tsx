import React, { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DevLKIcon, DevLKWordmark } from "@/components/brand/devlk-brand";
import { getCurrentSession } from "@/lib/auth";
import { getInstanceSettings, needsFirstRunSetup } from "@/lib/deployment";
import { LoginForm } from "@/components/auth/login-form";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await needsFirstRunSetup()) {
    redirect("/setup");
  }

  const session = await getCurrentSession();
  if (session) {
    redirect("/dashboard");
  }

  const settings = await getInstanceSettings();

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] px-4 py-12">
      <div className="w-full max-w-sm space-y-6">
        <div className="flex items-center gap-3">
          <DevLKIcon className="h-9 w-9 shrink-0" />
          <div>
            <div className="flex items-center gap-2">
              <DevLKWordmark className="h-5 w-auto" />
              <span className="text-sm font-semibold text-[var(--text-primary)]">
                {settings.instanceName}
              </span>
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              Developer BaaS Control Plane
            </p>
          </div>
        </div>

        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
          <div className="mb-5">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Sign In
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Access your workspace, provider integrations, and projects.
            </p>
          </div>

          <Suspense fallback={<div className="h-40 animate-pulse rounded-md bg-[var(--bg-sunken)]" />}>
            <LoginForm />
          </Suspense>

          <div className="mt-4 flex items-center justify-between text-xs">
            <Link
              href="/forgot-password"
              className="text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:underline"
            >
              Forgot password?
            </Link>
            {settings.allowPublicRegistration && (
              <Link
                href="/register"
                className="font-medium text-[var(--accent-text)] hover:underline"
              >
                Create account
              </Link>
            )}
          </div>
        </div>

        <p className="text-center text-xs text-[var(--text-muted)]">
          Protected by Argon2id, HTTP-only session cookies, and rate limiting.
        </p>
      </div>
    </div>
  );
}
