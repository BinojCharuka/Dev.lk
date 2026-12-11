"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Layers } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

function VerifyEmailInner() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setMessage("Missing verification token.");
      return;
    }

    fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (res.ok) {
          setStatus("success");
        } else {
          setStatus("error");
          setMessage(data.error || "Verification failed.");
        }
      })
      .catch(() => {
        setStatus("error");
        setMessage("Network error while verifying email.");
      });
  }, [token]);

  if (status === "loading") {
    return <p className="text-xs text-[var(--text-muted)]">Verifying your email...</p>;
  }

  if (status === "error") {
    return (
      <div className="space-y-4">
        <Alert tone="danger" title="Verification failed">
          {message}
        </Alert>
        <Link href="/login">
          <Button variant="secondary" className="w-full">
            Back to Sign In
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Alert tone="success" title="Email verified">
        Your email address has been verified. You can now sign in.
      </Alert>
      <Link href="/login">
        <Button variant="primary" className="w-full">
          Sign in to ImageHub
        </Button>
      </Link>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] px-4 py-12">
      <div className="w-full max-w-sm space-y-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[var(--accent)] text-[var(--on-accent)]">
            <Layers className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight">Email Verification</h1>
            <p className="text-xs text-[var(--text-muted)]">ImageHub Account</p>
          </div>
        </div>
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
          <Suspense fallback={<div className="h-24 animate-pulse rounded bg-[var(--bg-sunken)]" />}>
            <VerifyEmailInner />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
