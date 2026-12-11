import React from "react";
import Link from "next/link";
import { KeyRound, ExternalLink } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { formatRelativeDate } from "@/lib/format";
import { StatusBadge, Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

export default async function ApiKeysPage() {
  const session = await requireSession();
  const keys = await prisma.apiKey.findMany({
    where: { project: { workspaceId: session.workspace.id } },
    include: {
      project: { select: { id: true, name: true, publicId: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
          API Keys
        </h1>
        <p className="mt-0.5 text-xs text-[var(--text-muted)]">
          Project-scoped server credentials. Generate, rotate, or revoke keys from each project&apos;s API Keys tab.
        </p>
      </div>

      {keys.length === 0 ? (
        <EmptyState
          icon={KeyRound}
          title="No API keys created"
          description="Create a project to automatically generate its first server API key."
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-sunken)]/60 text-xs font-medium text-[var(--text-muted)]">
                <tr>
                  <th className="px-5 py-3">Key Name</th>
                  <th className="px-4 py-3">Project</th>
                  <th className="px-4 py-3">Prefix</th>
                  <th className="px-4 py-3">Permissions</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Last Used</th>
                  <th className="px-5 py-3 text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {keys.map((k) => (
                  <tr key={k.id} className="hover:bg-[var(--bg-sunken)]/40">
                    <td className="px-5 py-3 font-medium text-[var(--text-primary)]">
                      {k.name}
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs font-medium text-[var(--text-primary)]">
                        {k.project.name}
                      </span>
                      <p className="font-mono text-[11px] text-[var(--text-muted)]">
                        {k.project.publicId}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[var(--text-muted)]">
                      {k.keyPrefix}...
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {k.permissions.map((perm) => (
                          <Badge key={perm} tone="neutral">
                            {perm}
                          </Badge>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={k.status} />
                    </td>
                    <td className="px-4 py-3 text-xs text-[var(--text-muted)]">
                      {k.lastUsedAt ? formatRelativeDate(k.lastUsedAt) : "Never"}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <Link
                        href={`/dashboard/projects/${k.project.id}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-text)] hover:underline"
                      >
                        <span>Manage</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </Link>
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
