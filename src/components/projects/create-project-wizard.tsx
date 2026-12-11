"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  Database,
  HardDrive,
  ArrowLeft,
  ArrowRight,
  KeyRound,
  AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardBody } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";

const STEPS = [
  { id: 1, title: "Basic Info" },
  { id: 2, title: "Neon DB" },
  { id: 3, title: "Cloudinary" },
  { id: 4, title: "Review" },
  { id: 5, title: "Credentials" },
];

const STORAGE_PRESETS = [
  { label: "100 MB", value: 100 },
  { label: "250 MB", value: 250 },
  { label: "500 MB (Default)", value: 500 },
  { label: "1 GB", value: 1024 },
  { label: "2 GB", value: 2048 },
];

const NEON_REGIONS = [
  { value: "aws-us-east-1", label: "US East (N. Virginia) — aws-us-east-1" },
  { value: "aws-us-west-2", label: "US West (Oregon) — aws-us-west-2" },
  { value: "aws-eu-central-1", label: "Europe (Frankfurt) — aws-eu-central-1" },
  { value: "aws-ap-southeast-1", label: "Asia Pacific (Singapore) — aws-ap-southeast-1" },
];

interface IntegrationOption {
  id: string;
  name: string;
  status: string;
}

interface CreatedResult {
  project: {
    id: string;
    publicId: string;
    name: string;
    status: string;
    provisioningError: string | null;
  };
  initialApiKey: {
    id: string;
    name: string;
    keyPrefix: string;
    rawKey: string;
  };
  provisioning: {
    neonReady: boolean;
    cloudinaryReady: boolean;
    errors: string[];
  };
}

export function CreateProjectWizard({
  neonIntegrations = [],
  cloudinaryIntegrations = [],
}: {
  neonIntegrations?: IntegrationOption[];
  cloudinaryIntegrations?: IntegrationOption[];
}) {
  const [step, setStep] = useState(1);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [neonIntegrationId, setNeonIntegrationId] = useState(
    neonIntegrations[0]?.id || ""
  );
  const [cloudinaryIntegrationId, setCloudinaryIntegrationId] = useState(
    cloudinaryIntegrations[0]?.id || ""
  );
  const [region, setRegion] = useState("aws-us-east-1");
  const [databaseQuotaMb, setDatabaseQuotaMb] = useState(500);
  const [storageQuotaMb, setStorageQuotaMb] = useState(500);
  const [customStorageMb, setCustomStorageMb] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<CreatedResult | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  function copyText(label: string, text: string) {
    navigator.clipboard.writeText(text);
    setCopiedField(label);
    setTimeout(() => setCopiedField(null), 2000);
  }

  function nextStep() {
    setError(null);
    if (step === 1 && name.trim().length < 2) {
      setError("Project name must be at least 2 characters.");
      return;
    }
    if (step === 2 && (databaseQuotaMb < 50 || databaseQuotaMb > 102400)) {
      setError("Database allocation must be between 50 MB and 100 GB.");
      return;
    }
    if (step === 3 && (storageQuotaMb < 50 || storageQuotaMb > 102400)) {
      setError("File storage allocation must be between 50 MB and 100 GB.");
      return;
    }
    setStep((s) => Math.min(4, s + 1));
  }

  async function handleCreate() {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim(),
          neonIntegrationId: neonIntegrationId || undefined,
          cloudinaryIntegrationId: cloudinaryIntegrationId || undefined,
          region,
          databaseQuotaMb,
          storageQuotaMb,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to provision project.");
        return;
      }
      setCreated(data);
      setStep(5);
    } catch {
      setError("Network error while creating project.");
    } finally {
      setSubmitting(false);
    }
  }

  const selectedNeonName =
    neonIntegrations.find((n) => n.id === neonIntegrationId)?.name || "Not selected";
  const selectedCldName =
    cloudinaryIntegrations.find((c) => c.id === cloudinaryIntegrationId)?.name ||
    "Not selected";

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <nav aria-label="Project creation steps" className="flex items-center justify-between gap-2">
        {STEPS.map((s) => {
          const active = step === s.id;
          const completed = step > s.id;
          return (
            <div key={s.id} className="flex flex-1 items-center gap-2">
              <div
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold border ${
                  completed
                    ? "bg-[var(--accent)] border-[var(--accent)] text-[var(--on-accent)]"
                    : active
                      ? "border-[var(--accent)] text-[var(--accent-text)] bg-[var(--accent-subtle)]"
                      : "border-[var(--border-strong)] text-[var(--text-muted)] bg-[var(--bg-surface)]"
                }`}
              >
                {completed ? <Check className="h-3.5 w-3.5" /> : s.id}
              </div>
              <span
                className={`hidden text-xs sm:inline ${
                  active
                    ? "font-semibold text-[var(--text-primary)]"
                    : "text-[var(--text-muted)]"
                }`}
              >
                {s.title}
              </span>
            </div>
          );
        })}
      </nav>

      {error && (
        <Alert tone="danger" title="Validation or provisioning error">
          {error}
        </Alert>
      )}

      <Card>
        <CardBody className="space-y-5">
          {step === 1 && (
            <>
              <div>
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  Basic Information
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Identify the website or application this ImageHub project will serve.
                </p>
              </div>
              <Input
                label="Project Name"
                placeholder="e.g. Acme Storefront"
                value={name}
                onChange={(e) => setName(e.target.value)}
                helperText="Used to generate your project slug and isolated Cloudinary folder."
                required
              />
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="proj-desc"
                    className="block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Description
                  </label>
                  <span className="text-xs text-[var(--text-muted)]">Optional</span>
                </div>
                <textarea
                  id="proj-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short note about what this website stores..."
                  className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div className="flex items-start gap-3">
                <Database className="mt-0.5 h-5 w-5 text-[var(--accent-text)]" aria-hidden="true" />
                <div>
                  <h2 className="text-base font-semibold text-[var(--text-primary)]">
                    Database Integration & Allocation (Neon)
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                    Select one of your connected Neon integrations to provision an isolated PostgreSQL project.
                  </p>
                </div>
              </div>

              {neonIntegrations.length === 0 ? (
                <Alert tone="warning" title="No Neon integration connected">
                  You have not connected a Neon account yet.{" "}
                  <Link href="/dashboard/integrations" className="underline font-medium">
                    Connect Neon in Integrations
                  </Link>{" "}
                  first, or continue and retry provisioning later.
                </Alert>
              ) : (
                <div className="space-y-1.5">
                  <label
                    htmlFor="neon-int-select"
                    className="block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Neon Integration
                  </label>
                  <select
                    id="neon-int-select"
                    value={neonIntegrationId}
                    onChange={(e) => setNeonIntegrationId(e.target.value)}
                    className="h-9 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                  >
                    {neonIntegrations.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.name} ({n.status})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="neon-region"
                  className="block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Neon Region
                </label>
                <select
                  id="neon-region"
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  className="h-9 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                >
                  {NEON_REGIONS.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>

              <Input
                label="Logical Database Quota (MB)"
                type="number"
                min={50}
                max={102400}
                value={databaseQuotaMb}
                onChange={(e) => setDatabaseQuotaMb(Number(e.target.value) || 500)}
                helperText="Logical quota enforced by ImageHub. Subject to your Neon plan limits."
              />
            </>
          )}

          {step === 3 && (
            <>
              <div className="flex items-start gap-3">
                <HardDrive className="mt-0.5 h-5 w-5 text-[var(--accent-text)]" aria-hidden="true" />
                <div>
                  <h2 className="text-base font-semibold text-[var(--text-primary)]">
                    File Storage Integration (Cloudinary)
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                    Select one of your connected Cloudinary accounts for this project&apos;s folder.
                  </p>
                </div>
              </div>

              {cloudinaryIntegrations.length === 0 ? (
                <Alert tone="warning" title="No Cloudinary integration connected">
                  You have not connected a Cloudinary account yet.{" "}
                  <Link href="/dashboard/integrations" className="underline font-medium">
                    Connect Cloudinary in Integrations
                  </Link>{" "}
                  first.
                </Alert>
              ) : (
                <div className="space-y-1.5">
                  <label
                    htmlFor="cld-int-select"
                    className="block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Cloudinary Integration
                  </label>
                  <select
                    id="cld-int-select"
                    value={cloudinaryIntegrationId}
                    onChange={(e) => setCloudinaryIntegrationId(e.target.value)}
                    className="h-9 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                  >
                    {cloudinaryIntegrations.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.status})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-2">
                <span className="block text-xs font-medium text-[var(--text-secondary)]">
                  Select Logical Storage Limit
                </span>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {STORAGE_PRESETS.map((preset) => {
                    const selected = storageQuotaMb === preset.value && !customStorageMb;
                    return (
                      <button
                        key={preset.value}
                        type="button"
                        onClick={() => {
                          setStorageQuotaMb(preset.value);
                          setCustomStorageMb("");
                        }}
                        className={`rounded-md border px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                          selected
                            ? "border-[var(--accent)] bg-[var(--accent-subtle)] text-[var(--accent-text)]"
                            : "border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-sunken)]"
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <Input
                label="Or Custom Allocation (MB)"
                type="number"
                min={50}
                max={102400}
                placeholder="e.g. 750"
                value={customStorageMb}
                onChange={(e) => {
                  setCustomStorageMb(e.target.value);
                  const num = Number(e.target.value);
                  if (num >= 50) setStorageQuotaMb(num);
                }}
              />
            </>
          )}

          {step === 4 && (
            <>
              <div>
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  Review Configuration
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Confirm details before provisioning Neon and Cloudinary resources.
                </p>
              </div>

              <dl className="divide-y divide-[var(--border-subtle)] rounded-md border border-[var(--border-subtle)] text-sm">
                <div className="flex justify-between px-4 py-2.5">
                  <dt className="text-[var(--text-muted)]">Project Name</dt>
                  <dd className="font-medium text-[var(--text-primary)]">{name}</dd>
                </div>
                <div className="flex justify-between px-4 py-2.5">
                  <dt className="text-[var(--text-muted)]">Neon Integration</dt>
                  <dd className="text-xs font-medium text-[var(--text-primary)]">
                    {selectedNeonName} ({region})
                  </dd>
                </div>
                <div className="flex justify-between px-4 py-2.5">
                  <dt className="text-[var(--text-muted)]">Cloudinary Integration</dt>
                  <dd className="text-xs font-medium text-[var(--text-primary)]">
                    {selectedCldName}
                  </dd>
                </div>
                <div className="flex justify-between px-4 py-2.5">
                  <dt className="text-[var(--text-muted)]">Database Quota</dt>
                  <dd className="font-mono text-xs tabular-nums text-[var(--text-primary)]">
                    {databaseQuotaMb} MB
                  </dd>
                </div>
                <div className="flex justify-between px-4 py-2.5">
                  <dt className="text-[var(--text-muted)]">File Storage Quota</dt>
                  <dd className="font-mono text-xs tabular-nums text-[var(--text-primary)]">
                    {storageQuotaMb} MB
                  </dd>
                </div>
              </dl>
            </>
          )}

          {step === 5 && created && (
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <KeyRound className="mt-0.5 h-5 w-5 text-[var(--accent-text)]" aria-hidden="true" />
                <div>
                  <h2 className="text-base font-semibold text-[var(--text-primary)]">
                    Project Created — Save Your API Key
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                    This secret API key is shown <strong>once</strong>. ImageHub stores only its cryptographic hash.
                  </p>
                </div>
              </div>

              {created.provisioning.errors.length > 0 && (
                <Alert tone="warning" title="Partial provisioning notice">
                  <div className="space-y-1">
                    {created.provisioning.errors.map((err, i) => (
                      <p key={i}>{err}</p>
                    ))}
                  </div>
                </Alert>
              )}

              <div className="space-y-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-sunken)] p-4">
                <div>
                  <span className="text-[11px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
                    IMAGEHUB_PROJECT_ID
                  </span>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <code className="font-mono text-xs text-[var(--text-primary)] break-all">
                      {created.project.publicId}
                    </code>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => copyText("projectId", created.project.publicId)}
                    >
                      {copiedField === "projectId" ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>{copiedField === "projectId" ? "Copied" : "Copy"}</span>
                    </Button>
                  </div>
                </div>

                <div className="border-t border-[var(--border-subtle)] pt-3">
                  <span className="text-[11px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
                    IMAGEHUB_API_KEY (Shown Once)
                  </span>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <code className="font-mono text-xs text-[var(--text-primary)] break-all">
                      {created.initialApiKey.rawKey}
                    </code>
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => copyText("apiKey", created.initialApiKey.rawKey)}
                    >
                      {copiedField === "apiKey" ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>{copiedField === "apiKey" ? "Copied" : "Copy"}</span>
                    </Button>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 rounded-md border border-[var(--warning)]/30 bg-[var(--warning-bg)] px-3 py-2 text-xs text-[var(--warning)]">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Store <code>IMAGEHUB_API_KEY</code> in server-side environment variables only.
                </span>
              </div>

              <div className="flex justify-end pt-2">
                <Link href={`/dashboard/projects/${created.project.id}`}>
                  <Button variant="primary">Open Project Dashboard</Button>
                </Link>
              </div>
            </div>
          )}

          {step < 5 && (
            <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-4">
              {step > 1 ? (
                <Button
                  variant="secondary"
                  onClick={() => setStep((s) => s - 1)}
                  disabled={submitting}
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Back</span>
                </Button>
              ) : (
                <Link href="/dashboard/projects">
                  <Button variant="ghost">Cancel</Button>
                </Link>
              )}

              {step < 4 ? (
                <Button variant="primary" onClick={nextStep}>
                  <span>Continue</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              ) : (
                <Button variant="primary" loading={submitting} onClick={handleCreate}>
                  <span>Create & Provision Project</span>
                </Button>
              )}
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
