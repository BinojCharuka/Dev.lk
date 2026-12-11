import { NextRequest, NextResponse } from "next/server";
import { withProjectApi } from "@/lib/api-gateway";
import { prisma } from "@/lib/prisma";
import { directUploadCompleteSchema } from "@/lib/validation";
import {
  deleteCloudinaryAsset,
  verifyCloudinaryAsset,
} from "@/services/cloudinary.service";
import {
  commitStorageReservation,
  QuotaExceededError,
  releaseStorageReservation,
} from "@/services/quota.service";
import { getDecryptedCloudinaryCredentials } from "@/services/integration.service";

export async function POST(request: NextRequest) {
  return withProjectApi(request, "storage:write", async (ctx) => {
    if (!ctx.project.workspaceId || !ctx.project.cloudinaryIntegrationId) {
      return NextResponse.json(
        { error: "Project does not have a connected Cloudinary integration." },
        { status: 400 }
      );
    }

    const cldCreds = await getDecryptedCloudinaryCredentials(
      ctx.project.cloudinaryIntegrationId,
      ctx.project.workspaceId
    );

    const body = await request.json();
    const parsed = directUploadCompleteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const storage = await prisma.projectStorage.findUnique({
      where: { projectId: ctx.project.id },
    });
    if (!storage) {
      return NextResponse.json({ error: "Project storage not found." }, { status: 404 });
    }

    try {
      const verified = await verifyCloudinaryAsset(
        parsed.data.publicId,
        parsed.data.resourceType,
        cldCreds
      );

      if (
        !verified.publicId.startsWith(storage.folderPath) &&
        verified.folder !== storage.folderPath
      ) {
        await releaseStorageReservation(parsed.data.reservationId);
        return NextResponse.json(
          { error: "Uploaded asset does not belong to this project's folder." },
          { status: 403 }
        );
      }

      const resourceType =
        parsed.data.resourceType === "video" ? "VIDEO" : "IMAGE";
      const mimeType =
        resourceType === "VIDEO"
          ? `video/${verified.format || "mp4"}`
          : `image/${verified.format === "jpg" ? "jpeg" : verified.format || "png"}`;

      const asset = await commitStorageReservation({
        reservationId: parsed.data.reservationId,
        projectId: ctx.project.id,
        actualBytes: BigInt(verified.bytes),
        asset: {
          publicId: verified.publicId,
          folder: storage.folderPath,
          filename:
            parsed.data.filename ||
            verified.publicId.split("/").pop() ||
            "upload",
          resourceType,
          format: verified.format,
          mimeType,
          width: verified.width,
          height: verified.height,
          duration: verified.duration,
          secureUrl: verified.secureUrl,
        },
      });

      return NextResponse.json(
        {
          file: {
            id: asset.id,
            publicId: asset.publicId,
            filename: asset.filename,
            resourceType: asset.resourceType,
            format: asset.format,
            bytes: Number(asset.bytes),
            width: asset.width,
            height: asset.height,
            duration: asset.duration,
            url: asset.secureUrl,
            createdAt: asset.createdAt.toISOString(),
          },
        },
        { status: 201 }
      );
    } catch (err) {
      await releaseStorageReservation(parsed.data.reservationId).catch(() => {});
      if (err instanceof QuotaExceededError) {
        await deleteCloudinaryAsset(
          parsed.data.publicId,
          parsed.data.resourceType,
          cldCreds
        ).catch(() => {});
        return NextResponse.json(
          { error: err.message, code: "QUOTA_EXCEEDED" },
          { status: 413 }
        );
      }
      const message =
        err instanceof Error ? err.message : "Failed to verify direct upload.";
      return NextResponse.json({ error: message }, { status: 400 });
    }
  });
}
