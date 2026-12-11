import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { withProjectApi } from "@/lib/api-gateway";
import { prisma } from "@/lib/prisma";
import {
  validateDeclaredFile,
  verifyFileMagicBytes,
} from "@/services/file-validation";
import {
  commitStorageReservation,
  QuotaExceededError,
  releaseStorageReservation,
  reserveStorageQuota,
} from "@/services/quota.service";
import { uploadBufferToCloudinary } from "@/services/cloudinary.service";
import { getDecryptedCloudinaryCredentials } from "@/services/integration.service";

export async function POST(request: NextRequest) {
  return withProjectApi(request, "storage:write", async (ctx) => {
    if (!ctx.project.workspaceId || !ctx.project.cloudinaryIntegrationId) {
      return NextResponse.json(
        { error: "Project does not have a connected Cloudinary integration." },
        { status: 400 }
      );
    }

    let cldCreds;
    try {
      cldCreds = await getDecryptedCloudinaryCredentials(
        ctx.project.cloudinaryIntegrationId,
        ctx.project.workspaceId
      );
    } catch (err) {
      return NextResponse.json(
        {
          error:
            err instanceof Error
              ? err.message
              : "Cloudinary integration is unavailable.",
        },
        { status: 503 }
      );
    }

    const storage = await prisma.projectStorage.findUnique({
      where: { projectId: ctx.project.id },
    });
    if (!storage || storage.status !== "READY") {
      return NextResponse.json(
        { error: "Project storage is not provisioned or ready." },
        { status: 400 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Missing multipart 'file' field." },
        { status: 400 }
      );
    }

    const declared = validateDeclaredFile({
      filename: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
    });
    if (!declared.valid || !declared.resourceType) {
      return NextResponse.json(
        { error: declared.reason || "Invalid file." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const magicCheck = verifyFileMagicBytes(buffer, file.type);
    if (!magicCheck.valid || !magicCheck.resourceType) {
      return NextResponse.json(
        { error: magicCheck.reason || "File signature verification failed." },
        { status: 400 }
      );
    }

    const idempotencyKey =
      request.headers.get("x-idempotency-key")?.trim() || undefined;
    let reservationId: string | null = null;

    try {
      const reserved = await reserveStorageQuota({
        projectId: ctx.project.id,
        requestedBytes: BigInt(buffer.length),
        idempotencyKey,
      });
      reservationId = reserved.reservationId;

      const uniquePublicId = `${Date.now()}_${crypto.randomBytes(6).toString("hex")}`;
      const cldResourceType =
        magicCheck.resourceType === "VIDEO" ? "video" : "image";

      const uploaded = await uploadBufferToCloudinary({
        buffer,
        folder: storage.folderPath,
        publicId: uniquePublicId,
        resourceType: cldResourceType,
        credentials: cldCreds,
      });

      const actualBytes = BigInt(uploaded.bytes ?? buffer.length);

      const asset = await commitStorageReservation({
        reservationId,
        projectId: ctx.project.id,
        actualBytes,
        asset: {
          publicId: uploaded.public_id,
          folder: storage.folderPath,
          filename: file.name,
          resourceType: magicCheck.resourceType,
          format: uploaded.format || "",
          mimeType: file.type,
          width: typeof uploaded.width === "number" ? uploaded.width : null,
          height: typeof uploaded.height === "number" ? uploaded.height : null,
          duration:
            typeof uploaded.duration === "number" ? uploaded.duration : null,
          secureUrl: uploaded.secure_url,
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
            mimeType: asset.mimeType,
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
      if (reservationId) {
        await releaseStorageReservation(reservationId).catch(() => {});
      }
      if (err instanceof QuotaExceededError) {
        return NextResponse.json(
          {
            error: err.message,
            code: "QUOTA_EXCEEDED",
            availableBytes: Number(err.availableBytes),
          },
          { status: 413 }
        );
      }
      const message = err instanceof Error ? err.message : "Upload failed.";
      return NextResponse.json({ error: message }, { status: 500 });
    }
  });
}
