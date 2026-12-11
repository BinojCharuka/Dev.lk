import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { loginSchema } from "@/lib/validation";
import {
  createUserSession,
  setSessionCookie,
  verifyPassword,
} from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { getRequestIp, recordAuditLog } from "@/lib/audit";
import { getInstanceSettings } from "@/lib/deployment";

export async function POST(request: NextRequest) {
  const ip = getRequestIp(request.headers) ?? "unknown";

  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { email, password } = parsed.data;
    const rateKey = `login:${ip}:${email}`;
    const rate = await checkRateLimit(rateKey, 5, 15 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error:
            "Too many sign-in attempts. Please wait 15 minutes before trying again.",
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(Math.ceil((rate.resetAt - Date.now()) / 1000)),
          },
        }
      );
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const valid = await verifyPassword(user.passwordHash, password);
    if (!valid) {
      await recordAuditLog({
        actorType: "USER",
        actorId: user.id,
        action: "USER_LOGIN_FAILED",
        resourceType: "User",
        resourceId: user.id,
        details: { reason: "invalid_password" },
        ipAddress: ip,
      });

      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const settings = await getInstanceSettings();
    if (
      settings.requireEmailVerification &&
      !user.emailVerifiedAt &&
      user.role !== "PLATFORM_OWNER"
    ) {
      return NextResponse.json(
        {
          error:
            "Please verify your email address before signing in. Check your inbox for the verification link.",
          code: "EMAIL_NOT_VERIFIED",
        },
        { status: 403 }
      );
    }

    const { rawToken, expiresAt } = await createUserSession(user.id, {
      ipAddress: ip,
      userAgent: request.headers.get("user-agent"),
    });

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    await setSessionCookie(rawToken, expiresAt);

    await recordAuditLog({
      actorType: "USER",
      actorId: user.id,
      action: "USER_LOGIN_SUCCESS",
      resourceType: "User",
      resourceId: user.id,
      ipAddress: ip,
    });

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Unable to process sign-in request." },
      { status: 500 }
    );
  }
}
