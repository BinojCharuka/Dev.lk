import { prisma } from "@/lib/prisma";

export type DeploymentMode = "hosted" | "self-hosted";

export function getDeploymentMode(): DeploymentMode {
  const raw = (process.env.IMAGEHUB_DEPLOYMENT_MODE || "self-hosted")
    .toLowerCase()
    .trim();
  return raw === "hosted" ? "hosted" : "self-hosted";
}

export function isHostedMode(): boolean {
  return getDeploymentMode() === "hosted";
}

export function isSelfHostedMode(): boolean {
  return getDeploymentMode() === "self-hosted";
}

export async function getInstanceSettings(): Promise<{
  allowPublicRegistration: boolean;
  requireEmailVerification: boolean;
  instanceName: string;
}> {
  const mode = getDeploymentMode();
  const setting = await prisma.systemSetting
    .findUnique({ where: { key: "instance_config" } })
    .catch(() => null);

  const val = (setting?.value ?? {}) as {
    allowPublicRegistration?: boolean;
    requireEmailVerification?: boolean;
    instanceName?: string;
  };

  return {
    allowPublicRegistration:
      typeof val.allowPublicRegistration === "boolean"
        ? val.allowPublicRegistration
        : mode === "hosted",
    requireEmailVerification:
      typeof val.requireEmailVerification === "boolean"
        ? val.requireEmailVerification
        : mode === "hosted",
    instanceName: val.instanceName || "ImageHub",
  };
}

export async function needsFirstRunSetup(): Promise<boolean> {
  if (isHostedMode()) return false;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const [userCount, adminCount] = await Promise.all([
        prisma.user.count(),
        prisma.admin.count(),
      ]);
      return userCount === 0 && adminCount === 0;
    } catch (err) {
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 600));
        continue;
      }
      console.warn("needsFirstRunSetup DB check failed (Neon cold start?):", err);
      return false;
    }
  }
  return false;
}
