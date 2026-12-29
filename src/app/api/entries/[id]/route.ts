import { NextRequest, NextResponse } from "next/server";
import { deleteEntry, updateEntry } from "@/db/queries";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const entryId = Number(id);
    if (Number.isNaN(entryId)) {
      return NextResponse.json({ error: "Invalid entry id" }, { status: 400 });
    }

    const body = await req.json();
    const updated = await updateEntry(entryId, {
      projectId:
        body.projectId !== undefined ? Number(body.projectId) : undefined,
      description:
        typeof body.description === "string" ? body.description : undefined,
      startedAt:
        typeof body.startedAt === "string" ? body.startedAt : undefined,
      endedAt:
        body.endedAt === null || typeof body.endedAt === "string"
          ? body.endedAt
          : undefined,
      tagIds: Array.isArray(body.tagIds)
        ? body.tagIds.map(Number)
        : undefined,
    });

    if (!updated) {
      return NextResponse.json({ error: "Entry not found" }, { status: 404 });
    }

    return NextResponse.json({ entry: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update entry" },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const entryId = Number(id);
    if (Number.isNaN(entryId)) {
      return NextResponse.json({ error: "Invalid entry id" }, { status: 400 });
    }

    const deleted = await deleteEntry(entryId);
    if (!deleted) {
      return NextResponse.json({ error: "Entry not found" }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete entry" },
      { status: 500 }
    );
  }
}
