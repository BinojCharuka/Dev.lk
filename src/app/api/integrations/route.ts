import { NextRequest, NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth";
import {
  cloudinaryIntegrationSchema,
  neonIntegrationSchema,
} from "@/lib/validation";
import {
  connectCloudinaryIntegration,
  connectNeonIntegration,
  listWorkspaceIntegrations,
} from "@/services/integration.service";

export async function GET() {
  const session = await requireApiSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const integrations = await listWorkspaceIntegrations(session.workspace.id);
  return NextResponse.json({ integrations });
}

export async function POST(request: NextRequest) {
  const session = await requireApiSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as { provider?: string };
    const provider = body.provider?.toUpperCase();

    if (provider === "NEON") {
      const parsed = neonIntegrationSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
          { status: 400 }
        );
      }

      const { integration, organizations } = await connectNeonIntegration({
        workspaceId: session.workspace.id,
        userId: session.user.id,
        ...parsed.data,
      });

      return NextResponse.json(
        {
          integration: {
            id: integration.id,
            provider: integration.provider,
            integrationName: integration.integrationName,
            organizationId: integration.organizationId,
            connectionStatus: integration.connectionStatus,
            lastValidatedAt: integration.lastValidatedAt?.toISOString() ?? null,
          },
          organizations,
        },
        { status: 201 }
      );
    }

    if (provider === "CLOUDINARY") {
      const parsed = cloudinaryIntegrationSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
          { status: 400 }
        );
      }

      const integration = await connectCloudinaryIntegration({
        workspaceId: session.workspace.id,
        userId: session.user.id,
        ...parsed.data,
      });

      return NextResponse.json(
        {
          integration: {
            id: integration.id,
            provider: integration.provider,
            integrationName: integration.integrationName,
            connectionStatus: integration.connectionStatus,
            lastValidatedAt: integration.lastValidatedAt?.toISOString() ?? null,
          },
        },
        { status: 201 }
      );
    }

    return NextResponse.json(
      { error: "Unsupported provider. Use NEON or CLOUDINARY." },
      { status: 400 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to connect integration.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
