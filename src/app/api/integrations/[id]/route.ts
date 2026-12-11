import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";
import { testWorkspaceIntegration } from "@/services/integration.service";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireApiSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  try {
    const result = await testWorkspaceIntegration(
      id,
      session.workspace.id,
      session.user.id
    );
    return NextResponse.json({
      healthy: result.healthy,
      error: result.error,
      connectionStatus: result.integration.connectionStatus,
      lastValidatedAt: result.integration.lastValidatedAt?.toISOString() ?? null,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Test failed.";
    return NextResponse.json({ error: message }, { status: 404 });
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
  const { searchParams } = new URL(request.url);
  const force = searchParams.get("force") === "true";

  const integration = await prisma.providerIntegration.findFirst({
    where: { id, workspaceId: session.workspace.id },
    include: {
      _count: {
        select: { neonProjects: true, cloudinaryProjects: true },
      },
    },
  });

  if (!integration) {
    return NextResponse.json({ error: "Integration not found." }, { status: 404 });
  }

  const activeProjects =
    integration._count.neonProjects + integration._count.cloudinaryProjects;

  if (activeProjects > 0 && !force) {
    return NextResponse.json(
      {
        error: `This integration is used by ${activeProjects} project(s). Confirm disconnection to proceed.`,
        requiresConfirmation: true,
        activeProjects,
      },
      { status: 409 }
    );
  }

  await prisma.providerIntegration.delete({
    where: { id: integration.id },
  });

  return NextResponse.json({ ok: true });
}
