"use client";

import { useEffect, useState } from "react";
import { Play, Square, Tag as TagIcon } from "lucide-react";
import { formatDuration } from "@/lib/time";
import type { ProjectDTO, TagDTO, TimeEntryDTO } from "@/db/queries";

interface TimerBarProps {
  projects: ProjectDTO[];
  tags: TagDTO[];
  activeEntry: TimeEntryDTO | null;
  onChanged: () => void;
}

export function TimerBar({
  projects,
  tags,
  activeEntry,
  onChanged,
}: TimerBarProps) {
  const [selectedProjectId, setSelectedProjectId] = useState<number>(
    activeEntry?.project_id ?? projects[0]?.id ?? 0
  );
  const [description, setDescription] = useState(
    activeEntry?.description ?? ""
  );
  const [selectedTagIds, setSelectedTagIds] = useState<number[]>(
    activeEntry?.tags.map((t) => t.id) ?? []
  );
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (activeEntry) {
      setSelectedProjectId(activeEntry.project_id);
      setDescription(activeEntry.description);
      setSelectedTagIds(activeEntry.tags.map((t) => t.id));
    } else if (!selectedProjectId && projects.length > 0) {
      setSelectedProjectId(projects[0].id);
    }
  }, [activeEntry, projects, selectedProjectId]);

  useEffect(() => {
    if (!activeEntry) {
      setElapsedSeconds(0);
      return;
    }
    const update = () => {
      const startMs = new Date(activeEntry.started_at).getTime();
      setElapsedSeconds(Math.max(0, Math.round((Date.now() - startMs) / 1000)));
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [activeEntry]);

  const toggleTag = (tagId: number) => {
    setSelectedTagIds((prev) =>
      prev.includes(tagId) ? prev.filter((id) => id !== tagId) : [...prev, tagId]
    );
  };

  const handleStart = async () => {
    if (!selectedProjectId || busy) return;
    setBusy(true);
    try {
      await fetch("/api/timer/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: selectedProjectId,
          description,
          tagIds: selectedTagIds,
        }),
      });
      onChanged();
    } finally {
      setBusy(false);
    }
  };

  const handleStop = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await fetch("/api/timer/stop", { method: "POST" });
      setDescription("");
      setSelectedTagIds([]);
      onChanged();
    } finally {
      setBusy(false);
    }
  };

  const activeProject = projects.find((p) => p.id === selectedProjectId);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm">
      <div className="flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="flex items-center gap-2.5 min-w-[180px]">
          <span
            className="h-3 w-3 rounded-full shrink-0"
            style={{ backgroundColor: activeProject?.color ?? "#3b82f6" }}
          />
          <select
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(Number(e.target.value))}
            disabled={busy}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-slate-400"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="What are you working on?"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !activeEntry) handleStart();
          }}
          className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-400"
        />

        <div className="flex items-center justify-between lg:justify-end gap-3">
          <div className="font-mono text-2xl font-semibold tabular-nums tracking-tight text-slate-900 min-w-[108px] text-right">
            {formatDuration(elapsedSeconds)}
          </div>

          {activeEntry ? (
            <div className="flex items-center gap-2">
              <button
                onClick={handleStop}
                disabled={busy}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-medium transition-colors cursor-pointer disabled:opacity-50"
              >
                <Square className="w-4 h-4 fill-current" />
                Stop
              </button>
              {selectedProjectId !== activeEntry.project_id && (
                <button
                  onClick={handleStart}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium transition-colors cursor-pointer disabled:opacity-50"
                  title="Stop current and start selected project"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Switch
                </button>
              )}
            </div>
          ) : (
            <button
              onClick={handleStart}
              disabled={busy || !selectedProjectId}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium transition-colors cursor-pointer disabled:opacity-50"
            >
              <Play className="w-4 h-4 fill-current" />
              Start
            </button>
          )}
        </div>
      </div>

      {tags.length > 0 && (
        <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-xs text-slate-500 mr-1">
            <TagIcon className="w-3.5 h-3.5" />
            Tags:
          </span>
          {tags.map((tag) => {
            const active = selectedTagIds.includes(tag.id);
            return (
              <button
                key={tag.id}
                type="button"
                onClick={() => toggleTag(tag.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                  active
                    ? tag.is_productive
                      ? "bg-emerald-50 border-emerald-300 text-emerald-700"
                      : "bg-amber-50 border-amber-300 text-amber-700"
                    : "bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300"
                }`}
              >
                #{tag.name}
                {!tag.is_productive && (
                  <span className="ml-1 text-[10px] opacity-75">(overhead)</span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
