import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { registerSchema } from "@/lib/validation";
import {
  createUserSession,
  hashPassword,
  setSessionCookie,
} from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { getRequestIp, recordAuditLog } from "@/lib/audit";
import { getInstanceSettings } from "@/lib/deployment";
import { generateRandomToken, hashSessionToken } from "@/lib/crypto";
import { sendTransactionalEmail } from "@/lib/email";
import { slugify } from "@/lib/format";

export async function POST(request: NextRequest) {
  const ip = getRequestIp(request.headers) ?? "unknown";

  const settings = await getInstanceSettings();
  if (!settings.allowPublicRegistration) {
    return NextResponse.json(
      {
        error:
          "Public registration is disabled on this ImageHub instance.",
      },
      { status: 403 }
    );
  }

  const rate = await checkRateLimit(`register:${ip}`, 5, 60 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many registration attempts. Please try again later." },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { name, email, password, workspaceName } = parsed.data;

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);
    const requiresVerification = settings.requireEmailVerification;

    const user = await prisma.$transaction(async (tx) => {
      const createdUser = await tx.user.create({
        data: {
          email,
          name,
          passwordHash,
          role: "DEVELOPER",
          emailVerifiedAt: requiresVerification ? null : new Date(),
        },
      });

      const wsName = workspaceName || `${name}'s Workspace`;
      const wsSlug = `${slugify(wsName) || "workspace"}-${createdUser.id.slice(0, 6)}`;

      await tx.workspace.create({
        data: {
          name: wsName,
          slug: wsSlug,
          ownerId: createdUser.id,
          members: {
            create: {
              userId: createdUser.id,
              role: "OWNER",
            },
          },
        },
      });

      return createdUser;
    });

    if (requiresVerification) {
      const rawToken = generateRandomToken(32);
      const tokenHash = hashSessionToken(rawToken);
      await prisma.emailVerificationToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      });

      const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
      const verifyUrl = `${appUrl}/verify-email?token=${rawToken}`;

      await sendTransactionalEmail({
        to: user.email,
        subject: "Verify your ImageHub email address",
        html: `<p>Welcome to ImageHub, ${user.name}.</p><p>Verify your email by clicking: <a href="${verifyUrl}">${verifyUrl}</a></p>`,
        text: `Welcome to ImageHub, ${user.name}. Verify your email: ${verifyUrl}`,
      });

      await recordAuditLog({
        actorType: "USER",
        actorId: user.id,
        action: "USER_REGISTERED_PENDING_VERIFICATION",
        resourceType: "User",
        resourceId: user.id,
        ipAddress: ip,
      });

      return NextResponse.json(
        {
          requiresEmailVerification: true,
          message:
            "Account created. Please verify your email address before signing in.",
        },
        { status: 201 }
      );
    }

    const { rawToken, expiresAt } = await createUserSession(user.id, {
      ipAddress: ip,
      userAgent: request.headers.get("user-agent"),
    });
    await setSessionCookie(rawToken, expiresAt);

    await recordAuditLog({
      actorType: "USER",
      actorId: user.id,
      action: "USER_REGISTERED",
      resourceType: "User",
      resourceId: user.id,
      ipAddress: ip,
    });

    return NextResponse.json(
      {
        requiresEmailVerification: false,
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
    console.error("Registration error:", err);
    return NextResponse.json(
      { error: "Failed to create account." },
      { status: 500 }
    );
  }
}
