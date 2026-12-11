"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Database,
  HardDrive,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Alert } from "@/components/ui/alert";
import { EmptyState } from "@/components/ui/empty-state";
import { formatRelativeDate } from "@/lib/format";

export interface IntegrationItem {
  id: string;
  provider: "NEON" | "CLOUDINARY";
  integrationName: string;
  organizationId: string | null;
  connectionStatus: string;
  lastValidatedAt: string | null;
  lastError: string | null;
  connectedProjects: number;
  createdAt: string;
}

export function IntegrationsClient({
  initialIntegrations,
}: {
  initialIntegrations: IntegrationItem[];
}) {
  const router = useRouter();
  const [integrations, setIntegrations] = useState(initialIntegrations);
  const [feedback, setFeedback] = useState<{ tone: "success" | "danger"; msg: string } | null>(null);
  const [testingId, setTestingId] = useState<string | null>(null);

  // Connect Neon modal
  const [neonOpen, setNeonOpen] = useState(false);
  const [neonName, setNeonName] = useState("My Neon Account");
  const [neonApiKey, setNeonApiKey] = useState("");
  const [neonOrgId, setNeonOrgId] = useState("");
  const [savingNeon, setSavingNeon] = useState(false);

  // Connect Cloudinary modal
  const [cldOpen, setCldOpen] = useState(false);
  const [cldName, setCldName] = useState("My Cloudinary Account");
  const [cldCloudName, setCldCloudName] = useState("");
  const [cldApiKey, setCldApiKey] = useState("");
  const [cldApiSecret, setCldApiSecret] = useState("");
  const [cldRootFolder, setCldRootFolder] = useState("imagehub");
  const [savingCld, setSavingCld] = useState(false);

  async function handleConnectNeon(e: React.FormEvent) {
    e.preventDefault();
    setSavingNeon(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/integrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "NEON",
          integrationName: neonName,
          apiKey: neonApiKey,
          organizationId: neonOrgId || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ tone: "danger", msg: data.error || "Neon connection failed." });
        return;
      }
      setNeonApiKey("");
      setNeonOrgId("");
      setNeonOpen(false);
      setFeedback({ tone: "success", msg: "Neon account connected and verified." });
      router.refresh();
      const listRes = await fetch("/api/integrations");
      if (listRes.ok) {
        const listData = await listRes.json();
        setIntegrations(listData.integrations);
      }
    } finally {
      setSavingNeon(false);
    }
  }

  async function handleConnectCloudinary(e: React.FormEvent) {
    e.preventDefault();
    setSavingCld(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/integrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "CLOUDINARY",
          integrationName: cldName,
          cloudName: cldCloudName,
          apiKey: cldApiKey,
          apiSecret: cldApiSecret,
          rootFolder: cldRootFolder,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ tone: "danger", msg: data.error || "Cloudinary connection failed." });
        return;
      }
      setCldCloudName("");
      setCldApiKey("");
      setCldApiSecret("");
      setCldOpen(false);
      setFeedback({ tone: "success", msg: "Cloudinary account connected and verified." });
      router.refresh();
      const listRes = await fetch("/api/integrations");
      if (listRes.ok) {
        const listData = await listRes.json();
        setIntegrations(listData.integrations);
      }
    } finally {
      setSavingCld(false);
    }
  }

  async function handleTest(id: string) {
    setTestingId(id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/integrations/${id}`, { method: "POST" });
      const data = await res.json();
      setIntegrations((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                connectionStatus: data.connectionStatus || (data.healthy ? "CONNECTED" : "ERROR"),
                lastValidatedAt: data.lastValidatedAt ?? item.lastValidatedAt,
                lastError: data.error ?? null,
              }
            : item
        )
      );
      setFeedback({
        tone: data.healthy ? "success" : "danger",
        msg: data.healthy ? "Connection verified successfully." : data.error || "Verification failed.",
      });
    } finally {
      setTestingId(null);
    }
  }

  async function handleDisconnect(item: IntegrationItem) {
    const res = await fetch(`/api/integrations/${item.id}`, { method: "DELETE" });
    const data = await res.json();
    if (res.status === 409 && data.requiresConfirmation) {
      const confirmed = window.confirm(
        `${item.integrationName} is used by ${data.activeProjects} project(s). Disconnecting will prevent those projects from provisioning or uploading. Continue?`
      );
      if (!confirmed) return;
      const forced = await fetch(`/api/integrations/${item.id}?force=true`, {
        method: "DELETE",
      });
      if (forced.ok) {
        setIntegrations((prev) => prev.filter((i) => i.id !== item.id));
        setFeedback({ tone: "success", msg: "Integration disconnected." });
      }
      return;
    }

    if (res.ok) {
      setIntegrations((prev) => prev.filter((i) => i.id !== item.id));
      setFeedback({ tone: "success", msg: "Integration disconnected." });
    } else {
      setFeedback({ tone: "danger", msg: data.error || "Failed to disconnect." });
    }
  }

  const neonList = integrations.filter((i) => i.provider === "NEON");
  const cldList = integrations.filter((i) => i.provider === "CLOUDINARY");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            Provider Integrations
          </h1>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Connect your own Neon and Cloudinary accounts. Credentials are encrypted with AES-256-GCM bound to your workspace.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => setNeonOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            <span>Connect Neon</span>
          </Button>
          <Button size="sm" variant="primary" onClick={() => setCldOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            <span>Connect Cloudinary</span>
          </Button>
        </div>
      </div>

      {feedback && <Alert tone={feedback.tone}>{feedback.msg}</Alert>}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Neon Section */}
        <Card>
          <CardHeader
            title="Neon PostgreSQL"
            description="Provisions isolated PostgreSQL projects via Neon API v2."
          />
          <CardBody className="space-y-3">
            {neonList.length === 0 ? (
              <EmptyState
                icon={Database}
                title="No Neon account connected"
                description="Connect your Neon API key to provision per-project PostgreSQL databases."
                action={
                  <Button size="sm" variant="secondary" onClick={() => setNeonOpen(true)}>
                    Connect Neon
                  </Button>
                }
              />
            ) : (
              neonList.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-3 rounded-md border border-[var(--border-subtle)] p-3.5"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm">{item.integrationName}</span>
                      <Badge
                        tone={item.connectionStatus === "CONNECTED" ? "success" : "danger"}
                        withIcon
                      >
                        {item.connectionStatus}
                      </Badge>
                    </div>
                    <p className="font-mono text-xs text-[var(--text-muted)]">
                      Org: {item.organizationId || "Default"} · {item.connectedProjects} project(s)
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Verified:{" "}
                      {item.lastValidatedAt ? formatRelativeDate(item.lastValidatedAt) : "Never"}
                    </p>
                  </div>
                  <div className="flex gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      loading={testingId === item.id}
                      onClick={() => handleTest(item.id)}
                      aria-label="Test Neon connection"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDisconnect(item)}
                      aria-label="Disconnect Neon"
                      className="text-[var(--danger)] hover:bg-[var(--danger-bg)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardBody>
        </Card>

        {/* Cloudinary Section */}
        <Card>
          <CardHeader
            title="Cloudinary Storage"
            description="Stores project images and videos in isolated folders."
          />
          <CardBody className="space-y-3">
            {cldList.length === 0 ? (
              <EmptyState
                icon={HardDrive}
                title="No Cloudinary account connected"
                description="Connect your Cloudinary cloud name, API key, and secret to enable media storage."
                action={
                  <Button size="sm" variant="primary" onClick={() => setCldOpen(true)}>
                    Connect Cloudinary
                  </Button>
                }
              />
            ) : (
              cldList.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-3 rounded-md border border-[var(--border-subtle)] p-3.5"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm">{item.integrationName}</span>
                      <Badge
                        tone={item.connectionStatus === "CONNECTED" ? "success" : "danger"}
                        withIcon
                      >
                        {item.connectionStatus}
                      </Badge>
                    </div>
                    <p className="font-mono text-xs text-[var(--text-muted)]">
                      {item.connectedProjects} project(s)
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Verified:{" "}
                      {item.lastValidatedAt ? formatRelativeDate(item.lastValidatedAt) : "Never"}
                    </p>
                  </div>
                  <div className="flex gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      loading={testingId === item.id}
                      onClick={() => handleTest(item.id)}
                      aria-label="Test Cloudinary connection"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDisconnect(item)}
                      aria-label="Disconnect Cloudinary"
                      className="text-[var(--danger)] hover:bg-[var(--danger-bg)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardBody>
        </Card>
      </div>

      {/* Connect Neon Modal */}
      <Modal
        open={neonOpen}
        onClose={() => setNeonOpen(false)}
        title="Connect Neon Account"
        description="Your Neon API key is validated and encrypted before storage."
      >
        <form onSubmit={handleConnectNeon} className="space-y-4">
          <Input
            label="Integration Name"
            value={neonName}
            onChange={(e) => setNeonName(e.target.value)}
            required
          />
          <Input
            label="Neon API Key"
            type="password"
            placeholder="napi_..."
            value={neonApiKey}
            onChange={(e) => setNeonApiKey(e.target.value)}
            required
          />
          <Input
            label="Neon Organization ID"
            optional
            placeholder="org-..."
            value={neonOrgId}
            onChange={(e) => setNeonOrgId(e.target.value)}
            helperText="Leave blank to auto-select your default Neon organization."
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setNeonOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={savingNeon}>
              Validate & Connect
            </Button>
          </div>
        </form>
      </Modal>

      {/* Connect Cloudinary Modal */}
      <Modal
        open={cldOpen}
        onClose={() => setCldOpen(false)}
        title="Connect Cloudinary Account"
        description="API Secret is encrypted with AES-256-GCM and never sent back to the browser."
      >
        <form onSubmit={handleConnectCloudinary} className="space-y-4">
          <Input
            label="Integration Name"
            value={cldName}
            onChange={(e) => setCldName(e.target.value)}
            required
          />
          <Input
            label="Cloud Name"
            placeholder="dxxxxxxxx"
            value={cldCloudName}
            onChange={(e) => setCldCloudName(e.target.value)}
            required
          />
          <Input
            label="API Key"
            placeholder="123456789012345"
            value={cldApiKey}
            onChange={(e) => setCldApiKey(e.target.value)}
            required
          />
          <Input
            label="API Secret"
            type="password"
            value={cldApiSecret}
            onChange={(e) => setCldApiSecret(e.target.value)}
            required
          />
          <Input
            label="Root Folder"
            value={cldRootFolder}
            onChange={(e) => setCldRootFolder(e.target.value)}
            helperText="Projects will be created inside <rootFolder>/<project-slug>."
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCldOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={savingCld}>
              Validate & Connect
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
