"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { UserPlus } from "lucide-react";
import { DevLKIcon, DevLKWordmark } from "@/components/brand/devlk-brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [workspaceName, setWorkspaceName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          password,
          workspaceName: workspaceName.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to create account.");
        return;
      }

      if (data.requiresEmailVerification) {
        setSuccessMsg(
          data.message ||
            "Account created! Check your email for a verification link before signing in."
        );
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error while registering.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] px-4 py-12">
      <div className="w-full max-w-sm space-y-6">
        <div className="flex items-center gap-3">
          <DevLKIcon className="h-9 w-9 shrink-0" />
          <div>
            <div className="flex items-center gap-2">
              <DevLKWordmark className="h-5 w-auto" />
              <span className="text-sm font-semibold">ImageHub</span>
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              Create your developer account
            </p>
          </div>
        </div>

        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
          {successMsg ? (
            <div className="space-y-4">
              <Alert tone="success" title="Check your inbox">
                {successMsg}
              </Alert>
              <Link href="/login">
                <Button variant="primary" className="w-full">
                  Go to Sign In
                </Button>
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {error && (
                <Alert tone="danger" title="Registration failed">
                  {error}
                </Alert>
              )}
              <Input
                label="Full Name"
                placeholder="Jane Doe"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
              <Input
                label="Email Address"
                type="email"
                placeholder="jane@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <Input
                label="Workspace Name"
                optional
                placeholder="Acme Studio"
                value={workspaceName}
                onChange={(e) => setWorkspaceName(e.target.value)}
              />
              <Input
                label="Password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                helperText="Minimum 12 characters."
                required
              />
              <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                <span>Create Account</span>
              </Button>
            </form>
          )}
        </div>

        <p className="text-center text-xs text-[var(--text-muted)]">
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-[var(--accent-text)] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
