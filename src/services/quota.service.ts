import { MediaResourceType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { deleteCloudinaryAsset } from "@/services/cloudinary.service";
import { getDecryptedCloudinaryCredentials } from "@/services/integration.service";

const RESERVATION_TTL_MS = 15 * 60 * 1000;

export class QuotaExceededError extends Error {
  availableBytes: bigint;
  requestedBytes: bigint;

  constructor(availableBytes: bigint, requestedBytes: bigint) {
    super(
      `Storage quota exceeded. Available: ${availableBytes.toString()} bytes, requested: ${requestedBytes.toString()} bytes.`
    );
    this.name = "QuotaExceededError";
    this.availableBytes = availableBytes;
    this.requestedBytes = requestedBytes;
  }
}

export async function reconcileExpiredReservations(projectId?: string): Promise<number> {
  const now = new Date();
  const expired = await prisma.uploadReservation.findMany({
    where: {
      status: "PENDING",
      expiresAt: { lt: now },
      ...(projectId ? { projectId } : {}),
    },
  });

  if (expired.length === 0) return 0;

  let releasedCount = 0;
  for (const res of expired) {
    await prisma.$transaction(async (tx) => {
      const updated = await tx.uploadReservation.updateMany({
        where: { id: res.id, status: "PENDING" },
        data: { status: "EXPIRED" },
      });
      if (updated.count === 0) return;

      await tx.projectStorage.update({
        where: { projectId: res.projectId },
        data: {
          reservedBytes: {
            decrement: res.requestedBytes,
          },
        },
      });
      releasedCount += 1;
    });
  }

  return releasedCount;
}

export async function reserveStorageQuota(params: {
  projectId: string;
  requestedBytes: bigint;
  idempotencyKey?: string;
}): Promise<{ reservationId: string; availableAfterBytes: bigint }> {
  if (params.requestedBytes <= BigInt(0)) {
    throw new Error("Requested bytes must be positive.");
  }

  await reconcileExpiredReservations(params.projectId);

  return prisma.$transaction(
    async (tx) => {
      const rows = await tx.$queryRaw<
        Array<{
          id: string;
          quotaBytes: bigint;
          usedBytes: bigint;
          reservedBytes: bigint;
        }>
      >`
        SELECT id, "quotaBytes", "usedBytes", "reservedBytes"
        FROM "ProjectStorage"
        WHERE "projectId" = ${params.projectId}
        FOR UPDATE
      `;

      const storage = rows[0];
      if (!storage) {
        throw new Error("Project storage configuration not found.");
      }

      const available =
        storage.quotaBytes - storage.usedBytes - storage.reservedBytes;

      if (params.requestedBytes > available) {
        throw new QuotaExceededError(
          available > BigInt(0) ? available : BigInt(0),
          params.requestedBytes
        );
      }

      const reservation = await tx.uploadReservation.create({
        data: {
          projectId: params.projectId,
          idempotencyKey: params.idempotencyKey ?? null,
          requestedBytes: params.requestedBytes,
          status: "PENDING",
          expiresAt: new Date(Date.now() + RESERVATION_TTL_MS),
        },
      });

      await tx.projectStorage.update({
        where: { id: storage.id },
        data: {
          reservedBytes: { increment: params.requestedBytes },
        },
      });

      return {
        reservationId: reservation.id,
        availableAfterBytes: available - params.requestedBytes,
      };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
  );
}

export async function commitStorageReservation(params: {
  reservationId: string;
  projectId: string;
  actualBytes: bigint;
  asset: {
    publicId: string;
    folder: string;
    filename: string;
    resourceType: MediaResourceType;
    format: string;
    mimeType: string;
    width: number | null;
    height: number | null;
    duration: number | null;
    secureUrl: string;
    metadata?: Record<string, unknown>;
  };
}) {
  return prisma.$transaction(async (tx) => {
    const reservation = await tx.uploadReservation.findUnique({
      where: { id: params.reservationId },
    });

    if (!reservation || reservation.projectId !== params.projectId) {
      throw new Error("Upload reservation not found.");
    }
    if (reservation.status !== "PENDING") {
      throw new Error(`Upload reservation is already ${reservation.status}.`);
    }

    const storage = await tx.projectStorage.findUnique({
      where: { projectId: params.projectId },
    });
    if (!storage) {
      throw new Error("Project storage record not found.");
    }

    const projectedUsed = storage.usedBytes + params.actualBytes;
    if (projectedUsed > storage.quotaBytes) {
      throw new QuotaExceededError(
        storage.quotaBytes - storage.usedBytes,
        params.actualBytes
      );
    }

    await tx.uploadReservation.update({
      where: { id: reservation.id },
      data: { status: "COMMITTED" },
    });

    const mediaAsset = await tx.mediaAsset.create({
      data: {
        projectId: params.projectId,
        publicId: params.asset.publicId,
        folder: params.asset.folder,
        filename: params.asset.filename,
        resourceType: params.asset.resourceType,
        format: params.asset.format,
        mimeType: params.asset.mimeType,
        bytes: params.actualBytes,
        width: params.asset.width,
        height: params.asset.height,
        duration: params.asset.duration,
        secureUrl: params.asset.secureUrl,
        metadata: (params.asset.metadata ?? {}) as Prisma.InputJsonValue,
      },
    });

    const nextReserved =
      storage.reservedBytes >= reservation.requestedBytes
        ? storage.reservedBytes - reservation.requestedBytes
        : BigInt(0);

    await tx.projectStorage.update({
      where: { id: storage.id },
      data: {
        usedBytes: projectedUsed,
        reservedBytes: nextReserved,
        assetCount: { increment: 1 },
        imageCount:
          params.asset.resourceType === "IMAGE" ? { increment: 1 } : undefined,
        videoCount:
          params.asset.resourceType === "VIDEO" ? { increment: 1 } : undefined,
        otherCount:
          params.asset.resourceType === "RAW" ? { increment: 1 } : undefined,
      },
    });

    await tx.usageEvent.create({
      data: {
        projectId: params.projectId,
        service: "STORAGE",
        eventType: "MEDIA_UPLOADED",
        deltaBytes: params.actualBytes,
        metadata: {
          assetId: mediaAsset.id,
          resourceType: params.asset.resourceType,
          format: params.asset.format,
        },
      },
    });

    return mediaAsset;
  });
}

export async function releaseStorageReservation(reservationId: string) {
  await prisma.$transaction(async (tx) => {
    const reservation = await tx.uploadReservation.findUnique({
      where: { id: reservationId },
    });
    if (!reservation || reservation.status !== "PENDING") return;

    await tx.uploadReservation.update({
      where: { id: reservationId },
      data: { status: "RELEASED" },
    });

    const storage = await tx.projectStorage.findUnique({
      where: { projectId: reservation.projectId },
    });
    if (!storage) return;

    const nextReserved =
      storage.reservedBytes >= reservation.requestedBytes
        ? storage.reservedBytes - reservation.requestedBytes
        : BigInt(0);

    await tx.projectStorage.update({
      where: { id: storage.id },
      data: { reservedBytes: nextReserved },
    });
  });
}

export async function deleteMediaAndReconcile(
  projectId: string,
  assetId: string
) {
  const [asset, project] = await Promise.all([
    prisma.mediaAsset.findFirst({ where: { id: assetId, projectId } }),
    prisma.project.findUnique({
      where: { id: projectId },
      select: { workspaceId: true, cloudinaryIntegrationId: true },
    }),
  ]);
  if (!asset) {
    return null;
  }

  const cldType =
    asset.resourceType === "VIDEO"
      ? "video"
      : asset.resourceType === "IMAGE"
        ? "image"
        : "raw";

  const cldCreds =
    project?.workspaceId && project?.cloudinaryIntegrationId
      ? await getDecryptedCloudinaryCredentials(
          project.cloudinaryIntegrationId,
          project.workspaceId
        )
      : undefined;

  await deleteCloudinaryAsset(asset.publicId, cldType, cldCreds);

  await prisma.$transaction(async (tx) => {
    await tx.mediaAsset.delete({ where: { id: asset.id } });
    const storage = await tx.projectStorage.findUnique({
      where: { projectId },
    });
    if (storage) {
      const nextUsed =
        storage.usedBytes >= asset.bytes ? storage.usedBytes - asset.bytes : BigInt(0);
      await tx.projectStorage.update({
        where: { id: storage.id },
        data: {
          usedBytes: nextUsed,
          assetCount: Math.max(0, storage.assetCount - 1),
          imageCount:
            asset.resourceType === "IMAGE"
              ? Math.max(0, storage.imageCount - 1)
              : storage.imageCount,
          videoCount:
            asset.resourceType === "VIDEO"
              ? Math.max(0, storage.videoCount - 1)
              : storage.videoCount,
          otherCount:
            asset.resourceType === "RAW"
              ? Math.max(0, storage.otherCount - 1)
              : storage.otherCount,
        },
      });
    }

    await tx.usageEvent.create({
      data: {
        projectId,
        service: "STORAGE",
        eventType: "MEDIA_DELETED",
        deltaBytes: -asset.bytes,
        metadata: { assetId: asset.id, publicId: asset.publicId },
      },
    });
  });

  return asset;
}
