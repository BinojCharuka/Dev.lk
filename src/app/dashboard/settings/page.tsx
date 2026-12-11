import React from "react";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { getDeploymentMode, getInstanceSettings } from "@/lib/deployment";
import { SettingsClient, DefaultQuotas } from "@/components/settings/settings-client";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await requireSession();
  const [setting, instance] = await Promise.all([
    prisma.systemSetting.findUnique({ where: { key: "default_quotas" } }),
    getInstanceSettings(),
  ]);

  const defaults: DefaultQuotas = (setting?.value as unknown as DefaultQuotas) ?? {
    databaseQuotaMb: 500,
    storageQuotaMb: 500,
    maxUploadFileMb: 50,
    reservationTtlSeconds: 900,
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
          Settings
        </h1>
        <p className="mt-0.5 text-xs text-[var(--text-muted)]">
          Manage your account, workspace, and instance configuration.
        </p>
      </div>

      <SettingsClient
        userName={session.user.name}
        userEmail={session.user.email}
        userRole={session.user.role}
        workspaceName={session.workspace.name}
        deploymentMode={getDeploymentMode()}
        allowPublicRegistration={instance.allowPublicRegistration}
        initialDefaults={defaults}
      />
    </div>
  );
}
