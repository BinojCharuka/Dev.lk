import React from "react";
import { requireSession } from "@/lib/auth";
import { listWorkspaceIntegrations } from "@/services/integration.service";
import { CreateProjectWizard } from "@/components/projects/create-project-wizard";

export const dynamic = "force-dynamic";

export default async function NewProjectPage() {
  const session = await requireSession();
  const integrations = await listWorkspaceIntegrations(session.workspace.id);

  const neonIntegrations = integrations
    .filter((i) => i.provider === "NEON")
    .map((i) => ({ id: i.id, name: i.integrationName, status: i.connectionStatus }));

  const cloudinaryIntegrations = integrations
    .filter((i) => i.provider === "CLOUDINARY")
    .map((i) => ({ id: i.id, name: i.integrationName, status: i.connectionStatus }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
          Create Project
        </h1>
        <p className="mt-0.5 text-xs text-[var(--text-muted)]">
          Provision a Neon PostgreSQL database, a Cloudinary storage folder, and a unified ImageHub API key.
        </p>
      </div>

      <CreateProjectWizard
        neonIntegrations={neonIntegrations}
        cloudinaryIntegrations={cloudinaryIntegrations}
      />
    </div>
  );
}
