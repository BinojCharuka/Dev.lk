import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateApiKeySecret, hashApiKey } from "@/lib/crypto";
import { recordAuditLog } from "@/lib/audit";

export type ApiPermission =
  | "db:read"
  | "db:write"
  | "storage:read"
  | "storage:write";

export interface AuthenticatedProjectContext {
  project: {
    id: string;
    publicId: string;
    workspaceId: string | null;
    neonIntegrationId: string | null;
    cloudinaryIntegrationId: string | null;
    name: string;
    slug: string;
    status: string;
  };
  apiKey: {
    id: string;
    name: string;
    keyPrefix: string;
    permissions: string[];
  };
}

export class ApiAuthError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 401) {
    super(message);
    this.name = "ApiAuthError";
    this.statusCode = statusCode;
  }
}

export async function authenticateProjectApiKey(
  request: NextRequest,
  requiredPermission?: ApiPermission
): Promise<AuthenticatedProjectContext> {
  const authHeader = request.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new ApiAuthError("Missing or malformed Authorization Bearer token.", 401);
  }

  const rawKey = authHeader.slice(7).trim();
  if (!rawKey.startsWith("ih_live_")) {
    throw new ApiAuthError("Invalid ImageHub API key format.", 401);
  }

  const keyHash = hashApiKey(rawKey);
  const apiKey = await prisma.apiKey.findUnique({
    where: { keyHash },
    include: {
      project: {
        select: {
          id: true,
          publicId: true,
          workspaceId: true,
          neonIntegrationId: true,
          cloudinaryIntegrationId: true,
          name: true,
          slug: true,
          status: true,
          workspace: {
            select: { isActive: true },
          },
        },
      },
    },
  });

  if (!apiKey) {
    throw new ApiAuthError("Invalid API key.", 401);
  }

  if (apiKey.status !== "ACTIVE") {
    throw new ApiAuthError("API key has been revoked.", 401);
  }

  if (apiKey.expiresAt && apiKey.expiresAt < new Date()) {
    throw new ApiAuthError("API key has expired.", 401);
  }

  if (apiKey.project.workspace && !apiKey.project.workspace.isActive) {
    throw new ApiAuthError("Workspace is suspended.", 403);
  }

  if (apiKey.project.status !== "ACTIVE") {
    throw new ApiAuthError(
      `Project is not active (current status: ${apiKey.project.status}).`,
      403
    );
  }

  // Never trust client-supplied project ID without verifying key ownership
  const headerProjectId = request.headers.get("x-imagehub-project-id")?.trim();
  if (headerProjectId && headerProjectId !== apiKey.project.publicId) {
    throw new ApiAuthError(
      "Project ID mismatch: API key does not belong to the specified project.",
      403
    );
  }

  if (requiredPermission && !apiKey.permissions.includes(requiredPermission)) {
    throw new ApiAuthError(
      `API key lacks required permission: ${requiredPermission}.`,
      403
    );
  }

  // Update lastUsedAt asynchronously without blocking request latency
  prisma.apiKey
    .update({
      where: { id: apiKey.id },
      data: { lastUsedAt: new Date() },
    })
    .catch(() => {});

  return {
    project: {
      id: apiKey.project.id,
      publicId: apiKey.project.publicId,
      workspaceId: apiKey.project.workspaceId,
      neonIntegrationId: apiKey.project.neonIntegrationId,
      cloudinaryIntegrationId: apiKey.project.cloudinaryIntegrationId,
      name: apiKey.project.name,
      slug: apiKey.project.slug,
      status: apiKey.project.status,
    },
    apiKey: {
      id: apiKey.id,
      name: apiKey.name,
      keyPrefix: apiKey.keyPrefix,
      permissions: apiKey.permissions,
    },
  };
}

export async function createProjectApiKey(params: {
  projectId: string;
  workspaceId?: string;
  name: string;
  permissions: string[];
  adminId: string;
  ipAddress?: string | null;
}) {
  const { rawKey, keyPrefix, keyHash } = generateApiKeySecret();
  const created = await prisma.apiKey.create({
    data: {
      projectId: params.projectId,
      name: params.name,
      keyPrefix,
      keyHash,
      permissions: params.permissions,
      status: "ACTIVE",
    },
  });

  await recordAuditLog({
    actorType: "USER",
    actorId: params.adminId,
    workspaceId: params.workspaceId,
    projectId: params.projectId,
    action: "API_KEY_CREATED",
    resourceType: "ApiKey",
    resourceId: created.id,
    details: { name: created.name, keyPrefix: created.keyPrefix },
    ipAddress: params.ipAddress,
  });

  return {
    apiKey: created,
    rawKey,
  };
}

export async function revokeApiKey(params: {
  keyId: string;
  projectId: string;
  workspaceId?: string;
  adminId: string;
  ipAddress?: string | null;
}) {
  const updated = await prisma.apiKey.updateMany({
    where: { id: params.keyId, projectId: params.projectId, status: "ACTIVE" },
    data: { status: "REVOKED", revokedAt: new Date() },
  });

  if (updated.count === 0) {
    return null;
  }

  await recordAuditLog({
    actorType: "USER",
    actorId: params.adminId,
    workspaceId: params.workspaceId,
    projectId: params.projectId,
    action: "API_KEY_REVOKED",
    resourceType: "ApiKey",
    resourceId: params.keyId,
    ipAddress: params.ipAddress,
  });

  return true;
}

export async function rotateApiKey(params: {
  keyId: string;
  projectId: string;
  workspaceId?: string;
  adminId: string;
  ipAddress?: string | null;
}) {
  const existing = await prisma.apiKey.findFirst({
    where: { id: params.keyId, projectId: params.projectId },
  });

  if (!existing) return null;

  const { rawKey, keyPrefix, keyHash } = generateApiKeySecret();

  const newKey = await prisma.$transaction(async (tx) => {
    await tx.apiKey.update({
      where: { id: existing.id },
      data: { status: "REVOKED", revokedAt: new Date() },
    });

    return tx.apiKey.create({
      data: {
        projectId: params.projectId,
        name: existing.name,
        keyPrefix,
        keyHash,
        permissions: existing.permissions,
        status: "ACTIVE",
      },
    });
  });

  await recordAuditLog({
    actorType: "USER",
    actorId: params.adminId,
    workspaceId: params.workspaceId,
    projectId: params.projectId,
    action: "API_KEY_ROTATED",
    resourceType: "ApiKey",
    resourceId: newKey.id,
    details: { previousKeyId: existing.id, newPrefix: keyPrefix },
    ipAddress: params.ipAddress,
  });

  return { apiKey: newKey, rawKey };
}
