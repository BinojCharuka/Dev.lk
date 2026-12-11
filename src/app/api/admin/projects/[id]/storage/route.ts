import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";
import {
  deleteMediaAndReconcile,
  reconcileExpiredReservations,
} from "@/services/quota.service";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireApiSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const project = await prisma.project.findFirst({
    where: { id, workspaceId: session.workspace.id },
    select: { id: true },
  });
  if (!project) {
    return NextResponse.json({ error: "Project not found." }, { status: 404 });
  }

  const [storage, assets] = await Promise.all([
    prisma.projectStorage.findUnique({ where: { projectId: project.id } }),
    prisma.mediaAsset.findMany({
      where: { projectId: project.id },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
  ]);

  if (!storage) {
    return NextResponse.json({ error: "Project storage not found." }, { status: 404 });
  }

  return NextResponse.json({
    storage: {
      id: storage.id,
      provider: storage.provider,
      folderPath: storage.folderPath,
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
      otherCount: storage.otherCount,
      lastSyncedAt: storage.lastSyncedAt?.toISOString() ?? null,
      status: storage.status,
      lastError: storage.lastError,
    },
    assets: assets.map((a) => ({
      ...a,
      bytes: Number(a.bytes),
      createdAt: a.createdAt.toISOString(),
      updatedAt: a.updatedAt.toISOString(),
    })),
  });
}

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireApiSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const project = await prisma.project.findFirst({
    where: { id, workspaceId: session.workspace.id },
    select: { id: true },
  });
  if (!project) {
    return NextResponse.json({ error: "Project not found." }, { status: 404 });
  }

  const released = await reconcileExpiredReservations(project.id);
  await prisma.projectStorage.updateMany({
    where: { projectId: project.id },
    data: { lastSyncedAt: new Date() },
  });

  return NextResponse.json({ releasedReservations: released });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireApiSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const project = await prisma.project.findFirst({
    where: { id, workspaceId: session.workspace.id },
    select: { id: true },
  });
  if (!project) {
    return NextResponse.json({ error: "Project not found." }, { status: 404 });
  }

  const { searchParams } = new URL(request.url);
  const assetId = searchParams.get("assetId");
  if (!assetId) {
    return NextResponse.json({ error: "assetId is required." }, { status: 400 });
  }

  const deleted = await deleteMediaAndReconcile(project.id, assetId);
  if (!deleted) {
    return NextResponse.json({ error: "Media asset not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
