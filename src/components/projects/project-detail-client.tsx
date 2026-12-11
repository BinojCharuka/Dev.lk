"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Database,
  HardDrive,
  KeyRound,
  Settings,
  RefreshCw,
  Copy,
  Check,
  Plus,
  RotateCw,
  Ban,
  Trash2,
  Activity,
  BarChart3,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { StatusBadge, Badge } from "@/components/ui/badge";
import { ProgressBar } from "@/components/ui/progress-bar";
import { Alert } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/empty-state";
import { formatBytes, formatRelativeDate } from "@/lib/format";

type TabId = "overview" | "database" | "storage" | "api-keys" | "settings";

interface ApiKeyItem {
  id: string;
  name: string;
  keyPrefix: string;
  permissions: string[];
  status: string;
  lastUsedAt: string | null;
  createdAt: string;
}

interface MediaAssetItem {
  id: string;
  publicId: string;
  filename: string;
  resourceType: string;
  format: string;
  bytes: number;
  width: number | null;
  height: number | null;
  secureUrl: string;
  createdAt: string;
}

export interface ProjectDetailData {
  id: string;
  publicId: string;
  name: string;
  slug: string;
  description: string | null;
  status: string;
  provisioningError: string | null;
  createdAt: string;
  database: {
    id: string;
    provider: string;
    neonProjectId: string | null;
    neonBranchId: string | null;
    neonEndpointId: string | null;
    neonDatabaseName: string;
    region: string;
    quotaBytes: number;
    usedBytes: number;
    usageMeasuredAt: string | null;
    usageSource: string;
    status: string;
    lastError: string | null;
  } | null;
  storage: {
    id: string;
    provider: string;
    folderPath: string;
    quotaBytes: number;
    usedBytes: number;
    reservedBytes: number;
    availableBytes: number;
    assetCount: number;
    imageCount: number;
    videoCount: number;
    otherCount: number;
    lastSyncedAt: string | null;
    status: string;
    lastError: string | null;
  } | null;
}

export function ProjectDetailClient({
  initialProject,
  initialApiKeys,
  initialAssets,
}: {
  initialProject: ProjectDetailData;
  initialApiKeys: ApiKeyItem[];
  initialAssets: MediaAssetItem[];
}) {
  const router = useRouter();
  const [project, setProject] = useState(initialProject);
  const [apiKeys, setApiKeys] = useState(initialApiKeys);
  const [assets, setAssets] = useState(initialAssets);
  const [tab, setTab] = useState<TabId>("overview");
  const [copied, setCopied] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: "success" | "danger"; msg: string } | null>(null);

  // Database sync state
  const [syncingDb, setSyncingDb] = useState(false);
  const [dbHealth, setDbHealth] = useState<{ healthy: boolean; latencyMs: number | null; error?: string } | null>(null);

  // Storage reconcile state
  const [reconciling, setReconciling] = useState(false);

  // API Key modal state
  const [createKeyOpen, setCreateKeyOpen] = useState(false);
  const [newKeyName, setNewKeyName] = useState("");
  const [creatingKey, setCreatingKey] = useState(false);
  const [revealedKey, setRevealedKey] = useState<string | null>(null);

  // Settings form state
  const [editName, setEditName] = useState(project.name);
  const [editDesc, setEditDesc] = useState(project.description || "");
  const [editDbQuotaMb, setEditDbQuotaMb] = useState(
    project.database ? Math.round(project.database.quotaBytes / (1024 * 1024)) : 500
  );
  const [editStorageQuotaMb, setEditStorageQuotaMb] = useState(
    project.storage ? Math.round(project.storage.quotaBytes / (1024 * 1024)) : 500
  );
  const [savingSettings, setSavingSettings] = useState(false);
  const [retrying, setRetrying] = useState(false);

  function copy(label: string, val: string) {
    navigator.clipboard.writeText(val);
    setCopied(label);
    setTimeout(() => setCopied(null), 2000);
  }

  async function handleRetryProvisioning() {
    setRetrying(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/projects/${project.id}/retry`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ tone: "danger", msg: data.error || "Retry failed." });
        return;
      }
      setProject(data.project);
      setFeedback({ tone: "success", msg: "Provisioning status updated." });
      router.refresh();
    } finally {
      setRetrying(false);
    }
  }

  async function handleSyncDatabase() {
    setSyncingDb(true);
    setFeedback(null);
    try {
      const [healthRes, syncRes] = await Promise.all([
        fetch(`/api/admin/projects/${project.id}/database`),
        fetch(`/api/admin/projects/${project.id}/database`, { method: "POST" }),
      ]);
      if (healthRes.ok) {
        const h = await healthRes.json();
        setDbHealth(h.health);
      }
      if (syncRes.ok) {
        const s = await syncRes.json();
        setProject((prev) =>
          prev.database
            ? {
                ...prev,
                database: {
                  ...prev.database,
                  usedBytes: s.usedBytes,
                  usageSource: s.usageSource,
                  usageMeasuredAt: s.usageMeasuredAt,
                },
              }
            : prev
        );
        setFeedback({ tone: "success", msg: "Database usage & health synced." });
      } else {
        const err = await syncRes.json();
        setFeedback({ tone: "danger", msg: err.error || "Failed to sync database usage." });
      }
    } finally {
      setSyncingDb(false);
    }
  }

  async function handleReconcileStorage() {
    setReconciling(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/projects/${project.id}/storage`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ tone: "danger", msg: data.error || "Reconciliation failed." });
        return;
      }
      setFeedback({
        tone: "success",
        msg: `Reconciled storage. Released ${data.releasedReservations} expired reservations.`,
      });
      router.refresh();
    } finally {
      setReconciling(false);
    }
  }

  async function handleDeleteAsset(assetId: string) {
    const res = await fetch(
      `/api/admin/projects/${project.id}/storage?assetId=${encodeURIComponent(assetId)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setAssets((prev) => prev.filter((a) => a.id !== assetId));
      setFeedback({ tone: "success", msg: "File deleted and storage quota reconciled." });
      router.refresh();
    } else {
      setFeedback({ tone: "danger", msg: "Failed to delete file." });
    }
  }

  async function handleCreateKey(e: React.FormEvent) {
    e.preventDefault();
    if (!newKeyName.trim()) return;
    setCreatingKey(true);
    try {
      const res = await fetch(`/api/admin/projects/${project.id}/api-keys`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newKeyName.trim(),
          permissions: ["db:read", "db:write", "storage:read", "storage:write"],
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setApiKeys((prev) => [data.apiKey, ...prev]);
        setRevealedKey(data.rawKey);
        setNewKeyName("");
        setCreateKeyOpen(false);
      } else {
        setFeedback({ tone: "danger", msg: data.error || "Failed to create API key." });
      }
    } finally {
      setCreatingKey(false);
    }
  }

  async function handleRotateKey(keyId: string) {
    const res = await fetch(`/api/admin/projects/${project.id}/api-keys/${keyId}`, {
      method: "POST",
    });
    const data = await res.json();
    if (res.ok) {
      setApiKeys((prev) => [
        data.apiKey,
        ...prev.map((k) => (k.id === keyId ? { ...k, status: "REVOKED" } : k)),
      ]);
      setRevealedKey(data.rawKey);
      setFeedback({ tone: "success", msg: "API key rotated. Save the new secret below." });
    }
  }

  async function handleRevokeKey(keyId: string) {
    const res = await fetch(`/api/admin/projects/${project.id}/api-keys/${keyId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setApiKeys((prev) =>
        prev.map((k) => (k.id === keyId ? { ...k, status: "REVOKED" } : k))
      );
      setFeedback({ tone: "success", msg: "API key revoked." });
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName.trim(),
          description: editDesc.trim(),
          databaseQuotaMb: editDbQuotaMb,
          storageQuotaMb: editStorageQuotaMb,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setProject(data.project);
        setFeedback({ tone: "success", msg: "Project settings updated." });
        router.refresh();
      } else {
        setFeedback({ tone: "danger", msg: data.error || "Failed to update settings." });
      }
    } finally {
      setSavingSettings(false);
    }
  }

  const tabs: Array<{ id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "overview", label: "Overview", icon: BarChart3 },
    { id: "database", label: "Database", icon: Database },
    { id: "storage", label: "Storage", icon: HardDrive },
    { id: "api-keys", label: "API Keys", icon: KeyRound },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
              {project.name}
            </h1>
            <StatusBadge status={project.status} />
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
            <span className="font-mono">{project.publicId}</span>
            <button
              type="button"
              onClick={() => copy("publicId", project.publicId)}
              aria-label="Copy Project ID"
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-[var(--bg-sunken)] cursor-pointer"
            >
              {copied === "publicId" ? (
                <Check className="h-3 w-3 text-[var(--success)]" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
              <span>{copied === "publicId" ? "Copied" : "Copy ID"}</span>
            </button>
          </div>
        </div>

        {project.status === "FAILED" && (
          <Button variant="primary" size="sm" loading={retrying} onClick={handleRetryProvisioning}>
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Retry Provisioning</span>
          </Button>
        )}
      </div>

      {project.provisioningError && (
        <Alert tone="warning" title="Provisioning issue">
          {project.provisioningError}
        </Alert>
      )}

      {feedback && (
        <Alert tone={feedback.tone}>{feedback.msg}</Alert>
      )}

      {revealedKey && (
        <Alert tone="success" title="New API Key Generated (Shown Once)">
          <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
            <code className="font-mono text-xs break-all">{revealedKey}</code>
            <Button size="sm" variant="secondary" onClick={() => copy("revealed", revealedKey)}>
              {copied === "revealed" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied === "revealed" ? "Copied" : "Copy Secret"}</span>
            </Button>
          </div>
        </Alert>
      )}

      {/* Tabs */}
      <div className="border-b border-[var(--border-subtle)] overflow-x-auto">
        <div className="flex gap-1" role="tablist" aria-label="Project sections">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-2 border-b-2 px-3.5 py-2.5 text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? "border-[var(--accent)] text-[var(--accent-text)]"
                    : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content */}
      {tab === "overview" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader
              title="Database Service (Neon)"
              description="Separate PostgreSQL allocation and measured usage."
              action={project.database && <StatusBadge status={project.database.status} />}
            />
            <CardBody className="space-y-4">
              {project.database ? (
                <>
                  <ProgressBar
                    value={project.database.usedBytes}
                    max={project.database.quotaBytes}
                    label="Database Storage"
                    sublabel={`${formatBytes(project.database.usedBytes)} / ${formatBytes(project.database.quotaBytes)}`}
                  />
                  <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                    <span>Region: <code className="font-mono">{project.database.region}</code></span>
                    <Badge tone="neutral">{project.database.usageSource}</Badge>
                  </div>
                </>
              ) : (
                <p className="text-xs text-[var(--text-muted)]">No database configured.</p>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="File Storage Service (Cloudinary)"
              description="Isolated folder namespace and atomic upload reservations."
              action={project.storage && <StatusBadge status={project.storage.status} />}
            />
            <CardBody className="space-y-4">
              {project.storage ? (
                <>
                  <ProgressBar
                    value={project.storage.usedBytes + project.storage.reservedBytes}
                    max={project.storage.quotaBytes}
                    label="File Storage"
                    sublabel={`${formatBytes(project.storage.usedBytes)} used · ${formatBytes(project.storage.reservedBytes)} reserved / ${formatBytes(project.storage.quotaBytes)}`}
                  />
                  <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                    <span>Folder: <code className="font-mono">{project.storage.folderPath}</code></span>
                    <span className="tabular-nums">{project.storage.assetCount} files</span>
                  </div>
                </>
              ) : (
                <p className="text-xs text-[var(--text-muted)]">No storage configured.</p>
              )}
            </CardBody>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader
              title="Website SDK Quickstart"
              description="Use these server-side environment variables in your website."
            />
            <CardBody>
              <pre className="overflow-x-auto rounded-md border border-[var(--border-subtle)] bg-[var(--bg-sunken)] p-4 font-mono text-xs text-[var(--text-primary)] leading-relaxed">
{`# .env.local (Server-side only — never expose IMAGEHUB_API_KEY in client bundles)
IMAGEHUB_PROJECT_ID=${project.publicId}
IMAGEHUB_API_KEY=ih_live_your_secret_key

// server.ts
import { createImageHub } from "@imagehub/sdk";

export const imagehub = createImageHub({
  projectId: process.env.IMAGEHUB_PROJECT_ID!,
  apiKey: process.env.IMAGEHUB_API_KEY!,
});`}
              </pre>
            </CardBody>
          </Card>
        </div>
      )}

      {tab === "database" && (
        <Card>
          <CardHeader
            title="Neon PostgreSQL Configuration"
            description="Credentials and connection strings are encrypted at rest and never exposed in the UI."
            action={
              <Button size="sm" variant="secondary" loading={syncingDb} onClick={handleSyncDatabase}>
                <Activity className="h-3.5 w-3.5" />
                <span>Check Health & Sync Usage</span>
              </Button>
            }
          />
          <CardBody className="space-y-4">
            {project.database ? (
              <>
                {dbHealth && (
                  <Alert tone={dbHealth.healthy ? "success" : "danger"}>
                    {dbHealth.healthy
                      ? `Connection healthy (${dbHealth.latencyMs}ms latency)`
                      : `Health check failed: ${dbHealth.error || "Unable to connect"}`}
                  </Alert>
                )}
                <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-sm">
                  <div className="rounded-md border border-[var(--border-subtle)] p-3">
                    <dt className="text-xs text-[var(--text-muted)]">Neon Project ID</dt>
                    <dd className="mt-1 font-mono text-xs text-[var(--text-primary)]">
                      {project.database.neonProjectId || "Not provisioned"}
                    </dd>
                  </div>
                  <div className="rounded-md border border-[var(--border-subtle)] p-3">
                    <dt className="text-xs text-[var(--text-muted)]">Database & Region</dt>
                    <dd className="mt-1 font-mono text-xs text-[var(--text-primary)]">
                      {project.database.neonDatabaseName} · {project.database.region}
                    </dd>
                  </div>
                  <div className="rounded-md border border-[var(--border-subtle)] p-3">
                    <dt className="text-xs text-[var(--text-muted)]">Usage Measurement</dt>
                    <dd className="mt-1 font-mono text-xs tabular-nums text-[var(--text-primary)]">
                      {formatBytes(project.database.usedBytes)} ({project.database.usageSource})
                    </dd>
                  </div>
                  <div className="rounded-md border border-[var(--border-subtle)] p-3">
                    <dt className="text-xs text-[var(--text-muted)]">Logical Allocation</dt>
                    <dd className="mt-1 font-mono text-xs tabular-nums text-[var(--text-primary)]">
                      {formatBytes(project.database.quotaBytes)}
                    </dd>
                  </div>
                </dl>
              </>
            ) : (
              <p className="text-xs text-[var(--text-muted)]">No database record.</p>
            )}
          </CardBody>
        </Card>
      )}

      {tab === "storage" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[var(--text-muted)]">
              Folder: <code className="font-mono text-[var(--text-primary)]">{project.storage?.folderPath}</code>
            </div>
            <Button size="sm" variant="secondary" loading={reconciling} onClick={handleReconcileStorage}>
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Reconcile Reservations</span>
            </Button>
          </div>

          {assets.length === 0 ? (
            <EmptyState
              icon={HardDrive}
              title="No media files uploaded yet"
              description="Files uploaded via the Unified Storage API or @imagehub/sdk will appear here."
            />
          ) : (
            <div className="overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-sunken)]/60 text-xs font-medium text-[var(--text-muted)]">
                    <tr>
                      <th className="px-4 py-2.5">File</th>
                      <th className="px-4 py-2.5">Type</th>
                      <th className="px-4 py-2.5 text-right">Size</th>
                      <th className="px-4 py-2.5 text-right">Uploaded</th>
                      <th className="px-4 py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {assets.map((a) => (
                      <tr key={a.id}>
                        <td className="px-4 py-3">
                          <a
                            href={a.secureUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="font-medium text-[var(--accent-text)] hover:underline"
                          >
                            {a.filename}
                          </a>
                          <p className="font-mono text-[11px] text-[var(--text-muted)]">{a.publicId}</p>
                        </td>
                        <td className="px-4 py-3">
                          <Badge tone="neutral">{a.resourceType}</Badge>
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                          {formatBytes(a.bytes)}
                        </td>
                        <td className="px-4 py-3 text-right text-xs text-[var(--text-muted)]">
                          {formatRelativeDate(a.createdAt)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`Delete ${a.filename}`}
                            onClick={() => handleDeleteAsset(a.id)}
                            className="text-[var(--danger)] hover:bg-[var(--danger-bg)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === "api-keys" && (
        <Card>
          <CardHeader
            title="Project API Keys"
            description="Only key prefixes and cryptographic hashes are stored."
            action={
              <Button size="sm" variant="primary" onClick={() => setCreateKeyOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                <span>Generate Key</span>
              </Button>
            }
          />
          <CardBody className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-sunken)]/60 text-xs font-medium text-[var(--text-muted)]">
                  <tr>
                    <th className="px-5 py-2.5">Name</th>
                    <th className="px-4 py-2.5">Prefix</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5">Last Used</th>
                    <th className="px-5 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {apiKeys.map((k) => (
                    <tr key={k.id}>
                      <td className="px-5 py-3 font-medium">{k.name}</td>
                      <td className="px-4 py-3 font-mono text-xs text-[var(--text-muted)]">
                        {k.keyPrefix}...
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={k.status} />
                      </td>
                      <td className="px-4 py-3 text-xs text-[var(--text-muted)]">
                        {k.lastUsedAt ? formatRelativeDate(k.lastUsedAt) : "Never"}
                      </td>
                      <td className="px-5 py-3 text-right">
                        {k.status === "ACTIVE" && (
                          <div className="inline-flex gap-1.5">
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => handleRotateKey(k.id)}
                            >
                              <RotateCw className="h-3.5 w-3.5" />
                              <span>Rotate</span>
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleRevokeKey(k.id)}
                              className="text-[var(--danger)] hover:bg-[var(--danger-bg)]"
                            >
                              <Ban className="h-3.5 w-3.5" />
                              <span>Revoke</span>
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardBody>
        </Card>
      )}

      {tab === "settings" && (
        <Card>
          <CardHeader
            title="Project Settings & Quotas"
            description="Update project metadata or adjust logical resource allocations."
          />
          <CardBody>
            <form onSubmit={handleSaveSettings} className="max-w-md space-y-4">
              <Input
                label="Project Name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                required
              />
              <Input
                label="Description"
                optional
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
              />
              <Input
                label="Logical Database Quota (MB)"
                type="number"
                min={50}
                max={102400}
                value={editDbQuotaMb}
                onChange={(e) => setEditDbQuotaMb(Number(e.target.value) || 500)}
              />
              <Input
                label="Logical File Storage Quota (MB)"
                type="number"
                min={50}
                max={102400}
                value={editStorageQuotaMb}
                onChange={(e) => setEditStorageQuotaMb(Number(e.target.value) || 500)}
              />
              <Button type="submit" variant="primary" loading={savingSettings}>
                Save Changes
              </Button>
            </form>
          </CardBody>
        </Card>
      )}

      <Modal
        open={createKeyOpen}
        onClose={() => setCreateKeyOpen(false)}
        title="Generate API Key"
        description="Create a new server-side API key scoped to this project."
      >
        <form onSubmit={handleCreateKey} className="space-y-4">
          <Input
            label="Key Name"
            placeholder="e.g. Production Vercel App"
            value={newKeyName}
            onChange={(e) => setNewKeyName(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCreateKeyOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={creatingKey}>
              Generate Key
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
