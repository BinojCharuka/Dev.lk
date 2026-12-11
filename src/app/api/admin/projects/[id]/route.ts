import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";
import { updateProjectSchema } from "@/lib/validation";
import { mbToBytes } from "@/lib/format";
import {
  deleteProjectSafely,
  serializeProject,
} from "@/services/project.service";
import { getRequestIp, recordAuditLog } from "@/lib/audit";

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
    include: {
      database: true,
      storage: true,
      apiKeys: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          name: true,
          keyPrefix: true,
          permissions: true,
          status: true,
          lastUsedAt: true,
          revokedAt: true,
          createdAt: true,
        },
      },
    },
  });

  if (!project) {
    return NextResponse.json({ error: "Project not found." }, { status: 404 });
  }

  return NextResponse.json({
    project: serializeProject(project),
    apiKeys: project.apiKeys,
  });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireApiSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  try {
    const body = await request.json();
    const parsed = updateProjectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const existing = await prisma.project.findFirst({
      where: { id, workspaceId: session.workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Project not found." }, { status: 404 });
    }

    const { name, description, status, databaseQuotaMb, storageQuotaMb } =
      parsed.data;

    const updated = await prisma.$transaction(async (tx) => {
      if (databaseQuotaMb !== undefined) {
        await tx.projectDatabase.updateMany({
          where: { projectId: id },
          data: { quotaBytes: mbToBytes(databaseQuotaMb) },
        });
      }
      if (storageQuotaMb !== undefined) {
        await tx.projectStorage.updateMany({
          where: { projectId: id },
          data: { quotaBytes: mbToBytes(storageQuotaMb) },
        });
      }

      return tx.project.update({
        where: { id },
        data: {
          ...(name !== undefined ? { name } : {}),
          ...(description !== undefined ? { description } : {}),
          ...(status !== undefined ? { status } : {}),
        },
        include: { database: true, storage: true },
      });
    });

    await recordAuditLog({
      actorType: "USER",
      actorId: session.user.id,
      workspaceId: session.workspace.id,
      projectId: id,
      action: "PROJECT_UPDATED",
      resourceType: "Project",
      resourceId: id,
      details: parsed.data,
      ipAddress: getRequestIp(request.headers),
    });

    return NextResponse.json({ project: serializeProject(updated) });
  } catch (err) {
    console.error("Update project error:", err);
    return NextResponse.json(
      { error: "Failed to update project." },
      { status: 500 }
    );
  }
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
  try {
    const deleted = await deleteProjectSafely(
      id,
      session.workspace.id,
      session.user.id,
      getRequestIp(request.headers)
    );
    if (!deleted) {
      return NextResponse.json({ error: "Project not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Delete project error:", err);
    return NextResponse.json(
      { error: "Failed to delete project." },
      { status: 500 }
    );
  }
}

