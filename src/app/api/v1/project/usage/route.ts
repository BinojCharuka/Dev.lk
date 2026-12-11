import { NextRequest, NextResponse } from "next/server";
import { withProjectApi } from "@/lib/api-gateway";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  return withProjectApi(request, undefined, async (ctx) => {
    const [db, storage] = await Promise.all([
      prisma.projectDatabase.findUnique({
        where: { projectId: ctx.project.id },
        select: {
          quotaBytes: true,
          usedBytes: true,
          usageSource: true,
          usageMeasuredAt: true,
          status: true,
        },
      }),
      prisma.projectStorage.findUnique({
        where: { projectId: ctx.project.id },
        select: {
          quotaBytes: true,
          usedBytes: true,
          reservedBytes: true,
          assetCount: true,
          imageCount: true,
          videoCount: true,
          status: true,
        },
      }),
    ]);

    return NextResponse.json({
      projectId: ctx.project.publicId,
      database: db
        ? {
            quotaBytes: Number(db.quotaBytes),
            usedBytes: Number(db.usedBytes),
            remainingBytes: Math.max(0, Number(db.quotaBytes - db.usedBytes)),
            usageSource: db.usageSource,
            usageMeasuredAt: db.usageMeasuredAt?.toISOString() ?? null,
            status: db.status,
          }
        : null,
      storage: storage
        ? {
            quotaBytes: Number(storage.quotaBytes),
            usedBytes: Number(storage.usedBytes),
            reservedBytes: Number(storage.reservedBytes),
            availableBytes: Math.max(
              0,
              Number(storage.quotaBytes - storage.usedBytes - storage.reservedBytes)
            ),
            assetCount: storage.assetCount,
            imageCount: storage.imageCount,
            videoCount: storage.videoCount,
            status: storage.status,
          }
        : null,
    });
  });
}
