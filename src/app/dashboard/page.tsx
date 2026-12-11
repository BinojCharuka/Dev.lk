import React from "react";
import Link from "next/link";
import {
  FolderKanban,
  Database,
  HardDrive,
  Activity,
  Image as ImageIcon,
  Video,
  ArrowRight,
  Plus,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { formatBytes, formatRelativeDate } from "@/lib/format";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { OverviewChart } from "@/components/dashboard/overview-chart";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

export default async function DashboardOverviewPage() {
  const session = await requireSession();
  const workspaceId = session.workspace.id;
  const since = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);

  const [
    projects,
    apiRequestCount,
    recentLogs,
    recentRequests,
    recentUsageEvents,
  ] = await Promise.all([
    prisma.project.findMany({
      where: { workspaceId },
      include: { database: true, storage: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.apiRequestLog.count({
      where: { createdAt: { gte: since }, project: { workspaceId } },
    }),
    prisma.auditLog.findMany({
      where: { workspaceId },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    prisma.apiRequestLog.findMany({
      where: { createdAt: { gte: since }, project: { workspaceId } },
      select: { createdAt: true },
    }),
    prisma.usageEvent.findMany({
      where: {
        createdAt: { gte: since },
        service: "STORAGE",
        project: { workspaceId },
      },
      select: { createdAt: true, eventType: true, metadata: true },
    }),
  ]);

  const totalProjects = projects.length;
  const activeProjects = projects.filter((p) => p.status === "ACTIVE").length;

  let totalDbUsed = BigInt(0);
  let totalDbQuota = BigInt(0);
  let totalStorageUsed = BigInt(0);
  let totalStorageQuota = BigInt(0);
  let totalImages = 0;
  let totalVideos = 0;

  for (const p of projects) {
    if (p.database) {
      totalDbUsed += p.database.usedBytes;
      totalDbQuota += p.database.quotaBytes;
    }
    if (p.storage) {
      totalStorageUsed += p.storage.usedBytes;
      totalStorageQuota += p.storage.quotaBytes;
      totalImages += p.storage.imageCount;
      totalVideos += p.storage.videoCount;
    }
  }

  const dailyMap = new Map<
    string,
    { date: string; apiRequests: number; imageUploads: number; videoUploads: number }
  >();
  for (let i = 13; i >= 0; i -= 1) {
    const key = new Date(Date.now() - i * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    dailyMap.set(key, {
      date: key,
      apiRequests: 0,
      imageUploads: 0,
      videoUploads: 0,
    });
  }
  for (const r of recentRequests) {
    const bucket = dailyMap.get(r.createdAt.toISOString().slice(0, 10));
    if (bucket) bucket.apiRequests += 1;
  }
  for (const ev of recentUsageEvents) {
    const bucket = dailyMap.get(ev.createdAt.toISOString().slice(0, 10));
    if (bucket && ev.eventType === "MEDIA_UPLOADED") {
      const meta = (ev.metadata ?? {}) as { resourceType?: string };
      if (meta.resourceType === "VIDEO") bucket.videoUploads += 1;
      else bucket.imageUploads += 1;
    }
  }

  const chartData = Array.from(dailyMap.values());

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            Overview
          </h1>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Workspace resource summary across your Neon PostgreSQL and Cloudinary integrations.
          </p>
        </div>
        <Link href="/dashboard/projects/new">
          <Button variant="primary" size="md">
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New Project</span>
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Projects</span>
            <FolderKanban className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-[var(--text-primary)]">
            {activeProjects}
            <span className="ml-1.5 text-sm font-normal text-[var(--text-muted)]">
              / {totalProjects} total
            </span>
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">Active environments</p>
        </div>

        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Database Usage (Neon)</span>
            <Database className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-[var(--text-primary)]">
            {formatBytes(totalDbUsed)}
          </p>
          <p className="mt-1 text-xs tabular-nums text-[var(--text-muted)]">
            of {formatBytes(totalDbQuota)} logical allocation
          </p>
        </div>

        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>File Storage (Cloudinary)</span>
            <HardDrive className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-[var(--text-primary)]">
            {formatBytes(totalStorageUsed)}
          </p>
          <p className="mt-1 text-xs tabular-nums text-[var(--text-muted)]">
            of {formatBytes(totalStorageQuota)} logical allocation
          </p>
        </div>

        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>API Requests (14d)</span>
            <Activity className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-[var(--text-primary)]">
            {apiRequestCount.toLocaleString()}
          </p>
          <div className="mt-1 flex items-center gap-3 text-xs text-[var(--text-muted)] tabular-nums">
            <span className="inline-flex items-center gap-1">
              <ImageIcon className="h-3 w-3" aria-hidden="true" />
              {totalImages} images
            </span>
            <span className="inline-flex items-center gap-1">
              <Video className="h-3 w-3" aria-hidden="true" />
              {totalVideos} videos
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="API & Upload Activity"
            description="Daily requests and media uploads recorded over the last 14 days."
            action={
              <Link
                href="/dashboard/analytics"
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-text)] hover:underline"
              >
                <span>Full analytics</span>
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            }
          />
          <CardBody>
            <OverviewChart data={chartData} />
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Recent Audit Activity"
            description="Workspace and provisioning events."
          />
          <CardBody className="p-0">
            {recentLogs.length === 0 ? (
              <div className="p-5 text-xs text-[var(--text-muted)]">
                No audit events recorded yet.
              </div>
            ) : (
              <ul className="divide-y divide-[var(--border-subtle)]">
                {recentLogs.map((log) => (
                  <li key={log.id} className="flex items-start justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <p className="truncate font-mono text-xs font-medium text-[var(--text-primary)]">
                        {log.action}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-[var(--text-muted)]">
                        {log.resourceType}
                        {log.resourceId ? ` · ${log.resourceId.slice(0, 8)}` : ""}
                      </p>
                    </div>
                    <span className="shrink-0 text-[11px] text-[var(--text-muted)] tabular-nums">
                      {formatRelativeDate(log.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Projects"
          description="Separate database and file storage allocations per project."
          action={
            <Link
              href="/dashboard/projects"
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-text)] hover:underline"
            >
              <span>Manage all</span>
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          }
        />
        <CardBody className="p-0">
          {projects.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={FolderKanban}
                title="Create your first ImageHub project"
                description="Connect your Neon and Cloudinary accounts in Integrations, then provision a project with one unified API key."
                action={
                  <Link href="/dashboard/projects/new">
                    <Button variant="primary" size="sm">
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Create Project</span>
                    </Button>
                  </Link>
                }
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-sunken)]/60 text-xs font-medium text-[var(--text-muted)]">
                  <tr>
                    <th className="px-5 py-2.5">Project</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-right">Database Used</th>
                    <th className="px-4 py-2.5 text-right">Storage Used</th>
                    <th className="px-5 py-2.5 text-right">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {projects.slice(0, 6).map((p) => (
                    <tr
                      key={p.id}
                      className="hover:bg-[var(--bg-sunken)]/40 transition-colors"
                    >
                      <td className="px-5 py-3">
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
                      <td className="px-4 py-3">
                        <StatusBadge status={p.status} />
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-[var(--text-secondary)]">
                        {p.database
                          ? `${formatBytes(p.database.usedBytes)} / ${formatBytes(p.database.quotaBytes)}`
                          : "—"}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-[var(--text-secondary)]">
                        {p.storage
                          ? `${formatBytes(p.storage.usedBytes)} / ${formatBytes(p.storage.quotaBytes)}`
                          : "—"}
                      </td>
                      <td className="px-5 py-3 text-right text-xs text-[var(--text-muted)] tabular-nums">
                        {formatRelativeDate(p.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
