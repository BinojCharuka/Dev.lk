"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Layers, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";

export default function SetupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [instanceName, setInstanceName] = useState("ImageHub");
  const [allowPublicRegistration, setAllowPublicRegistration] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          password,
          instanceName,
          allowPublicRegistration,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to complete setup.");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error during setup.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[var(--accent)] text-[var(--on-accent)]">
            <Layers className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight">
              ImageHub Self-Hosted Setup
            </h1>
            <p className="text-xs text-[var(--text-muted)]">
              Create your instance owner account and initial configuration.
            </p>
          </div>
        </div>

        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <Alert tone="danger" title="Setup error">
                {error}
              </Alert>
            )}

            <Input
              label="Owner Name"
              placeholder="Alex Rivera"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <Input
              label="Owner Email"
              type="email"
              placeholder="owner@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <Input
              label="Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              helperText="Minimum 12 characters. Hashed with Argon2id."
              required
            />
            <Input
              label="Instance Name"
              value={instanceName}
              onChange={(e) => setInstanceName(e.target.value)}
              required
            />

            <label className="flex items-start gap-2.5 rounded-md border border-[var(--border-subtle)] p-3 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={allowPublicRegistration}
                onChange={(e) => setAllowPublicRegistration(e.target.checked)}
                className="mt-0.5"
              />
              <div>
                <span className="font-medium text-[var(--text-primary)]">
                  Allow public developer registration
                </span>
                <p className="mt-0.5 text-[var(--text-muted)]">
                  Leave unchecked for a private single-owner instance. You can change this later in Settings.
                </p>
              </div>
            </label>

            <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>Complete Instance Setup</span>
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
