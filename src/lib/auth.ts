import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { hash, verify } from "@node-rs/argon2";
import { prisma } from "@/lib/prisma";
import { generateRandomToken, hashSessionToken } from "@/lib/crypto";
import { needsFirstRunSetup } from "@/lib/deployment";

export const SESSION_COOKIE_NAME = "ih_session";
export const LEGACY_SESSION_COOKIE_NAME = "ih_admin_session";
export const WORKSPACE_COOKIE_NAME = "ih_workspace_id";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export async function hashPassword(plainPassword: string): Promise<string> {
  return hash(plainPassword, {
    algorithm: 2, // Argon2id
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });
}

export async function verifyPassword(
  passwordHash: string,
  plainPassword: string
): Promise<boolean> {
  try {
    return await verify(passwordHash, plainPassword);
  } catch {
    return false;
  }
}

// Backward-compatible alias
export const verifyAdminPassword = verifyPassword;

export async function createUserSession(
  userId: string,
  meta?: { ipAddress?: string | null; userAgent?: string | null }
): Promise<{ rawToken: string; expiresAt: Date }> {
  const rawToken = generateRandomToken(32);
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await prisma.session.create({
    data: {
      userId,
      tokenHash,
      expiresAt,
      ipAddress: meta?.ipAddress ?? null,
      userAgent: meta?.userAgent ?? null,
    },
  });

  return { rawToken, expiresAt };
}

export async function setSessionCookie(rawToken: string, expiresAt: Date) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
  cookieStore.delete(LEGACY_SESSION_COOKIE_NAME);
  cookieStore.delete(WORKSPACE_COOKIE_NAME);
}

export interface AuthenticatedSession {
  sessionId: string;
  user: {
    id: string;
    email: string;
    name: string;
    role: "PLATFORM_OWNER" | "DEVELOPER";
    emailVerifiedAt: Date | null;
    lastLoginAt: Date | null;
  };
  workspace: {
    id: string;
    name: string;
    slug: string;
    role: "OWNER" | "MEMBER";
  };
}

async function resolveActiveWorkspaceForUser(
  userId: string,
  requestedWorkspaceId?: string
) {
  if (requestedWorkspaceId) {
    const member = await prisma.workspaceMember.findUnique({
      where: {
        workspaceId_userId: {
          workspaceId: requestedWorkspaceId,
          userId,
        },
      },
      include: { workspace: true },
    });
    if (member && member.workspace.isActive) {
      return {
        id: member.workspace.id,
        name: member.workspace.name,
        slug: member.workspace.slug,
        role: member.role,
      };
    }
  }

  const firstMember = await prisma.workspaceMember.findFirst({
    where: { userId, workspace: { isActive: true } },
    include: { workspace: true },
    orderBy: { createdAt: "asc" },
  });

  if (firstMember) {
    return {
      id: firstMember.workspace.id,
      name: firstMember.workspace.name,
      slug: firstMember.workspace.slug,
      role: firstMember.role,
    };
  }

  // Fallback: auto-create default workspace if user somehow has none
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { name: true },
  });
  const slug = `ws-${userId.slice(0, 8)}`;
  const created = await prisma.workspace.create({
    data: {
      name: `${user?.name || "Personal"}'s Workspace`,
      slug,
      ownerId: userId,
      members: { create: { userId, role: "OWNER" } },
    },
  });

  return {
    id: created.id,
    name: created.name,
    slug: created.slug,
    role: "OWNER" as const,
  };
}

export async function getCurrentSession(): Promise<AuthenticatedSession | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const workspaceCookie = cookieStore.get(WORKSPACE_COOKIE_NAME)?.value;

  if (rawToken) {
    const tokenHash = hashSessionToken(rawToken);
    const session = await prisma.session.findUnique({
      where: { tokenHash },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            role: true,
            emailVerifiedAt: true,
            lastLoginAt: true,
          },
        },
      },
    });

    if (session) {
      if (session.expiresAt < new Date()) {
        await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
        return null;
      }

      const workspace = await resolveActiveWorkspaceForUser(
        session.user.id,
        workspaceCookie
      );

      return {
        sessionId: session.id,
        user: session.user,
        workspace,
      };
    }
  }

  // Legacy v1.0 cookie fallback so existing logged-in admin isn't logged out unexpectedly
  const legacyToken = cookieStore.get(LEGACY_SESSION_COOKIE_NAME)?.value;
  if (legacyToken) {
    const tokenHash = hashSessionToken(legacyToken);
    const legacy = await prisma.adminSession.findUnique({
      where: { tokenHash },
      include: { admin: true },
    });
    if (legacy && legacy.expiresAt >= new Date()) {
      const migratedUser = await prisma.user.findUnique({
        where: { email: legacy.admin.email },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          emailVerifiedAt: true,
          lastLoginAt: true,
        },
      });
      if (migratedUser) {
        const workspace = await resolveActiveWorkspaceForUser(
          migratedUser.id,
          workspaceCookie
        );
        return {
          sessionId: legacy.id,
          user: migratedUser,
          workspace,
        };
      }
    }
  }

  return null;
}

export async function requireSession(): Promise<AuthenticatedSession> {
  if (await needsFirstRunSetup()) {
    redirect("/setup");
  }
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }
  return session;
}

export async function requireApiSession(): Promise<AuthenticatedSession | null> {
  return getCurrentSession();
}

// Backward-compatible aliases for existing v1.0 routes
export async function getAdminSession() {
  const session = await getCurrentSession();
  if (!session) return null;
  return {
    ...session,
    admin: session.user,
  };
}

export async function requireAdminSession() {
  const session = await requireSession();
  return {
    ...session,
    admin: session.user,
  };
}

export async function requireAdminApi() {
  return getAdminSession();
}

export async function revokeSession(rawToken: string) {
  const tokenHash = hashSessionToken(rawToken);
  await Promise.all([
    prisma.session.deleteMany({ where: { tokenHash } }),
    prisma.adminSession.deleteMany({ where: { tokenHash } }),
  ]);
}
