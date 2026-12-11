import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { getRequestIp } from "@/lib/audit";
import {
  ApiAuthError,
  ApiPermission,
  AuthenticatedProjectContext,
  authenticateProjectApiKey,
} from "@/services/api-key.service";

export async function withProjectApi(
  request: NextRequest,
  requiredPermission: ApiPermission | undefined,
  handler: (ctx: AuthenticatedProjectContext) => Promise<NextResponse>
): Promise<NextResponse> {
  const start = Date.now();
  const ip = getRequestIp(request.headers);
  let ctx: AuthenticatedProjectContext | null = null;
  let statusCode = 500;

  try {
    ctx = await authenticateProjectApiKey(request, requiredPermission);

    const rate = await checkRateLimit(`api:${ctx.project.id}`, 120, 60 * 1000);
    if (!rate.allowed) {
      statusCode = 429;
      return NextResponse.json(
        { error: "Rate limit exceeded for this project.", code: "RATE_LIMITED" },
        {
          status: 429,
          headers: {
            "Retry-After": String(Math.ceil((rate.resetAt - Date.now()) / 1000)),
          },
        }
      );
    }

    const response = await handler(ctx);
    statusCode = response.status;
    return response;
  } catch (err) {
    if (err instanceof ApiAuthError) {
      statusCode = err.statusCode;
      return NextResponse.json(
        { error: err.message, code: "UNAUTHORIZED" },
        { status: err.statusCode }
      );
    }
    const message = err instanceof Error ? err.message : "Internal server error";
    statusCode = 500;
    return NextResponse.json(
      { error: message, code: "INTERNAL_ERROR" },
      { status: 500 }
    );
  } finally {
    if (ctx) {
      prisma.apiRequestLog
        .create({
          data: {
            projectId: ctx.project.id,
            apiKeyId: ctx.apiKey.id,
            method: request.method,
            path: new URL(request.url).pathname,
            statusCode,
            durationMs: Date.now() - start,
            ipAddress: ip,
          },
        })
        .catch(() => {});
    }
  }
}
