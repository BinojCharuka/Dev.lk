import { NextRequest, NextResponse } from "next/server";
import { withProjectApi } from "@/lib/api-gateway";
import { dbDeleteSchema } from "@/lib/validation";
import { executeProjectDelete } from "@/services/project-database.service";

export async function POST(request: NextRequest) {
  return withProjectApi(request, "db:write", async (ctx) => {
    const body = await request.json();
    const parsed = dbDeleteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    try {
      const result = await executeProjectDelete({
        projectId: ctx.project.id,
        ...parsed.data,
      });
      return NextResponse.json({ data: result.rows, count: result.rowCount });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Database delete failed";
      return NextResponse.json({ error: msg }, { status: 400 });
    }
  });
}
