import { NextRequest, NextResponse } from "next/server";
import { withProjectApi } from "@/lib/api-gateway";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  return withProjectApi(request, "storage:read", async (ctx) => {
    const { searchParams } = new URL(request.url);
    const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || "50")));
    const offset = Math.max(0, Number(searchParams.get("offset") || "0"));
    const resourceType = searchParams.get("resourceType")?.toUpperCase();

    const where = {
      projectId: ctx.project.id,
      ...(resourceType === "IMAGE" || resourceType === "VIDEO" || resourceType === "RAW"
        ? { resourceType: resourceType as "IMAGE" | "VIDEO" | "RAW" }
        : {}),
    };

    const [files, total] = await Promise.all([
      prisma.mediaAsset.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: limit,
        skip: offset,
      }),
      prisma.mediaAsset.count({ where }),
    ]);

    return NextResponse.json({
      files: files.map((f) => ({
        id: f.id,
        publicId: f.publicId,
        filename: f.filename,
        resourceType: f.resourceType,
        format: f.format,
        mimeType: f.mimeType,
        bytes: Number(f.bytes),
        width: f.width,
        height: f.height,
        duration: f.duration,
        url: f.secureUrl,
        createdAt: f.createdAt.toISOString(),
      })),
      total,
      limit,
      offset,
    });
  });
}
