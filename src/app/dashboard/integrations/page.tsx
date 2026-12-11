import React from "react";
import { requireSession } from "@/lib/auth";
import { listWorkspaceIntegrations } from "@/services/integration.service";
import { IntegrationsClient, IntegrationItem } from "@/components/integrations/integrations-client";

export const dynamic = "force-dynamic";

export default async function IntegrationsPage() {
  const session = await requireSession();
  const integrations = await listWorkspaceIntegrations(session.workspace.id);

  return (
    <IntegrationsClient
      initialIntegrations={integrations as IntegrationItem[]}
    />
  );
}
