import { NextRequest, NextResponse } from "next/server";
import { withProjectApi } from "@/lib/api-gateway";
import { dbQuerySchema } from "@/lib/validation";
import { executeProjectQuery } from "@/services/project-database.service";

export async function POST(request: NextRequest) {
  return withProjectApi(request, "db:read", async (ctx) => {
    const body = await request.json();
    const parsed = dbQuerySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    try {
      const result = await executeProjectQuery({
        projectId: ctx.project.id,
        ...parsed.data,
      });
      return NextResponse.json({ data: result.rows, count: result.rowCount });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Database query failed";
      return NextResponse.json({ error: msg }, { status: 400 });
    }
  });
}
