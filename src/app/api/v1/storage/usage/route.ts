import { NextRequest, NextResponse } from "next/server";
import { withProjectApi } from "@/lib/api-gateway";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  return withProjectApi(request, "storage:read", async (ctx) => {
    const storage = await prisma.projectStorage.findUnique({
      where: { projectId: ctx.project.id },
    });
    if (!storage) {
      return NextResponse.json({ error: "Storage not found." }, { status: 404 });
    }

    return NextResponse.json({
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
    });
  });
}
