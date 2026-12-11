import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  clearSessionCookie,
  hashPassword,
  requireApiSession,
  verifyPassword,
} from "@/lib/auth";
import { changePasswordSchema } from "@/lib/validation";
import { getRequestIp, recordAuditLog } from "@/lib/audit";

const profileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80),
});

export async function GET() {
  const session = await requireApiSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sessions = await prisma.session.findMany({
    where: { userId: session.user.id, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      ipAddress: true,
      userAgent: true,
      createdAt: true,
      expiresAt: true,
    },
  });

  return NextResponse.json({
    user: session.user,
    workspace: session.workspace,
    sessions,
  });
}

export async function PATCH(request: NextRequest) {
  const session = await requireApiSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as Record<string, unknown>;

  if ("currentPassword" in body && "newPassword" in body) {
    const parsed = changePasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({ where: { id: session.user.id } });
    if (!user) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const valid = await verifyPassword(user.passwordHash, parsed.data.currentPassword);
    if (!valid) {
      return NextResponse.json(
        { error: "Current password is incorrect." },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.newPassword);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });

    await recordAuditLog({
      actorType: "USER",
      actorId: user.id,
      action: "PASSWORD_CHANGED",
      resourceType: "User",
      resourceId: user.id,
      ipAddress: getRequestIp(request.headers),
    });

    return NextResponse.json({ ok: true });
  }

  const parsed = profileUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid profile data." }, { status: 400 });
  }

  const updated = await prisma.user.update({
    where: { id: session.user.id },
    data: { name: parsed.data.name },
    select: { id: true, name: true, email: true, role: true },
  });

  return NextResponse.json({ user: updated });
}

export async function DELETE(request: NextRequest) {
  const session = await requireApiSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (session.user.role === "PLATFORM_OWNER") {
    const ownerCount = await prisma.user.count({
      where: { role: "PLATFORM_OWNER" },
    });
    if (ownerCount <= 1) {
      return NextResponse.json(
        { error: "Cannot delete the sole platform owner account." },
        { status: 400 }
      );
    }
  }

  await prisma.user.delete({ where: { id: session.user.id } });
  await clearSessionCookie();

  await recordAuditLog({
    actorType: "USER",
    actorId: session.user.id,
    action: "USER_ACCOUNT_DELETED",
    resourceType: "User",
    resourceId: session.user.id,
    ipAddress: getRequestIp(request.headers),
  });

  return NextResponse.json({ ok: true });
}
