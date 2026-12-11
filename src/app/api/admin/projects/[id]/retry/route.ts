import { NextRequest, NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth";
import {
  retryProjectProvisioning,
  serializeProject,
} from "@/services/project.service";
import { getRequestIp } from "@/lib/audit";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireApiSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  try {
    const updated = await retryProjectProvisioning(
      id,
      session.workspace.id,
      session.user.id,
      getRequestIp(request.headers)
    );
    return NextResponse.json({ project: serializeProject(updated) });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to retry provisioning.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

