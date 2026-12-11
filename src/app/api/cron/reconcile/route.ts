import { NextRequest, NextResponse } from "next/server";
import { safeEqual } from "@/lib/crypto";
import { reconcileExpiredReservations } from "@/services/quota.service";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization");

  if (!cronSecret || !auth || !auth.startsWith("Bearer ")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const provided = auth.slice(7).trim();
  if (!safeEqual(provided, cronSecret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [releasedReservations, deletedSessions, deletedIdempotency] =
    await Promise.all([
      reconcileExpiredReservations(),
      prisma.adminSession.deleteMany({
        where: { expiresAt: { lt: new Date() } },
      }),
      prisma.idempotencyKey.deleteMany({
        where: { expiresAt: { lt: new Date() } },
      }),
    ]);

  return NextResponse.json({
    ok: true,
    releasedReservations,
    purgedExpiredSessions: deletedSessions.count,
    purgedIdempotencyKeys: deletedIdempotency.count,
  });
}
