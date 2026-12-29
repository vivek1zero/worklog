import { NextResponse } from "next/server";
import { getCurrentTimer } from "@/db/queries";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const entry = await getCurrentTimer();
    return NextResponse.json({ entry });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load timer" },
      { status: 500 }
    );
  }
}
