import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";
import { getRequestIp, recordAuditLog } from "@/lib/audit";
import { getDeploymentMode, getInstanceSettings } from "@/lib/deployment";

const settingsUpdateSchema = z.object({
  databaseQuotaMb: z.number().int().min(50).max(102400).optional(),
  storageQuotaMb: z.number().int().min(50).max(102400).optional(),
  maxUploadFileMb: z.number().int().min(1).max(100).optional(),
  reservationTtlSeconds: z.number().int().min(60).max(3600).optional(),
  allowPublicRegistration: z.boolean().optional(),
  requireEmailVerification: z.boolean().optional(),
  instanceName: z.string().trim().min(2).max(64).optional(),
  workspaceName: z.string().trim().min(2).max(64).optional(),
});

export async function GET() {
  const session = await requireApiSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [setting, instance] = await Promise.all([
    prisma.systemSetting.findUnique({ where: { key: "default_quotas" } }),
    getInstanceSettings(),
  ]);

  return NextResponse.json({
    deploymentMode: getDeploymentMode(),
    defaults: setting?.value ?? {
      databaseQuotaMb: 500,
      storageQuotaMb: 500,
      maxUploadFileMb: 50,
      reservationTtlSeconds: 900,
    },
    instance,
    isPlatformOwner: session.user.role === "PLATFORM_OWNER",
    workspace: session.workspace,
  });
}

export async function PATCH(request: NextRequest) {
  const session = await requireApiSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = settingsUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const data = parsed.data;

  if (data.workspaceName) {
    await prisma.workspace.update({
      where: { id: session.workspace.id },
      data: { name: data.workspaceName },
    });
  }

  if (
    session.user.role === "PLATFORM_OWNER" &&
    (data.databaseQuotaMb !== undefined ||
      data.storageQuotaMb !== undefined ||
      data.maxUploadFileMb !== undefined ||
      data.reservationTtlSeconds !== undefined)
  ) {
    const existing = (await prisma.systemSetting.findUnique({
      where: { key: "default_quotas" },
    }))?.value as Record<string, number> | undefined;

    await prisma.systemSetting.upsert({
      where: { key: "default_quotas" },
      update: {
        value: {
          databaseQuotaMb: data.databaseQuotaMb ?? existing?.databaseQuotaMb ?? 500,
          storageQuotaMb: data.storageQuotaMb ?? existing?.storageQuotaMb ?? 500,
          maxUploadFileMb: data.maxUploadFileMb ?? existing?.maxUploadFileMb ?? 50,
          reservationTtlSeconds:
            data.reservationTtlSeconds ?? existing?.reservationTtlSeconds ?? 900,
        },
      },
      create: {
        key: "default_quotas",
        value: {
          databaseQuotaMb: data.databaseQuotaMb ?? 500,
          storageQuotaMb: data.storageQuotaMb ?? 500,
          maxUploadFileMb: data.maxUploadFileMb ?? 50,
          reservationTtlSeconds: data.reservationTtlSeconds ?? 900,
        },
      },
    });
  }

  if (
    session.user.role === "PLATFORM_OWNER" &&
    (data.allowPublicRegistration !== undefined ||
      data.requireEmailVerification !== undefined ||
      data.instanceName !== undefined)
  ) {
    const current = await getInstanceSettings();
    await prisma.systemSetting.upsert({
      where: { key: "instance_config" },
      update: {
        value: {
          allowPublicRegistration:
            data.allowPublicRegistration ?? current.allowPublicRegistration,
          requireEmailVerification:
            data.requireEmailVerification ?? current.requireEmailVerification,
          instanceName: data.instanceName ?? current.instanceName,
        },
      },
      create: {
        key: "instance_config",
        value: {
          allowPublicRegistration:
            data.allowPublicRegistration ?? current.allowPublicRegistration,
          requireEmailVerification:
            data.requireEmailVerification ?? current.requireEmailVerification,
          instanceName: data.instanceName ?? current.instanceName,
        },
      },
    });
  }

  await recordAuditLog({
    actorType: "USER",
    actorId: session.user.id,
    workspaceId: session.workspace.id,
    action: "SETTINGS_UPDATED",
    resourceType: "SystemSetting",
    details: data,
    ipAddress: getRequestIp(request.headers),
  });

  return NextResponse.json({ ok: true });
}
