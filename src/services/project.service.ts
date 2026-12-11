import { prisma } from "@/lib/prisma";
import {
  encryptSecret,
  generateApiKeySecret,
  generateProjectPublicId,
} from "@/lib/crypto";
import { mbToBytes, slugify } from "@/lib/format";
import {
  createNeonProject,
  deleteNeonProject,
  NeonCredentials,
} from "@/services/neon.service";
import {
  CloudinaryCredentials,
  createCloudinaryProjectFolder,
} from "@/services/cloudinary.service";
import {
  getDecryptedCloudinaryCredentials,
  getDecryptedNeonCredentials,
} from "@/services/integration.service";
import { recordAuditLog } from "@/lib/audit";

export interface ProvisionProjectInput {
  name: string;
  description?: string;
  workspaceId: string;
  neonIntegrationId?: string;
  cloudinaryIntegrationId?: string;
  region: string;
  databaseQuotaMb: number;
  storageQuotaMb: number;
  userId: string;
  ipAddress?: string | null;
}

async function resolveProjectIntegrations(params: {
  workspaceId: string;
  neonIntegrationId?: string;
  cloudinaryIntegrationId?: string;
}) {
  const [neonInt, cldInt] = await Promise.all([
    params.neonIntegrationId
      ? prisma.providerIntegration.findFirst({
          where: {
            id: params.neonIntegrationId,
            workspaceId: params.workspaceId,
            provider: "NEON",
          },
        })
      : prisma.providerIntegration.findFirst({
          where: {
            workspaceId: params.workspaceId,
            provider: "NEON",
            connectionStatus: "CONNECTED",
          },
          orderBy: { createdAt: "desc" },
        }),
    params.cloudinaryIntegrationId
      ? prisma.providerIntegration.findFirst({
          where: {
            id: params.cloudinaryIntegrationId,
            workspaceId: params.workspaceId,
            provider: "CLOUDINARY",
          },
        })
      : prisma.providerIntegration.findFirst({
          where: {
            workspaceId: params.workspaceId,
            provider: "CLOUDINARY",
            connectionStatus: "CONNECTED",
          },
          orderBy: { createdAt: "desc" },
        }),
  ]);

  return { neonInt, cldInt };
}

export async function createAndProvisionProject(input: ProvisionProjectInput) {
  const { neonInt, cldInt } = await resolveProjectIntegrations({
    workspaceId: input.workspaceId,
    neonIntegrationId: input.neonIntegrationId,
    cloudinaryIntegrationId: input.cloudinaryIntegrationId,
  });

  const publicId = generateProjectPublicId();
  const baseSlug = slugify(input.name) || "project";
  const shortSuffix = publicId.slice(-6);
  const slug = `${baseSlug}-${shortSuffix}`;

  let cldCreds: (CloudinaryCredentials & { rootFolder: string }) | null = null;
  if (cldInt) {
    try {
      cldCreds = await getDecryptedCloudinaryCredentials(
        cldInt.id,
        input.workspaceId
      );
    } catch {
      cldCreds = null;
    }
  }

  const rootFolder = cldCreds?.rootFolder || "imagehub";
  const folderPath = `${rootFolder}/${slug}`;

  const project = await prisma.project.create({
    data: {
      publicId,
      workspaceId: input.workspaceId,
      neonIntegrationId: neonInt?.id ?? null,
      cloudinaryIntegrationId: cldInt?.id ?? null,
      name: input.name,
      slug,
      description: input.description || null,
      status: "PROVISIONING",
      database: {
        create: {
          region: input.region,
          quotaBytes: mbToBytes(input.databaseQuotaMb),
          status: "PROVISIONING",
        },
      },
      storage: {
        create: {
          folderPath,
          quotaBytes: mbToBytes(input.storageQuotaMb),
          status: "PROVISIONING",
        },
      },
    },
    include: {
      database: true,
      storage: true,
    },
  });

  let neonReady = false;
  let cloudinaryReady = false;
  const errors: string[] = [];

  // Step 1: Provision Neon Project using workspace's Neon integration
  if (!neonInt) {
    const msg =
      "No Neon integration connected for this workspace. Connect Neon in Integrations first.";
    errors.push(msg);
    await prisma.projectDatabase.update({
      where: { projectId: project.id },
      data: { status: "FAILED", lastError: msg },
    });
  } else {
    try {
      const neonCreds = await getDecryptedNeonCredentials(
        neonInt.id,
        input.workspaceId
      );
      const neon = await createNeonProject({
        name: `imagehub-${slug}`,
        region: input.region,
        credentials: neonCreds,
      });
      await prisma.projectDatabase.update({
        where: { projectId: project.id },
        data: {
          neonProjectId: neon.neonProjectId,
          neonBranchId: neon.neonBranchId,
          neonEndpointId: neon.neonEndpointId,
          neonDatabaseName: neon.neonDatabaseName,
          neonRoleName: neon.neonRoleName,
          region: neon.region,
          encryptedConnectionUri: encryptSecret(neon.connectionUri),
          status: "READY",
          lastError: null,
        },
      });
      neonReady = true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Neon provisioning failed.";
      errors.push(msg);
      await prisma.projectDatabase.update({
        where: { projectId: project.id },
        data: { status: "FAILED", lastError: msg },
      });
    }
  }

  // Step 2: Provision Cloudinary Folder using workspace's Cloudinary integration
  if (!cldInt || !cldCreds) {
    const msg =
      "No Cloudinary integration connected for this workspace. Connect Cloudinary in Integrations first.";
    errors.push(msg);
    await prisma.projectStorage.update({
      where: { projectId: project.id },
      data: { status: "FAILED", lastError: msg },
    });
  } else {
    try {
      await createCloudinaryProjectFolder(folderPath, cldCreds);
      await prisma.projectStorage.update({
        where: { projectId: project.id },
        data: { status: "READY", lastError: null },
      });
      cloudinaryReady = true;
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Cloudinary folder creation failed.";
      errors.push(msg);
      await prisma.projectStorage.update({
        where: { projectId: project.id },
        data: { status: "FAILED", lastError: msg },
      });
    }
  }

  // Step 3: Generate initial API key
  const { rawKey, keyPrefix, keyHash } = generateApiKeySecret();
  const apiKey = await prisma.apiKey.create({
    data: {
      projectId: project.id,
      name: "Default Server Key",
      keyPrefix,
      keyHash,
      permissions: ["db:read", "db:write", "storage:read", "storage:write"],
      status: "ACTIVE",
    },
  });

  const finalStatus = neonReady && cloudinaryReady ? "ACTIVE" : "FAILED";
  const updatedProject = await prisma.project.update({
    where: { id: project.id },
    data: {
      status: finalStatus,
      provisioningError: errors.length > 0 ? errors.join(" | ") : null,
    },
    include: {
      database: true,
      storage: true,
    },
  });

  await recordAuditLog({
    actorType: "USER",
    actorId: input.userId,
    workspaceId: input.workspaceId,
    projectId: project.id,
    action: "PROJECT_CREATED",
    resourceType: "Project",
    resourceId: project.id,
    details: {
      publicId: project.publicId,
      status: finalStatus,
      neonReady,
      cloudinaryReady,
    },
    ipAddress: input.ipAddress,
  });

  return {
    project: updatedProject,
    initialApiKey: {
      id: apiKey.id,
      name: apiKey.name,
      keyPrefix: apiKey.keyPrefix,
      rawKey,
    },
    provisioning: {
      neonReady,
      cloudinaryReady,
      errors,
    },
  };
}

export async function retryProjectProvisioning(
  projectId: string,
  workspaceId: string,
  userId: string,
  ipAddress?: string | null
) {
  const project = await prisma.project.findFirst({
    where: { id: projectId, workspaceId },
    include: { database: true, storage: true },
  });

  if (!project || !project.database || !project.storage) {
    throw new Error("Project not found.");
  }

  const { neonInt, cldInt } = await resolveProjectIntegrations({
    workspaceId,
    neonIntegrationId: project.neonIntegrationId ?? undefined,
    cloudinaryIntegrationId: project.cloudinaryIntegrationId ?? undefined,
  });

  const errors: string[] = [];
  let neonReady = project.database.status === "READY";
  let cloudinaryReady = project.storage.status === "READY";

  if (!neonReady) {
    if (!neonInt) {
      errors.push("No Neon integration connected for this workspace.");
    } else {
      try {
        const neonCreds = await getDecryptedNeonCredentials(neonInt.id, workspaceId);
        const neon = await createNeonProject({
          name: `imagehub-${project.slug}`,
          region: project.database.region,
          credentials: neonCreds,
        });
        await prisma.projectDatabase.update({
          where: { projectId: project.id },
          data: {
            neonProjectId: neon.neonProjectId,
            neonBranchId: neon.neonBranchId,
            neonEndpointId: neon.neonEndpointId,
            neonDatabaseName: neon.neonDatabaseName,
            neonRoleName: neon.neonRoleName,
            encryptedConnectionUri: encryptSecret(neon.connectionUri),
            status: "READY",
            lastError: null,
          },
        });
        neonReady = true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Neon provisioning failed.";
        errors.push(msg);
        await prisma.projectDatabase.update({
          where: { projectId: project.id },
          data: { status: "FAILED", lastError: msg },
        });
      }
    }
  }

  if (!cloudinaryReady) {
    if (!cldInt) {
      errors.push("No Cloudinary integration connected for this workspace.");
    } else {
      try {
        const cldCreds = await getDecryptedCloudinaryCredentials(
          cldInt.id,
          workspaceId
        );
        await createCloudinaryProjectFolder(project.storage.folderPath, cldCreds);
        await prisma.projectStorage.update({
          where: { projectId: project.id },
          data: { status: "READY", lastError: null },
        });
        cloudinaryReady = true;
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Cloudinary folder creation failed.";
        errors.push(msg);
        await prisma.projectStorage.update({
          where: { projectId: project.id },
          data: { status: "FAILED", lastError: msg },
        });
      }
    }
  }

  const finalStatus = neonReady && cloudinaryReady ? "ACTIVE" : "FAILED";
  const updated = await prisma.project.update({
    where: { id: project.id },
    data: {
      status: finalStatus,
      neonIntegrationId: project.neonIntegrationId ?? neonInt?.id ?? null,
      cloudinaryIntegrationId:
        project.cloudinaryIntegrationId ?? cldInt?.id ?? null,
      provisioningError: errors.length > 0 ? errors.join(" | ") : null,
    },
    include: { database: true, storage: true },
  });

  await recordAuditLog({
    actorType: "USER",
    actorId: userId,
    workspaceId,
    projectId: project.id,
    action: "PROJECT_PROVISIONING_RETRIED",
    resourceType: "Project",
    resourceId: project.id,
    details: { status: finalStatus, errors },
    ipAddress,
  });

  return updated;
}

export async function deleteProjectSafely(
  projectId: string,
  workspaceId: string,
  userId: string,
  ipAddress?: string | null
) {
  const project = await prisma.project.findFirst({
    where: { id: projectId, workspaceId },
    include: { database: true },
  });

  if (!project) {
    return null;
  }

  await prisma.project.update({
    where: { id: project.id },
    data: { status: "DELETING" },
  });

  if (project.database?.neonProjectId && project.neonIntegrationId) {
    try {
      const neonCreds: NeonCredentials = await getDecryptedNeonCredentials(
        project.neonIntegrationId,
        workspaceId
      );
      await deleteNeonProject(project.database.neonProjectId, neonCreds);
    } catch (err) {
      console.error("Neon cleanup warning during project delete:", err);
    }
  }

  await prisma.project.delete({ where: { id: project.id } });

  await recordAuditLog({
    actorType: "USER",
    actorId: userId,
    workspaceId,
    action: "PROJECT_DELETED",
    resourceType: "Project",
    resourceId: project.id,
    details: { name: project.name, publicId: project.publicId },
    ipAddress,
  });

  return project;
}

export function serializeProject(project: {
  id: string;
  publicId: string;
  workspaceId?: string | null;
  neonIntegrationId?: string | null;
  cloudinaryIntegrationId?: string | null;
  name: string;
  slug: string;
  description: string | null;
  status: string;
  provisioningError: string | null;
  createdAt: Date;
  updatedAt: Date;
  database?: {
    id: string;
    provider: string;
    neonProjectId: string | null;
    neonBranchId: string | null;
    neonEndpointId: string | null;
    neonDatabaseName: string;
    region: string;
    quotaBytes: bigint;
    usedBytes: bigint;
    usageMeasuredAt: Date | null;
    usageSource: string;
    status: string;
    lastError: string | null;
  } | null;
  storage?: {
    id: string;
    provider: string;
    folderPath: string;
    quotaBytes: bigint;
    usedBytes: bigint;
    reservedBytes: bigint;
    assetCount: number;
    imageCount: number;
    videoCount: number;
    otherCount: number;
    lastSyncedAt: Date | null;
    status: string;
    lastError: string | null;
  } | null;
}) {
  return {
    id: project.id,
    publicId: project.publicId,
    workspaceId: project.workspaceId ?? null,
    neonIntegrationId: project.neonIntegrationId ?? null,
    cloudinaryIntegrationId: project.cloudinaryIntegrationId ?? null,
    name: project.name,
    slug: project.slug,
    description: project.description,
    status: project.status,
    provisioningError: project.provisioningError,
    createdAt: project.createdAt.toISOString(),
    updatedAt: project.updatedAt.toISOString(),
    database: project.database
      ? {
          id: project.database.id,
          provider: project.database.provider,
          neonProjectId: project.database.neonProjectId,
          neonBranchId: project.database.neonBranchId,
          neonEndpointId: project.database.neonEndpointId,
          neonDatabaseName: project.database.neonDatabaseName,
          region: project.database.region,
          quotaBytes: Number(project.database.quotaBytes),
          usedBytes: Number(project.database.usedBytes),
          usageMeasuredAt: project.database.usageMeasuredAt?.toISOString() ?? null,
          usageSource: project.database.usageSource,
          status: project.database.status,
          lastError: project.database.lastError,
        }
      : null,
    storage: project.storage
      ? {
          id: project.storage.id,
          provider: project.storage.provider,
          folderPath: project.storage.folderPath,
          quotaBytes: Number(project.storage.quotaBytes),
          usedBytes: Number(project.storage.usedBytes),
          reservedBytes: Number(project.storage.reservedBytes),
          availableBytes: Math.max(
            0,
            Number(
              project.storage.quotaBytes -
                project.storage.usedBytes -
                project.storage.reservedBytes
            )
          ),
          assetCount: project.storage.assetCount,
          imageCount: project.storage.imageCount,
          videoCount: project.storage.videoCount,
          otherCount: project.storage.otherCount,
          lastSyncedAt: project.storage.lastSyncedAt?.toISOString() ?? null,
          status: project.storage.status,
          lastError: project.storage.lastError,
        }
      : null,
  };
}
