"use client";

import { useCallback, useEffect, useState } from "react";
import { Archive, Plus, RotateCcw } from "lucide-react";
import type { ProjectDTO, TagDTO } from "@/db/queries";

const COLOR_PRESETS = [
  "#3b82f6",
  "#10b981",
  "#8b5cf6",
  "#f59e0b",
  "#ec4899",
  "#06b6d4",
];

export default function ProjectsPage() {
  const [projects, setProjects] = useState<ProjectDTO[]>([]);
  const [tags, setTags] = useState<TagDTO[]>([]);
  const [name, setName] = useState("");
  const [color, setColor] = useState(COLOR_PRESETS[0]);
  const [targetHours, setTargetHours] = useState("10");

  const [tagName, setTagName] = useState("");
  const [tagProductive, setTagProductive] = useState(true);

  const load = useCallback(async () => {
    const [projRes, tagRes] = await Promise.all([
      fetch("/api/projects?includeArchived=1"),
      fetch("/api/tags"),
    ]);
    const [projData, tagData] = await Promise.all([
      projRes.json(),
      tagRes.json(),
    ]);
    setProjects(projData.projects ?? []);
    setTags(tagData.tags ?? []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        color,
        targetHoursPerWeek: Number(targetHours) || 0,
      }),
    });
    setName("");
    load();
  };

  const handleToggleArchive = async (p: ProjectDTO) => {
    await fetch("/api/projects", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: p.id, archived: !p.archived }),
    });
    load();
  };

  const handleCreateTag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tagName.trim()) return;
    await fetch("/api/tags", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: tagName,
        isProductive: tagProductive,
      }),
    });
    setTagName("");
    load();
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Projects & Tags
        </h1>
        <p className="text-sm text-slate-500">
          Organize your work into projects with weekly targets and productivity tags.
        </p>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-xs">
        <h2 className="text-sm font-semibold text-slate-800">New Project</h2>
        <form
          onSubmit={handleCreateProject}
          className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3"
        >
          <div className="flex-1">
            <label className="block text-xs text-slate-500 mb-1">
              Project Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Side SaaS, Mobile App"
              required
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div className="w-full sm:w-32">
            <label className="block text-xs text-slate-500 mb-1">
              Weekly Goal (h)
            </label>
            <input
              type="number"
              min="0"
              step="0.5"
              value={targetHours}
              onChange={(e) => setTargetHours(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-500 mb-1">Color</label>
            <div className="flex items-center gap-1.5 h-[38px]">
              {COLOR_PRESETS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`h-6 w-6 rounded-full cursor-pointer transition-transform ${
                    color === c ? "scale-110 ring-2 ring-slate-900 ring-offset-1" : "opacity-75"
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Project
          </button>
        </form>

        <div className="divide-y divide-slate-100 pt-2">
          {projects.map((p) => (
            <div
              key={p.id}
              className="py-3 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3">
                <span
                  className="h-3 w-3 rounded-full"
                  style={{ backgroundColor: p.color }}
                />
                <div>
                  <span
                    className={`text-sm font-medium ${
                      p.archived ? "line-through text-slate-400" : "text-slate-900"
                    }`}
                  >
                    {p.name}
                  </span>
                  <span className="ml-2 text-xs text-slate-500">
                    Goal: {p.target_hours_per_week}h / week
                  </span>
                </div>
              </div>

              <button
                onClick={() => handleToggleArchive(p)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
              >
                {p.archived ? (
                  <>
                    <RotateCcw className="w-3.5 h-3.5" /> Restore
                  </>
                ) : (
                  <>
                    <Archive className="w-3.5 h-3.5" /> Archive
                  </>
                )}
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-xs">
        <h2 className="text-sm font-semibold text-slate-800">
          Work Tags (Productive vs. Overhead)
        </h2>

        <form
          onSubmit={handleCreateTag}
          className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3"
        >
          <div className="flex-1">
            <label className="block text-xs text-slate-500 mb-1">Tag Name</label>
            <input
              type="text"
              value={tagName}
              onChange={(e) => setTagName(e.target.value)}
              placeholder="e.g. code-review, research, standup"
              required
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-sm text-slate-700 h-[38px] cursor-pointer">
            <input
              type="checkbox"
              checked={tagProductive}
              onChange={(e) => setTagProductive(e.target.checked)}
              className="rounded border-slate-300"
            />
            Counts as Productive Time
          </label>

          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Tag
          </button>
        </form>

        <div className="flex flex-wrap gap-2 pt-2">
          {tags.map((t) => (
            <span
              key={t.id}
              className={`px-3 py-1 rounded-lg text-xs font-medium border ${
                t.is_productive
                  ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                  : "bg-amber-50 border-amber-200 text-amber-700"
              }`}
            >
              #{t.name} · {t.is_productive ? "Productive" : "Overhead"}
            </span>
          ))}
        </div>
      </section>
    </div>
  );
}
