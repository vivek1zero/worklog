"use client";

import { useState } from "react";
import { format } from "date-fns";
import { Plus, Trash2, X } from "lucide-react";
import { formatDuration } from "@/lib/time";
import type { ProjectDTO, TagDTO, TimeEntryDTO } from "@/db/queries";

interface SessionTimelineProps {
  entries: TimeEntryDTO[];
  projects: ProjectDTO[];
  tags: TagDTO[];
  dateStr: string;
  onChanged: () => void;
}

export function SessionTimeline({
  entries,
  projects,
  tags,
  dateStr,
  onChanged,
}: SessionTimelineProps) {
  const [showModal, setShowModal] = useState(false);
  const [projectId, setProjectId] = useState<number>(projects[0]?.id ?? 0);
  const [description, setDescription] = useState("");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:00");
  const [selectedTagIds, setSelectedTagIds] = useState<number[]>([]);
  const [error, setError] = useState("");

  const handleDelete = async (id: number) => {
    await fetch(`/api/entries/${id}`, { method: "DELETE" });
    onChanged();
  };

  const handleAddManual = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const startedAt = new Date(`${dateStr}T${startTime}:00`).toISOString();
    const endedAt = new Date(`${dateStr}T${endTime}:00`).toISOString();

    const res = await fetch("/api/entries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        projectId: projectId || projects[0]?.id,
        description,
        startedAt,
        endedAt,
        tagIds: selectedTagIds,
      }),
    });

    if (!res.ok) {
      const data = await res.json();
      setError(data.error ?? "Failed to add entry");
      return;
    }

    setShowModal(false);
    setDescription("");
    setSelectedTagIds([]);
    onChanged();
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-semibold text-slate-800">
          Work Sessions ({entries.length})
        </h2>
        <button
          onClick={() => {
            setProjectId(projects[0]?.id ?? 0);
            setShowModal(true);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-800 transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Manual Entry
        </button>
      </div>

      {entries.length === 0 ? (
        <div className="py-10 text-center text-sm text-slate-400">
          No sessions logged for this day yet. Start the timer above or add a
          manual entry.
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {entries.map((entry) => {
            const startLabel = format(new Date(entry.started_at), "HH:mm");
            const endLabel = entry.ended_at
              ? format(new Date(entry.ended_at), "HH:mm")
              : "Running";
            const duration =
              entry.duration_seconds !== null
                ? formatDuration(entry.duration_seconds)
                : "Live";

            return (
              <div
                key={entry.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  <span
                    className="h-2.5 w-2.5 rounded-full mt-1.5 sm:mt-0 shrink-0"
                    style={{ backgroundColor: entry.project_color }}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-sm text-slate-900">
                        {entry.project_name}
                      </span>
                      {entry.description && (
                        <span className="text-sm text-slate-500 truncate">
                          — {entry.description}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      <span className="text-xs text-slate-400 tabular-nums">
                        {startLabel} → {endLabel}
                      </span>
                      {entry.tags.map((t) => (
                        <span
                          key={t.id}
                          className={`text-[11px] px-2 py-0.5 rounded-md ${
                            t.is_productive
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-amber-50 text-amber-700"
                          }`}
                        >
                          #{t.name}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 shrink-0">
                  <span
                    className={`font-mono text-sm tabular-nums ${
                      entry.ended_at === null
                        ? "text-emerald-600 font-semibold"
                        : "text-slate-700"
                    }`}
                  >
                    {duration}
                  </span>
                  {entry.ended_at !== null && (
                    <button
                      onClick={() => handleDelete(entry.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 transition-colors cursor-pointer"
                      title="Delete session"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-slate-900">
                Add Manual Session
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddManual} className="space-y-3">
              <div>
                <label className="block text-xs text-slate-500 mb-1">
                  Project
                </label>
                <select
                  value={projectId}
                  onChange={(e) => setProjectId(Number(e.target.value))}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-slate-500 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional task note"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-500 mb-1">
                    Start Time
                  </label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    required
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">
                    End Time
                  </label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    required
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-500 mb-1">Tags</label>
                <div className="flex flex-wrap gap-1.5">
                  {tags.map((tag) => {
                    const active = selectedTagIds.includes(tag.id);
                    return (
                      <button
                        key={tag.id}
                        type="button"
                        onClick={() =>
                          setSelectedTagIds((prev) =>
                            prev.includes(tag.id)
                              ? prev.filter((id) => id !== tag.id)
                              : [...prev, tag.id]
                          )
                        }
                        className={`px-2.5 py-1 rounded-lg text-xs border cursor-pointer ${
                          active
                            ? "bg-emerald-50 border-emerald-300 text-emerald-700"
                            : "bg-slate-50 border-slate-200 text-slate-600"
                        }`}
                      >
                        #{tag.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {error && <p className="text-xs text-rose-600">{error}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl text-sm text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium cursor-pointer"
                >
                  Save Entry
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
