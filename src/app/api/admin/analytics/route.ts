import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const session = await requireApiSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const days = Math.min(90, Math.max(7, Number(searchParams.get("days") || "14")));
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const workspaceId = session.workspace.id;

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
    { date: string; apiRequests: number; imageUploads: number; videoUploads: number; storageDeltaBytes: number }
  >();

  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    dailyMap.set(key, {
      date: key,
      apiRequests: 0,
      imageUploads: 0,
      videoUploads: 0,
      storageDeltaBytes: 0,
    });
  }

  for (const log of requestLogs) {
    const key = log.createdAt.toISOString().slice(0, 10);
    const bucket = dailyMap.get(key);
    if (bucket) bucket.apiRequests += 1;
  }

  for (const ev of usageEvents) {
    const key = ev.createdAt.toISOString().slice(0, 10);
    const bucket = dailyMap.get(key);
    if (!bucket) continue;
    if (ev.service === "STORAGE") {
      bucket.storageDeltaBytes += Number(ev.deltaBytes);
      const meta = (ev.metadata ?? {}) as { resourceType?: string };
      if (ev.eventType === "MEDIA_UPLOADED") {
        if (meta.resourceType === "VIDEO") bucket.videoUploads += 1;
        else bucket.imageUploads += 1;
      }
    }
  }

  const projectComparison = projects.map((p) => ({
    id: p.id,
    name: p.name,
    publicId: p.publicId,
    databaseUsedMb: p.database ? Number(p.database.usedBytes) / (1024 * 1024) : 0,
    databaseQuotaMb: p.database ? Number(p.database.quotaBytes) / (1024 * 1024) : 0,
    storageUsedMb: p.storage ? Number(p.storage.usedBytes) / (1024 * 1024) : 0,
    storageQuotaMb: p.storage ? Number(p.storage.quotaBytes) / (1024 * 1024) : 0,
  }));

  return NextResponse.json({
    days,
    series: Array.from(dailyMap.values()),
    projectComparison,
  });
}
