import { NextRequest, NextResponse } from "next/server";
import { createProject, getProjects, updateProject } from "@/db/queries";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const includeArchived = searchParams.get("includeArchived") === "1";
    const projects = await getProjects(includeArchived);
    return NextResponse.json({ projects });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load projects" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body.name || typeof body.name !== "string" || !body.name.trim()) {
      return NextResponse.json(
        { error: "Project name is required" },
        { status: 400 }
      );
    }

    const project = await createProject({
      name: body.name,
      color: typeof body.color === "string" ? body.color : "#3b82f6",
      targetHoursPerWeek:
        body.targetHoursPerWeek !== undefined
          ? Number(body.targetHoursPerWeek)
          : 0,
    });
    return NextResponse.json({ project }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create project" },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const id = Number(body.id);
    if (!id || Number.isNaN(id)) {
      return NextResponse.json(
        { error: "Project id is required" },
        { status: 400 }
      );
    }

    const project = await updateProject(id, {
      name: typeof body.name === "string" ? body.name : undefined,
      color: typeof body.color === "string" ? body.color : undefined,
      targetHoursPerWeek:
        body.targetHoursPerWeek !== undefined
          ? Number(body.targetHoursPerWeek)
          : undefined,
      archived:
        typeof body.archived === "boolean" ? body.archived : undefined,
    });

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    return NextResponse.json({ project });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update project" },
      { status: 400 }
    );
  }
}
