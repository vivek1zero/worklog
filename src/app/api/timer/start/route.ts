import { NextRequest, NextResponse } from "next/server";
import { startTimer } from "@/db/queries";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const projectId = Number(body.projectId);
    if (!projectId || Number.isNaN(projectId)) {
      return NextResponse.json(
        { error: "projectId is required" },
        { status: 400 }
      );
    }

    const entry = await startTimer({
      projectId,
      description: typeof body.description === "string" ? body.description : "",
      tagIds: Array.isArray(body.tagIds) ? body.tagIds.map(Number) : [],
    });

    return NextResponse.json({ entry }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to start timer" },
      { status: 500 }
    );
  }
}
