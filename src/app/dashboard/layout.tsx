import React from "react";
import { requireSession } from "@/lib/auth";
import { DashboardShell } from "@/components/layout/dashboard-shell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireSession();

  return (
    <DashboardShell
      userName={session.user.name}
      userEmail={session.user.email}
      workspaceName={session.workspace.name}
    >
      {children}
    </DashboardShell>
  );
}
