import React from "react";
import Link from "next/link";
import { Database, ExternalLink } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { formatBytes, formatRelativeDate } from "@/lib/format";
import { StatusBadge, Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Alert } from "@/components/ui/alert";

export const dynamic = "force-dynamic";

export default async function DatabasePage() {
  const session = await requireSession();
  const databases = await prisma.projectDatabase.findMany({
    where: { project: { workspaceId: session.workspace.id } },
    include: {
      project: { select: { id: true, name: true, publicId: true, status: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
          Database Service (Neon PostgreSQL)
        </h1>
        <p className="mt-0.5 text-xs text-[var(--text-muted)]">
          Isolated Neon PostgreSQL databases provisioned for your workspace.
        </p>
      </div>

      <Alert tone="info" title="Credential Protection">
        Database passwords and raw connection URIs are encrypted at rest with AES-256-GCM and are never displayed in the dashboard.
      </Alert>

      {databases.length === 0 ? (
        <EmptyState
          icon={Database}
          title="No project databases yet"
          description="Connect a Neon integration and create a project to provision an isolated PostgreSQL database."
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-sunken)]/60 text-xs font-medium text-[var(--text-muted)]">
                <tr>
                  <th className="px-5 py-3">Project</th>
                  <th className="px-4 py-3">Neon Project ID</th>
                  <th className="px-4 py-3">Region</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Source</th>
                  <th className="px-4 py-3 text-right">Usage / Quota</th>
                  <th className="px-5 py-3 text-right">Measured</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {databases.map((db) => (
                  <tr key={db.id} className="hover:bg-[var(--bg-sunken)]/40">
                    <td className="px-5 py-3.5">
                      <Link
                        href={`/dashboard/projects/${db.project.id}`}
                        className="inline-flex items-center gap-1.5 font-medium text-[var(--text-primary)] hover:text-[var(--accent-text)]"
                      >
                        <span>{db.project.name}</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </Link>
                      <p className="font-mono text-xs text-[var(--text-muted)]">
                        {db.project.publicId}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-[var(--text-secondary)]">
                      {db.neonProjectId || "—"}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-[var(--text-muted)]">
                      {db.region}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={db.status} />
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge tone="neutral">{db.usageSource}</Badge>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums">
                      {formatBytes(db.usedBytes)} / {formatBytes(db.quotaBytes)}
                    </td>
                    <td className="px-5 py-3.5 text-right text-xs text-[var(--text-muted)]">
                      {db.usageMeasuredAt
                        ? formatRelativeDate(db.usageMeasuredAt)
                        : "Not synced"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
