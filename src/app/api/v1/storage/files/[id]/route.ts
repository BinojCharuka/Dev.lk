import { NextRequest, NextResponse } from "next/server";
import { withProjectApi } from "@/lib/api-gateway";
import { prisma } from "@/lib/prisma";
import { deleteMediaAndReconcile } from "@/services/quota.service";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return withProjectApi(request, "storage:read", async (ctx) => {
    const { id } = await context.params;
    const file = await prisma.mediaAsset.findFirst({
      where: { id, projectId: ctx.project.id },
    });

    if (!file) {
      return NextResponse.json({ error: "File not found." }, { status: 404 });
    }

    return NextResponse.json({
      file: {
        id: file.id,
        publicId: file.publicId,
        filename: file.filename,
        resourceType: file.resourceType,
        format: file.format,
        mimeType: file.mimeType,
        bytes: Number(file.bytes),
        width: file.width,
        height: file.height,
        duration: file.duration,
        url: file.secureUrl,
        createdAt: file.createdAt.toISOString(),
      },
    });
  });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return withProjectApi(request, "storage:write", async (ctx) => {
    const { id } = await context.params;
    const deleted = await deleteMediaAndReconcile(ctx.project.id, id);
    if (!deleted) {
      return NextResponse.json({ error: "File not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, id: deleted.id });
  });
}
