import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";
import { createProjectSchema } from "@/lib/validation";
import {
  createAndProvisionProject,
  serializeProject,
} from "@/services/project.service";
import { getRequestIp } from "@/lib/audit";

export async function GET(request: NextRequest) {
  const session = await requireApiSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim() || "";
  const status = searchParams.get("status")?.trim() || "";

  const projects = await prisma.project.findMany({
    where: {
      workspaceId: session.workspace.id,
      ...(query
        ? {
            OR: [
              { name: { contains: query, mode: "insensitive" } },
              { publicId: { contains: query, mode: "insensitive" } },
              { slug: { contains: query, mode: "insensitive" } },
            ],
          }
        : {}),
      ...(status && status !== "ALL"
        ? { status: status as "ACTIVE" | "PROVISIONING" | "FAILED" | "SUSPENDED" }
        : {}),
    },
    include: {
      database: true,
      storage: true,
      _count: {
        select: { apiKeys: true, mediaAssets: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    projects: projects.map((p) => ({
      ...serializeProject(p),
      counts: p._count,
    })),
  });
}

export async function POST(request: NextRequest) {
  const session = await requireApiSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = createProjectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const result = await createAndProvisionProject({
      ...parsed.data,
      workspaceId: session.workspace.id,
      userId: session.user.id,
      ipAddress: getRequestIp(request.headers),
    });

    return NextResponse.json(
      {
        project: serializeProject(result.project),
        initialApiKey: result.initialApiKey,
        provisioning: result.provisioning,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Create project error:", err);
    return NextResponse.json(
      { error: "Failed to create project." },
      { status: 500 }
    );
  }
}
