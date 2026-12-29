import { NextResponse } from "next/server";
import { stopActiveTimer } from "@/db/queries";

export async function POST() {
  try {
    const entry = await stopActiveTimer();
    return NextResponse.json({ entry });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to stop timer" },
      { status: 500 }
    );
  }
}
