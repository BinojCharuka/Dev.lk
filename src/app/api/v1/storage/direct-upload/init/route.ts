import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { withProjectApi } from "@/lib/api-gateway";
import { prisma } from "@/lib/prisma";
import { directUploadInitSchema } from "@/lib/validation";
import { validateDeclaredFile } from "@/services/file-validation";
import {
  QuotaExceededError,
  reserveStorageQuota,
} from "@/services/quota.service";
import { generateSignedDirectUpload } from "@/services/cloudinary.service";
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
        { error: "Project storage is not ready." },
        { status: 400 }
      );
    }

    const body = await request.json();
    const parsed = directUploadInitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const declared = validateDeclaredFile({
      filename: parsed.data.filename,
      mimeType: parsed.data.mimeType,
      sizeBytes: parsed.data.expectedBytes,
    });
    if (!declared.valid || !declared.resourceType) {
      return NextResponse.json(
        { error: declared.reason || "Invalid file." },
        { status: 400 }
      );
    }

    try {
      const idempotencyKey =
        request.headers.get("x-idempotency-key")?.trim() || undefined;
      const reservation = await reserveStorageQuota({
        projectId: ctx.project.id,
        requestedBytes: BigInt(parsed.data.expectedBytes),
        idempotencyKey,
      });

      const cldType = declared.resourceType === "VIDEO" ? "video" : "image";
      const publicIdLeaf = `${Date.now()}_${crypto.randomBytes(6).toString("hex")}`;
      const signed = generateSignedDirectUpload({
        folder: storage.folderPath,
        publicId: publicIdLeaf,
        resourceType: cldType,
        credentials: cldCreds,
      });

      return NextResponse.json({
        reservationId: reservation.reservationId,
        upload: signed,
      });
    } catch (err) {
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
      const message =
        err instanceof Error
          ? err.message
          : "Failed to initialize direct upload.";
      return NextResponse.json({ error: message }, { status: 500 });
    }
  });
}
