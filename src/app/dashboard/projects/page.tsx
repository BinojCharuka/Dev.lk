import React from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { serializeProject } from "@/services/project.service";
import { Button } from "@/components/ui/button";
import { ProjectsClient } from "@/components/projects/projects-client";

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  const session = await requireSession();

  const projects = await prisma.project.findMany({
    where: { workspaceId: session.workspace.id },
    include: { database: true, storage: true },
    orderBy: { createdAt: "desc" },
  });

  const serialized = projects.map((p) => serializeProject(p));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            Projects
          </h1>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Each project pairs a dedicated Neon PostgreSQL database with an isolated Cloudinary folder.
          </p>
        </div>
        <Link href="/dashboard/projects/new">
          <Button variant="primary" size="md">
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Create Project</span>
          </Button>
        </Link>
      </div>

      <ProjectsClient initialProjects={serialized} />
    </div>
  );
}
