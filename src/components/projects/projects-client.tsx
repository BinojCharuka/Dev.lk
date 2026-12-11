"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  Plus,
  ExternalLink,
  Trash2,
  FolderKanban,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { Alert } from "@/components/ui/alert";
import { formatBytes, formatRelativeDate } from "@/lib/format";

export interface SerializedProjectRow {
  id: string;
  publicId: string;
  name: string;
  slug: string;
  description: string | null;
  status: string;
  provisioningError: string | null;
  createdAt: string;
  database: {
    quotaBytes: number;
    usedBytes: number;
    region: string;
    status: string;
  } | null;
  storage: {
    quotaBytes: number;
    usedBytes: number;
    reservedBytes: number;
    assetCount: number;
    status: string;
  } | null;
}

export function ProjectsClient({
  initialProjects,
}: {
  initialProjects: SerializedProjectRow[];
}) {
  const router = useRouter();
  const [projects, setProjects] = useState(initialProjects);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [deleteTarget, setDeleteTarget] = useState<SerializedProjectRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filtered = projects.filter((p) => {
    const matchesQuery =
      !search.trim() ||
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.publicId.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === "ALL" || p.status === statusFilter;
    return matchesQuery && matchesStatus;
  });

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/projects/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Failed to delete project.");
        return;
      }
      setProjects((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      setDeleteTarget(null);
      router.refresh();
    } catch {
      setError("Network error while deleting project.");
    } finally {
      setDeleting(false);
    }
  }

  async function handleRetry(projectId: string) {
    setRetryingId(projectId);
    setError(null);
    try {
      const res = await fetch(`/api/admin/projects/${projectId}/retry`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Retry provisioning failed.");
        return;
      }
      setProjects((prev) =>
        prev.map((p) => (p.id === projectId ? data.project : p))
      );
      router.refresh();
    } catch {
      setError("Network error while retrying provisioning.");
    } finally {
      setRetryingId(null);
    }
  }

  return (
    <div className="space-y-5">
      {error && (
        <Alert tone="danger" title="Action failed">
          {error}
        </Alert>
      )}

      {/* Filter bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search projects"
            placeholder="Search by name or project ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-9 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] pl-9 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by status">
          {["ALL", "ACTIVE", "FAILED", "SUSPENDED"].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                statusFilter === st
                  ? "bg-[var(--accent-subtle)] text-[var(--accent-text)]"
                  : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:bg-[var(--bg-sunken)]"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title={projects.length === 0 ? "No projects yet" : "No matching projects"}
          description={
            projects.length === 0
              ? "Create your first project to provision a Neon PostgreSQL database and Cloudinary storage folder."
              : "Try clearing your search query or switching the status filter."
          }
          action={
            projects.length === 0 ? (
              <Link href="/dashboard/projects/new">
                <Button variant="primary" size="sm">
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Create Project</span>
                </Button>
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-sunken)]/60 text-xs font-medium text-[var(--text-muted)]">
                <tr>
                  <th className="px-5 py-3">Project</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Database Usage</th>
                  <th className="px-4 py-3 text-right">File Storage Usage</th>
                  <th className="px-4 py-3 text-right">Created</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filtered.map((p) => (
                  <tr
                    key={p.id}
                    className="hover:bg-[var(--bg-sunken)]/40 transition-colors"
                  >
                    <td className="px-5 py-3.5">
                      <Link
                        href={`/dashboard/projects/${p.id}`}
                        className="font-medium text-[var(--text-primary)] hover:text-[var(--accent-text)]"
                      >
                        {p.name}
                      </Link>
                      <p className="font-mono text-xs text-[var(--text-muted)]">
                        {p.publicId}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={p.status} />
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-[var(--text-secondary)]">
                      {p.database
                        ? `${formatBytes(p.database.usedBytes)} / ${formatBytes(p.database.quotaBytes)}`
                        : "—"}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-[var(--text-secondary)]">
                      {p.storage
                        ? `${formatBytes(p.storage.usedBytes)} / ${formatBytes(p.storage.quotaBytes)}`
                        : "—"}
                    </td>
                    <td className="px-4 py-3.5 text-right text-xs text-[var(--text-muted)] tabular-nums">
                      {formatRelativeDate(p.createdAt)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {p.status === "FAILED" && (
                          <Button
                            size="sm"
                            variant="secondary"
                            loading={retryingId === p.id}
                            onClick={() => handleRetry(p.id)}
                          >
                            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Retry</span>
                          </Button>
                        )}
                        <Link href={`/dashboard/projects/${p.id}`}>
                          <Button size="sm" variant="ghost">
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Open</span>
                          </Button>
                        </Link>
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={`Delete ${p.name}`}
                          onClick={() => setDeleteTarget(p)}
                          className="text-[var(--danger)] hover:bg-[var(--danger-bg)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Delete project"
        description="This action permanently removes the project and its Neon database."
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setDeleteTarget(null)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button variant="danger" loading={deleting} onClick={handleDelete}>
              Delete Project
            </Button>
          </>
        }
      >
        <p className="text-sm text-[var(--text-secondary)]">
          Are you sure you want to delete{" "}
          <strong className="text-[var(--text-primary)]">{deleteTarget?.name}</strong>{" "}
          (<span className="font-mono text-xs">{deleteTarget?.publicId}</span>)? All API
          keys for this project will stop working immediately.
        </p>
      </Modal>
    </div>
  );
}
