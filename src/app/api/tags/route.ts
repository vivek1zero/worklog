import { NextRequest, NextResponse } from "next/server";
import { createTag, getTags } from "@/db/queries";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const tags = await getTags();
    return NextResponse.json({ tags });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load tags" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body.name || typeof body.name !== "string" || !body.name.trim()) {
      return NextResponse.json(
        { error: "Tag name is required" },
        { status: 400 }
      );
    }

    const tag = await createTag({
      name: body.name,
      isProductive: body.isProductive !== false,
    });
    return NextResponse.json({ tag }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create tag" },
      { status: 400 }
    );
  }
}
