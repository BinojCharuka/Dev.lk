import { NextRequest, NextResponse } from "next/server";
import { withProjectApi } from "@/lib/api-gateway";
import { dbUpdateSchema } from "@/lib/validation";
import { executeProjectUpdate } from "@/services/project-database.service";

export async function POST(request: NextRequest) {
  return withProjectApi(request, "db:write", async (ctx) => {
    const body = await request.json();
    const parsed = dbUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    try {
      const result = await executeProjectUpdate({
        projectId: ctx.project.id,
        ...parsed.data,
      });
      return NextResponse.json({ data: result.rows, count: result.rowCount });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Database update failed";
      return NextResponse.json({ error: msg }, { status: 400 });
    }
  });
}
