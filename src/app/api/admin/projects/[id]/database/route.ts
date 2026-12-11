import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";
import { decryptSecret } from "@/lib/crypto";
import {
  fetchNeonProjectUsage,
  measurePostgresDatabaseSize,
} from "@/services/neon.service";
import { getDecryptedNeonCredentials } from "@/services/integration.service";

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
    include: { database: true },
  });

  if (!project || !project.database) {
    return NextResponse.json(
      { error: "Project database not found." },
      { status: 404 }
    );
  }

  const db = project.database;
  let health: { healthy: boolean; latencyMs: number | null; error?: string } = {
    healthy: false,
    latencyMs: null,
  };

  if (db.status === "READY" && db.encryptedConnectionUri) {
    try {
      const uri = decryptSecret(db.encryptedConnectionUri);
      const measured = await measurePostgresDatabaseSize(uri);
      health = { healthy: measured.healthy, latencyMs: measured.latencyMs };
    } catch (err) {
      health = {
        healthy: false,
        latencyMs: null,
        error: err instanceof Error ? err.message : "Health check failed",
      };
    }
  }

  return NextResponse.json({
    database: {
      id: db.id,
      provider: db.provider,
      neonProjectId: db.neonProjectId,
      neonBranchId: db.neonBranchId,
      neonEndpointId: db.neonEndpointId,
      neonDatabaseName: db.neonDatabaseName,
      region: db.region,
      quotaBytes: Number(db.quotaBytes),
      usedBytes: Number(db.usedBytes),
      usageMeasuredAt: db.usageMeasuredAt?.toISOString() ?? null,
      usageSource: db.usageSource,
      status: db.status,
      lastError: db.lastError,
    },
    health,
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
    include: { database: true },
  });

  if (!project || !project.database || project.database.status !== "READY") {
    return NextResponse.json(
      { error: "Database is not ready for usage sync." },
      { status: 400 }
    );
  }

  const db = project.database;

  try {
    let usedBytes = db.usedBytes;
    let source: "PROVIDER_API" | "ESTIMATED" = "ESTIMATED";

    if (db.neonProjectId && project.neonIntegrationId) {
      const creds = await getDecryptedNeonCredentials(
        project.neonIntegrationId,
        session.workspace.id
      );
      const neonUsage = await fetchNeonProjectUsage(db.neonProjectId, creds);
      usedBytes = neonUsage.logicalBytes;
      source = neonUsage.source;
    }

    if (usedBytes === BigInt(0) && db.encryptedConnectionUri) {
      const uri = decryptSecret(db.encryptedConnectionUri);
      const measured = await measurePostgresDatabaseSize(uri);
      usedBytes = measured.sizeBytes;
      source = "PROVIDER_API";
    }

    const updated = await prisma.projectDatabase.update({
      where: { id: db.id },
      data: {
        usedBytes,
        usageMeasuredAt: new Date(),
        usageSource: source,
      },
    });

    return NextResponse.json({
      usedBytes: Number(updated.usedBytes),
      usageSource: updated.usageSource,
      usageMeasuredAt: updated.usageMeasuredAt?.toISOString(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to sync usage.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
