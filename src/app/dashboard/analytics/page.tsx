import React from "react";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { AnalyticsCharts } from "@/components/analytics/analytics-charts";

export const dynamic = "force-dynamic";

export default async function AnalyticsPage() {
  const session = await requireSession();
  const workspaceId = session.workspace.id;
  const days = 30;
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const [projects, usageEvents, requestLogs] = await Promise.all([
    prisma.project.findMany({
      where: { workspaceId },
      include: { database: true, storage: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.usageEvent.findMany({
      where: { createdAt: { gte: since }, project: { workspaceId } },
      orderBy: { createdAt: "asc" },
    }),
    prisma.apiRequestLog.findMany({
      where: { createdAt: { gte: since }, project: { workspaceId } },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const dailyMap = new Map<
    string,
    { date: string; apiRequests: number; imageUploads: number; videoUploads: number }
  >();
  for (let i = days - 1; i >= 0; i -= 1) {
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

  for (const log of requestLogs) {
    const bucket = dailyMap.get(log.createdAt.toISOString().slice(0, 10));
    if (bucket) bucket.apiRequests += 1;
  }

  for (const ev of usageEvents) {
    const bucket = dailyMap.get(ev.createdAt.toISOString().slice(0, 10));
    if (bucket && ev.service === "STORAGE" && ev.eventType === "MEDIA_UPLOADED") {
      const meta = (ev.metadata ?? {}) as { resourceType?: string };
      if (meta.resourceType === "VIDEO") bucket.videoUploads += 1;
      else bucket.imageUploads += 1;
    }
  }

  const comparison = projects.map((p) => ({
    name: p.name,
    databaseUsedMb: p.database
      ? Math.round((Number(p.database.usedBytes) / (1024 * 1024)) * 100) / 100
      : 0,
    storageUsedMb: p.storage
      ? Math.round((Number(p.storage.usedBytes) / (1024 * 1024)) * 100) / 100
      : 0,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
          Usage Analytics
        </h1>
        <p className="mt-0.5 text-xs text-[var(--text-muted)]">
          Real telemetry from your workspace&apos;s control-plane records.
        </p>
      </div>

      <AnalyticsCharts
        series={Array.from(dailyMap.values())}
        comparison={comparison}
      />
    </div>
  );
}
