import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { forgotPasswordSchema } from "@/lib/validation";
import { checkRateLimit } from "@/lib/rate-limit";
import { generateRandomToken, hashSessionToken } from "@/lib/crypto";
import { sendTransactionalEmail } from "@/lib/email";
import { getRequestIp } from "@/lib/audit";

export async function POST(request: NextRequest) {
  const ip = getRequestIp(request.headers) ?? "unknown";
  const rate = await checkRateLimit(`forgot-pw:${ip}`, 5, 15 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please wait before trying again." },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Enter a valid email address." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email },
    });

    if (user) {
      const rawToken = generateRandomToken(32);
      const tokenHash = hashSessionToken(rawToken);

      await prisma.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
        },
      });

      const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
      const resetUrl = `${appUrl}/reset-password?token=${rawToken}`;

      await sendTransactionalEmail({
        to: user.email,
        subject: "Reset your ImageHub password",
        html: `<p>Click the link below to reset your ImageHub password (expires in 1 hour):</p><p><a href="${resetUrl}">${resetUrl}</a></p>`,
        text: `Reset your ImageHub password (expires in 1 hour): ${resetUrl}`,
      });
    }

    // Always return 200 to prevent account enumeration
    return NextResponse.json({
      ok: true,
      message:
        "If an account with that email exists, a password reset link has been sent.",
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to process password reset request." },
      { status: 500 }
    );
  }
}
