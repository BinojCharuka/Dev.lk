import { NextRequest, NextResponse } from "next/server";
import { safeEqual } from "@/lib/crypto";
import { reconcileExpiredReservations } from "@/services/quota.service";
import { prisma } from "@/lib/prisma";

async function handleReconcile(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization");

  if (!cronSecret || !auth || !auth.startsWith("Bearer ")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const provided = auth.slice(7).trim();
  if (!safeEqual(provided, cronSecret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();

  const [
    releasedReservations,
    deletedUserSessions,
    deletedAdminSessions,
    deletedVerificationTokens,
    deletedResetTokens,
    deletedIdempotency,
  ] = await Promise.all([
    reconcileExpiredReservations(),
    prisma.session.deleteMany({
      where: { expiresAt: { lt: now } },
    }),
    prisma.adminSession.deleteMany({
      where: { expiresAt: { lt: now } },
    }),
    prisma.emailVerificationToken.deleteMany({
      where: { expiresAt: { lt: now } },
    }),
    prisma.passwordResetToken.deleteMany({
      where: { expiresAt: { lt: now } },
    }),
    prisma.idempotencyKey.deleteMany({
      where: { expiresAt: { lt: now } },
    }),
  ]);

  return NextResponse.json({
    ok: true,
    releasedReservations,
    purgedExpiredSessions:
      deletedUserSessions.count + deletedAdminSessions.count,
    purgedExpiredTokens:
      deletedVerificationTokens.count + deletedResetTokens.count,
    purgedIdempotencyKeys: deletedIdempotency.count,
  });
}

export async function GET(request: NextRequest) {
  return handleReconcile(request);
}

export async function POST(request: NextRequest) {
  return handleReconcile(request);
}
