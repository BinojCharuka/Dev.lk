import { NextRequest, NextResponse } from "next/server";
import { withProjectApi } from "@/lib/api-gateway";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  return withProjectApi(request, undefined, async (ctx) => {
    const project = await prisma.project.findUnique({
      where: { id: ctx.project.id },
      select: {
        publicId: true,
        name: true,
        slug: true,
        description: true,
        status: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ project });
  });
}
