import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { setupSchema } from "@/lib/validation";
import {
  createUserSession,
  hashPassword,
  setSessionCookie,
} from "@/lib/auth";
import { needsFirstRunSetup } from "@/lib/deployment";
import { slugify } from "@/lib/format";
import { getRequestIp, recordAuditLog } from "@/lib/audit";

export async function POST(request: NextRequest) {
  const setupAllowed = await needsFirstRunSetup();
  if (!setupAllowed) {
    return NextResponse.json(
      { error: "Initial setup has already been completed." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const parsed = setupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { name, email, password, instanceName, allowPublicRegistration } =
      parsed.data;

    const passwordHash = await hashPassword(password);

    const user = await prisma.$transaction(async (tx) => {
      const owner = await tx.user.create({
        data: {
          email,
          name,
          passwordHash,
          role: "PLATFORM_OWNER",
          emailVerifiedAt: new Date(),
        },
      });

      await tx.workspace.create({
        data: {
          name: `${name}'s Workspace`,
          slug: `${slugify(name) || "owner"}-${owner.id.slice(0, 6)}`,
          ownerId: owner.id,
          members: {
            create: { userId: owner.id, role: "OWNER" },
          },
        },
      });

      await tx.systemSetting.upsert({
        where: { key: "instance_config" },
        update: {
          value: {
            instanceName,
            allowPublicRegistration,
            requireEmailVerification: false,
          },
        },
        create: {
          key: "instance_config",
          value: {
            instanceName,
            allowPublicRegistration,
            requireEmailVerification: false,
          },
        },
      });

      return owner;
    });

    const ip = getRequestIp(request.headers);
    const { rawToken, expiresAt } = await createUserSession(user.id, {
      ipAddress: ip,
      userAgent: request.headers.get("user-agent"),
    });
    await setSessionCookie(rawToken, expiresAt);

    await recordAuditLog({
      actorType: "USER",
      actorId: user.id,
      action: "FIRST_RUN_SETUP_COMPLETED",
      resourceType: "User",
      resourceId: user.id,
      ipAddress: ip,
    });

    return NextResponse.json(
      {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Setup error:", err);
    return NextResponse.json(
      { error: "Failed to complete initial setup." },
      { status: 500 }
    );
  }
}
