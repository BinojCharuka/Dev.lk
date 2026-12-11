import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  decryptWorkspaceSecret,
  encryptWorkspaceSecret,
} from "@/lib/crypto";
import {
  NeonCredentials,
  validateNeonCredentials,
} from "@/services/neon.service";
import {
  CloudinaryCredentials,
  validateCloudinaryCredentials,
} from "@/services/cloudinary.service";

export async function listWorkspaceIntegrations(workspaceId: string) {
  const rows = await prisma.providerIntegration.findMany({
    where: { workspaceId },
    include: {
      _count: {
        select: {
          neonProjects: true,
          cloudinaryProjects: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return rows.map((r) => ({
    id: r.id,
    workspaceId: r.workspaceId,
    provider: r.provider,
    integrationName: r.integrationName,
    organizationId: r.organizationId,
    metadata: r.metadata,
    connectionStatus: r.connectionStatus,
    lastValidatedAt: r.lastValidatedAt?.toISOString() ?? null,
    lastError: r.lastError,
    connectedProjects:
      r.provider === "NEON"
        ? r._count.neonProjects
        : r._count.cloudinaryProjects,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function connectNeonIntegration(params: {
  workspaceId: string;
  userId: string;
  integrationName: string;
  apiKey: string;
  organizationId?: string;
  defaultRegion?: string;
}) {
  const validation = await validateNeonCredentials(params.apiKey);
  if (!validation.valid) {
    throw new Error(validation.error || "Invalid Neon API key.");
  }

  const chosenOrgId =
    params.organizationId?.trim() || validation.organizations[0]?.id || null;

  const encrypted = encryptWorkspaceSecret(
    JSON.stringify({ apiKey: params.apiKey.trim() }),
    params.workspaceId,
    1
  );

  const integration = await prisma.providerIntegration.create({
    data: {
      workspaceId: params.workspaceId,
      provider: "NEON",
      integrationName: params.integrationName,
      encryptedCredentials: encrypted,
      encryptionKeyVersion: 1,
      organizationId: chosenOrgId,
      connectionStatus: "CONNECTED",
      lastValidatedAt: new Date(),
      metadata: {
        defaultRegion: params.defaultRegion || "aws-us-east-1",
        organizations: validation.organizations,
      } as unknown as Prisma.InputJsonValue,
      audits: {
        create: {
          action: "INTEGRATION_CONNECTED",
          actorUserId: params.userId,
          details: { provider: "NEON", organizationId: chosenOrgId },
        },
      },
    },
  });

  return { integration, organizations: validation.organizations };
}

export async function connectCloudinaryIntegration(params: {
  workspaceId: string;
  userId: string;
  integrationName: string;
  cloudName: string;
  apiKey: string;
  apiSecret: string;
  rootFolder?: string;
}) {
  const creds: CloudinaryCredentials = {
    cloudName: params.cloudName.trim(),
    apiKey: params.apiKey.trim(),
    apiSecret: params.apiSecret.trim(),
  };

  const validation = await validateCloudinaryCredentials(creds);
  if (!validation.valid) {
    throw new Error(validation.error || "Invalid Cloudinary credentials.");
  }

  const encrypted = encryptWorkspaceSecret(
    JSON.stringify(creds),
    params.workspaceId,
    1
  );

  const integration = await prisma.providerIntegration.create({
    data: {
      workspaceId: params.workspaceId,
      provider: "CLOUDINARY",
      integrationName: params.integrationName,
      encryptedCredentials: encrypted,
      encryptionKeyVersion: 1,
      connectionStatus: "CONNECTED",
      lastValidatedAt: new Date(),
      metadata: {
        cloudName: creds.cloudName,
        rootFolder: (params.rootFolder || "imagehub").replace(/^\/+|\/+$/g, ""),
        plan: validation.plan ?? "unknown",
      } as unknown as Prisma.InputJsonValue,
      audits: {
        create: {
          action: "INTEGRATION_CONNECTED",
          actorUserId: params.userId,
          details: { provider: "CLOUDINARY", cloudName: creds.cloudName },
        },
      },
    },
  });

  return integration;
}

export async function getDecryptedNeonCredentials(
  integrationId: string,
  workspaceId: string
): Promise<NeonCredentials> {
  const integration = await prisma.providerIntegration.findFirst({
    where: { id: integrationId, workspaceId, provider: "NEON" },
  });
  if (!integration || integration.connectionStatus === "DISCONNECTED") {
    throw new Error("Neon integration is not connected for this workspace.");
  }
  const parsed = JSON.parse(
    decryptWorkspaceSecret(integration.encryptedCredentials, workspaceId)
  ) as { apiKey: string };

  return {
    apiKey: parsed.apiKey,
    organizationId: integration.organizationId,
  };
}

export async function getDecryptedCloudinaryCredentials(
  integrationId: string,
  workspaceId: string
): Promise<CloudinaryCredentials & { rootFolder: string }> {
  const integration = await prisma.providerIntegration.findFirst({
    where: { id: integrationId, workspaceId, provider: "CLOUDINARY" },
  });
  if (!integration || integration.connectionStatus === "DISCONNECTED") {
    throw new Error("Cloudinary integration is not connected for this workspace.");
  }
  const parsed = JSON.parse(
    decryptWorkspaceSecret(integration.encryptedCredentials, workspaceId)
  ) as CloudinaryCredentials;

  const meta = (integration.metadata ?? {}) as { rootFolder?: string };
  return {
    ...parsed,
    rootFolder: meta.rootFolder || "imagehub",
  };
}

export async function testWorkspaceIntegration(
  integrationId: string,
  workspaceId: string,
  userId: string
) {
  const integration = await prisma.providerIntegration.findFirst({
    where: { id: integrationId, workspaceId },
  });
  if (!integration) {
    throw new Error("Integration not found.");
  }

  let healthy = false;
  let error: string | undefined;

  if (integration.provider === "NEON") {
    const creds = await getDecryptedNeonCredentials(integrationId, workspaceId);
    const res = await validateNeonCredentials(creds.apiKey);
    healthy = res.valid;
    error = res.error;
  } else {
    const creds = await getDecryptedCloudinaryCredentials(
      integrationId,
      workspaceId
    );
    const res = await validateCloudinaryCredentials(creds);
    healthy = res.valid;
    error = res.error;
  }

  const updated = await prisma.providerIntegration.update({
    where: { id: integration.id },
    data: {
      connectionStatus: healthy ? "CONNECTED" : "ERROR",
      lastValidatedAt: healthy ? new Date() : integration.lastValidatedAt,
      lastError: healthy ? null : error || "Validation failed",
      audits: {
        create: {
          action: "INTEGRATION_TESTED",
          actorUserId: userId,
          details: { healthy, error: error ?? null },
        },
      },
    },
  });

  return { healthy, error, integration: updated };
}
