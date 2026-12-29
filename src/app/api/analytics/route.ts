import { NextRequest, NextResponse } from "next/server";
import { format, subDays } from "date-fns";
import {
  computeSummaryFromEntries,
  getEntriesByRange,
  getProjects,
} from "@/db/queries";
import { getLastNDaysUtcRange } from "@/lib/time";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const days = Math.min(90, Math.max(1, Number(searchParams.get("days") ?? 7)));

    const { startUtc, endUtc } = getLastNDaysUtcRange(days);
    const entries = await getEntriesByRange(startUtc, endUtc);
    const projects = await getProjects(false);
    const nowMs = Date.now();

    const summary = computeSummaryFromEntries(entries, nowMs);

    // Build daily series for each day in the window (local dates)
    const dayMap = new Map<
      string,
      { date: string; label: string; productiveHours: number; overheadHours: number }
    >();

    for (let i = days - 1; i >= 0; i--) {
      const d = subDays(new Date(), i);
      const key = format(d, "yyyy-MM-dd");
      dayMap.set(key, {
        date: key,
        label: format(d, days <= 7 ? "EEE" : "MM/dd"),
        productiveHours: 0,
        overheadHours: 0,
      });
    }

    // Peak hours (0..23)
    const hourBuckets = Array.from({ length: 24 }, (_, hour) => ({
      hour,
      label: `${String(hour).padStart(2, "0")}:00`,
      productiveMinutes: 0,
      totalMinutes: 0,
    }));

    for (const entry of entries) {
      const startDate = new Date(entry.started_at);
      const dateKey = format(startDate, "yyyy-MM-dd");
      const durationSec =
        entry.duration_seconds !== null
          ? entry.duration_seconds
          : Math.max(0, Math.round((nowMs - startDate.getTime()) / 1000));

      const bucket = dayMap.get(dateKey);
      if (bucket) {
        const hours = durationSec / 3600;
        if (entry.is_productive) {
          bucket.productiveHours = Number((bucket.productiveHours + hours).toFixed(2));
        } else {
          bucket.overheadHours = Number((bucket.overheadHours + hours).toFixed(2));
        }
      }

      const startHour = startDate.getHours();
      const mins = Math.round(durationSec / 60);
      hourBuckets[startHour].totalMinutes += mins;
      if (entry.is_productive) {
        hourBuckets[startHour].productiveMinutes += mins;
      }
    }

    const dailySeries = Array.from(dayMap.values());
    const activeDays = dailySeries.filter(
      (d) => d.productiveHours + d.overheadHours > 0
    ).length;

    const projectTargetMap = new Map(
      projects.map((p) => [p.id, p.target_hours_per_week])
    );

    const byProject = summary.byProject.map((p) => ({
      ...p,
      targetHoursPerWeek: projectTargetMap.get(p.projectId) ?? 0,
    }));

    return NextResponse.json({
      days,
      totals: {
        totalSeconds: summary.totalSeconds,
        productiveSeconds: summary.productiveSeconds,
        overheadSeconds: summary.overheadSeconds,
        focusRatio: summary.focusRatio,
        activeDays,
      },
      byProject,
      dailySeries,
      peakHours: hourBuckets,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load analytics" },
      { status: 500 }
    );
  }
}
