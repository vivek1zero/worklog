"use client";

import { useCallback, useEffect, useState } from "react";
import { format } from "date-fns";
import { Download } from "lucide-react";
import { TimerBar } from "@/components/TimerBar";
import {
  DailySummaryCards,
  type DaySummary,
} from "@/components/DailySummaryCards";
import { SessionTimeline } from "@/components/SessionTimeline";
import { formatHoursMinutes } from "@/lib/time";
import type { ProjectDTO, TagDTO, TimeEntryDTO } from "@/db/queries";

const EMPTY_SUMMARY: DaySummary = {
  totalSeconds: 0,
  productiveSeconds: 0,
  overheadSeconds: 0,
  focusRatio: 0,
  byProject: [],
};

export default function TodayPage() {
  const [dateStr, setDateStr] = useState(() => format(new Date(), "yyyy-MM-dd"));
  const [projects, setProjects] = useState<ProjectDTO[]>([]);
  const [tags, setTags] = useState<TagDTO[]>([]);
  const [activeEntry, setActiveEntry] = useState<TimeEntryDTO | null>(null);
  const [entries, setEntries] = useState<TimeEntryDTO[]>([]);
  const [summary, setSummary] = useState<DaySummary>(EMPTY_SUMMARY);
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    try {
      const [projRes, tagRes, timerRes, entriesRes] = await Promise.all([
        fetch("/api/projects"),
        fetch("/api/tags"),
        fetch("/api/timer/current"),
        fetch(`/api/entries?date=${encodeURIComponent(dateStr)}`),
      ]);

      const [projData, tagData, timerData, entriesData] = await Promise.all([
        projRes.json(),
        tagRes.json(),
        timerRes.json(),
        entriesRes.json(),
      ]);

      setProjects(projData.projects ?? []);
      setTags(tagData.tags ?? []);
      setActiveEntry(timerData.entry ?? null);
      setEntries(entriesData.entries ?? []);
      setSummary(entriesData.summary ?? EMPTY_SUMMARY);
    } finally {
      setLoading(false);
    }
  }, [dateStr]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleExportMarkdown = () => {
    const lines = [
      `# Worklog Summary — ${dateStr}`,
      "",
      `- **Total Logged:** ${formatHoursMinutes(summary.totalSeconds)}`,
      `- **Productive Time:** ${formatHoursMinutes(summary.productiveSeconds)}`,
      `- **Overhead / Meetings:** ${formatHoursMinutes(summary.overheadSeconds)}`,
      `- **Focus Ratio:** ${summary.focusRatio}%`,
      "",
      "## Projects",
      ...summary.byProject.map(
        (p) => `- **${p.projectName}:** ${formatHoursMinutes(p.totalSeconds)}`
      ),
      "",
      "## Sessions",
      ...entries.map((e) => {
        const start = format(new Date(e.started_at), "HH:mm");
        const end = e.ended_at ? format(new Date(e.ended_at), "HH:mm") : "Running";
        const desc = e.description ? ` — ${e.description}` : "";
        return `- \`${start}–${end}\` **${e.project_name}**${desc}`;
      }),
    ];

    const blob = new Blob([lines.join("\n")], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `worklog-${dateStr}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Daily Tracker
          </h1>
          <p className="text-sm text-slate-500">
            Start/stop your work timer and review your end-of-day productive time.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="date"
            value={dateStr}
            onChange={(e) => setDateStr(e.target.value)}
            className="bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-sm text-slate-900 shadow-xs"
          />
          <button
            onClick={handleExportMarkdown}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-medium text-slate-700 shadow-xs cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export .md
          </button>
        </div>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-400">
          Loading worklog...
        </div>
      ) : (
        <>
          <TimerBar
            projects={projects}
            tags={tags}
            activeEntry={activeEntry}
            onChanged={loadAll}
          />
          <DailySummaryCards summary={summary} />
          <SessionTimeline
            entries={entries}
            projects={projects}
            tags={tags}
            dateStr={dateStr}
            onChanged={loadAll}
          />
        </>
      )}
    </div>
  );
}
