import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  clearSessionCookie,
  getCurrentSession,
  LEGACY_SESSION_COOKIE_NAME,
  revokeSession,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";
import { getRequestIp, recordAuditLog } from "@/lib/audit";

export async function POST(request: NextRequest) {
  const ip = getRequestIp(request.headers);
  const session = await getCurrentSession();
  const cookieStore = await cookies();

  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const legacyToken = cookieStore.get(LEGACY_SESSION_COOKIE_NAME)?.value;

  if (token) await revokeSession(token);
  if (legacyToken) await revokeSession(legacyToken);

  await clearSessionCookie();

  if (session) {
    await recordAuditLog({
      actorType: "USER",
      actorId: session.user.id,
      workspaceId: session.workspace.id,
      action: "USER_LOGOUT",
      resourceType: "User",
      resourceId: session.user.id,
      ipAddress: ip,
    });
  }

  return NextResponse.json({ ok: true });
}
