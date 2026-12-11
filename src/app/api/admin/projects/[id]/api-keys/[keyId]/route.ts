import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";
import { revokeApiKey, rotateApiKey } from "@/services/api-key.service";
import { getRequestIp } from "@/lib/audit";

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string; keyId: string }> }
) {
  const session = await requireApiSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id, keyId } = await context.params;
  const project = await prisma.project.findFirst({
    where: { id, workspaceId: session.workspace.id },
    select: { id: true },
  });
  if (!project) {
    return NextResponse.json({ error: "Project not found." }, { status: 404 });
  }

  const ok = await revokeApiKey({
    keyId,
    projectId: project.id,
    workspaceId: session.workspace.id,
    adminId: session.user.id,
    ipAddress: getRequestIp(request.headers),
  });

  if (!ok) {
    return NextResponse.json(
      { error: "Active API key not found." },
      { status: 404 }
    );
  }

  return NextResponse.json({ ok: true });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string; keyId: string }> }
) {
  const session = await requireApiSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id, keyId } = await context.params;
  const project = await prisma.project.findFirst({
    where: { id, workspaceId: session.workspace.id },
    select: { id: true },
  });
  if (!project) {
    return NextResponse.json({ error: "Project not found." }, { status: 404 });
  }

  const result = await rotateApiKey({
    keyId,
    projectId: project.id,
    workspaceId: session.workspace.id,
    adminId: session.user.id,
    ipAddress: getRequestIp(request.headers),
  });

  if (!result) {
    return NextResponse.json({ error: "API key not found." }, { status: 404 });
  }

  return NextResponse.json({
    apiKey: {
      id: result.apiKey.id,
      name: result.apiKey.name,
      keyPrefix: result.apiKey.keyPrefix,
      permissions: result.apiKey.permissions,
      status: result.apiKey.status,
      createdAt: result.apiKey.createdAt,
    },
    rawKey: result.rawKey,
  });
}

