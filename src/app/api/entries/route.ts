import { NextRequest, NextResponse } from "next/server";
import {
  computeSummaryFromEntries,
  createManualEntry,
  getEntriesByRange,
} from "@/db/queries";
import { localDayToUtcRange } from "@/lib/time";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const dateParam = searchParams.get("date") ?? undefined;
    const startUtcParam = searchParams.get("startUtc");
    const endUtcParam = searchParams.get("endUtc");

    const range =
      startUtcParam && endUtcParam
        ? { startUtc: startUtcParam, endUtc: endUtcParam, dateStr: dateParam ?? "" }
        : localDayToUtcRange(dateParam);

    const entries = await getEntriesByRange(range.startUtc, range.endUtc);
    const summary = computeSummaryFromEntries(entries);

    return NextResponse.json({
      date: range.dateStr,
      entries,
      summary,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load entries" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const projectId = Number(body.projectId);
    if (!projectId || !body.startedAt || !body.endedAt) {
      return NextResponse.json(
        { error: "projectId, startedAt, and endedAt are required" },
        { status: 400 }
      );
    }

    const entry = await createManualEntry({
      projectId,
      description: typeof body.description === "string" ? body.description : "",
      startedAt: body.startedAt,
      endedAt: body.endedAt,
      tagIds: Array.isArray(body.tagIds) ? body.tagIds.map(Number) : [],
    });

    return NextResponse.json({ entry }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create entry" },
      { status: 400 }
    );
  }
}
