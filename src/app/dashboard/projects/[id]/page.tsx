import React from "react";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { serializeProject } from "@/services/project.service";
import { ProjectDetailClient } from "@/components/projects/project-detail-client";

export const dynamic = "force-dynamic";

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireSession();
  const { id } = await params;

  const project = await prisma.project.findFirst({
    where: { id, workspaceId: session.workspace.id },
    include: {
      database: true,
      storage: true,
      apiKeys: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          name: true,
          keyPrefix: true,
          permissions: true,
          status: true,
          lastUsedAt: true,
          createdAt: true,
        },
      },
      mediaAssets: {
        orderBy: { createdAt: "desc" },
        take: 50,
      },
    },
  });

  if (!project) {
    notFound();
  }

  return (
    <ProjectDetailClient
      initialProject={serializeProject(project)}
      initialApiKeys={project.apiKeys.map((k) => ({
        ...k,
        lastUsedAt: k.lastUsedAt?.toISOString() ?? null,
        createdAt: k.createdAt.toISOString(),
      }))}
      initialAssets={project.mediaAssets.map((a) => ({
        id: a.id,
        publicId: a.publicId,
        filename: a.filename,
        resourceType: a.resourceType,
        format: a.format,
        bytes: Number(a.bytes),
        width: a.width,
        height: a.height,
        secureUrl: a.secureUrl,
        createdAt: a.createdAt.toISOString(),
      }))}
    />
  );
}
