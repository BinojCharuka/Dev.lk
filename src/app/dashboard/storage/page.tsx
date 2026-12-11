import React from "react";
import Link from "next/link";
import { HardDrive, Image as ImageIcon, Video, Folder } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { formatBytes, formatRelativeDate } from "@/lib/format";
import { StatusBadge, Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

export default async function StoragePage() {
  const session = await requireSession();
  const workspaceId = session.workspace.id;

  const [storages, recentAssets] = await Promise.all([
    prisma.projectStorage.findMany({
      where: { project: { workspaceId } },
      include: { project: { select: { id: true, name: true, publicId: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.mediaAsset.findMany({
      where: { project: { workspaceId } },
      include: { project: { select: { id: true, name: true } } },
      orderBy: { createdAt: "desc" },
      take: 24,
    }),
  ]);

  let totalUsed = BigInt(0);
  let totalImages = 0;
  let totalVideos = 0;
  let totalFiles = 0;

  for (const s of storages) {
    totalUsed += s.usedBytes;
    totalImages += s.imageCount;
    totalVideos += s.videoCount;
    totalFiles += s.assetCount;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
          File Storage (Cloudinary)
        </h1>
        <p className="mt-0.5 text-xs text-[var(--text-muted)]">
          Project-isolated Cloudinary folders, quota usage, and recent media uploads in your workspace.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Total File Usage</span>
            <HardDrive className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums">
            {formatBytes(totalUsed)}
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)] tabular-nums">
            {totalFiles} total files across {storages.length} folders
          </p>
        </div>

        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Images</span>
            <ImageIcon className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums">{totalImages}</p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">JPEG, PNG, WebP, GIF, AVIF</p>
        </div>

        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Videos</span>
            <Video className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums">{totalVideos}</p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">MP4, WebM, MOV</p>
        </div>
      </div>

      <Card>
        <CardHeader
          title="Project Folders"
          description="Atomic quota reservations prevent concurrent uploads from exceeding project limits."
        />
        <CardBody className="p-0">
          {storages.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={Folder}
                title="No project folders yet"
                description="Create a project to initialize its dedicated Cloudinary folder."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-sunken)]/60 text-xs font-medium text-[var(--text-muted)]">
                  <tr>
                    <th className="px-5 py-2.5">Project</th>
                    <th className="px-4 py-2.5">Folder Path</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-right">Files</th>
                    <th className="px-5 py-2.5 text-right">Used / Quota</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {storages.map((s) => (
                    <tr key={s.id}>
                      <td className="px-5 py-3">
                        <Link
                          href={`/dashboard/projects/${s.project.id}`}
                          className="font-medium text-[var(--text-primary)] hover:text-[var(--accent-text)]"
                        >
                          {s.project.name}
                        </Link>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-[var(--text-muted)]">
                        {s.folderPath}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={s.status} />
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                        {s.assetCount}
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-xs tabular-nums">
                        {formatBytes(s.usedBytes)} / {formatBytes(s.quotaBytes)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Recent Uploads" description="Latest verified media assets in your workspace." />
        <CardBody>
          {recentAssets.length === 0 ? (
            <EmptyState
              icon={ImageIcon}
              title="No media uploaded yet"
              description="Uploaded images and videos from connected websites will appear here."
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {recentAssets.map((asset) => (
                <div
                  key={asset.id}
                  className="overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                >
                  <div className="aspect-video bg-[var(--bg-sunken)] flex items-center justify-center overflow-hidden">
                    {asset.resourceType === "IMAGE" ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={asset.secureUrl}
                        alt={asset.filename}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Video className="h-8 w-8 text-[var(--text-muted)]" aria-hidden="true" />
                    )}
                  </div>
                  <div className="p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <a
                        href={asset.secureUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="truncate text-xs font-medium text-[var(--text-primary)] hover:underline"
                      >
                        {asset.filename}
                      </a>
                      <Badge tone="neutral">{asset.format.toUpperCase()}</Badge>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                      <span>{asset.project.name}</span>
                      <span className="font-mono tabular-nums">{formatBytes(asset.bytes)}</span>
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {formatRelativeDate(asset.createdAt)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
