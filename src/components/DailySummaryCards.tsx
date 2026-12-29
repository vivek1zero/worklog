"use client";

import { Flame, Clock, Coffee, Target } from "lucide-react";
import { formatHoursMinutes } from "@/lib/time";

export interface DaySummary {
  totalSeconds: number;
  productiveSeconds: number;
  overheadSeconds: number;
  focusRatio: number;
  byProject: Array<{
    projectId: number;
    projectName: string;
    color: string;
    totalSeconds: number;
    productiveSeconds: number;
  }>;
}

export function DailySummaryCards({ summary }: { summary: DaySummary }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs mb-1.5">
            <span>Total Logged</span>
            <Clock className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-semibold tabular-nums text-slate-900">
            {formatHoursMinutes(summary.totalSeconds)}
          </div>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 shadow-xs">
          <div className="flex items-center justify-between text-emerald-700 text-xs mb-1.5">
            <span>Productive Time</span>
            <Flame className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-semibold tabular-nums text-emerald-800">
            {formatHoursMinutes(summary.productiveSeconds)}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs mb-1.5">
            <span>Overhead / Meetings</span>
            <Coffee className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-semibold tabular-nums text-slate-900">
            {formatHoursMinutes(summary.overheadSeconds)}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs mb-1.5">
            <span>Focus Ratio</span>
            <Target className="w-4 h-4 text-blue-500" />
          </div>
          <div className="text-2xl font-semibold tabular-nums text-blue-600">
            {summary.focusRatio}%
          </div>
        </div>
      </div>

      {summary.byProject.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <h3 className="text-xs font-medium uppercase tracking-wider text-slate-500 mb-3">
            End-of-Day Project Breakdown
          </h3>
          <div className="space-y-2.5">
            {summary.byProject.map((p) => {
              const pct =
                summary.totalSeconds > 0
                  ? Math.round((p.totalSeconds / summary.totalSeconds) * 100)
                  : 0;
              return (
                <div key={p.projectId} className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: p.color }}
                      />
                      <span className="font-medium text-slate-800">
                        {p.projectName}
                      </span>
                    </div>
                    <span className="text-slate-500 tabular-nums text-xs">
                      {formatHoursMinutes(p.totalSeconds)} ({pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: p.color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
