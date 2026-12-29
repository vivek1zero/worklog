"use client";

import { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
} from "recharts";
import { formatHoursMinutes } from "@/lib/time";

interface AnalyticsData {
  days: number;
  totals: {
    totalSeconds: number;
    productiveSeconds: number;
    overheadSeconds: number;
    focusRatio: number;
    activeDays: number;
  };
  byProject: Array<{
    projectId: number;
    projectName: string;
    color: string;
    totalSeconds: number;
    productiveSeconds: number;
    targetHoursPerWeek: number;
  }>;
  dailySeries: Array<{
    date: string;
    label: string;
    productiveHours: number;
    overheadHours: number;
  }>;
  peakHours: Array<{
    hour: number;
    label: string;
    productiveMinutes: number;
    totalMinutes: number;
  }>;
}

export default function AnalyticsPage() {
  const [days, setDays] = useState(7);
  const [data, setData] = useState<AnalyticsData | null>(null);

  useEffect(() => {
    fetch(`/api/analytics?days=${days}`)
      .then((r) => r.json())
      .then(setData);
  }, [days]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Project & Productivity Analytics
          </h1>
          <p className="text-sm text-slate-500">
            Analyze where your hours go and track your focus ratio over time.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
          {[7, 14, 30].map((d) => (
            <button
              key={d}
              onClick={() => setDays(d)}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                days === d
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {d} Days
            </button>
          ))}
        </div>
      </div>

      {!data ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-400">
          Loading analytics...
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="text-xs text-slate-500 mb-1">Total ({days}d)</div>
              <div className="text-2xl font-semibold tabular-nums text-slate-900">
                {formatHoursMinutes(data.totals.totalSeconds)}
              </div>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 shadow-xs">
              <div className="text-xs text-emerald-700 mb-1">Productive</div>
              <div className="text-2xl font-semibold tabular-nums text-emerald-800">
                {formatHoursMinutes(data.totals.productiveSeconds)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="text-xs text-slate-500 mb-1">Focus Ratio</div>
              <div className="text-2xl font-semibold tabular-nums text-blue-600">
                {data.totals.focusRatio}%
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="text-xs text-slate-500 mb-1">Active Days</div>
              <div className="text-2xl font-semibold tabular-nums text-slate-900">
                {data.totals.activeDays} / {days}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs">
              <h2 className="text-sm font-semibold text-slate-800 mb-4">
                Daily Productive vs. Overhead Hours
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.dailySeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="label" stroke="#64748b" fontSize={12} />
                    <YAxis stroke="#64748b" fontSize={12} unit="h" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#ffffff",
                        borderColor: "#e2e8f0",
                        borderRadius: "0.75rem",
                        color: "#0f172a",
                      }}
                    />
                    <Bar
                      dataKey="productiveHours"
                      name="Productive (h)"
                      stackId="a"
                      fill="#10b981"
                      radius={[0, 0, 0, 0]}
                    />
                    <Bar
                      dataKey="overheadHours"
                      name="Overhead (h)"
                      stackId="a"
                      fill="#f59e0b"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs">
              <h2 className="text-sm font-semibold text-slate-800 mb-4">
                Project Share
              </h2>
              {data.byProject.length === 0 ? (
                <div className="h-64 flex items-center justify-center text-sm text-slate-400">
                  No logged hours in this period
                </div>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={data.byProject.map((p) => ({
                          name: p.projectName,
                          value: Number((p.totalSeconds / 3600).toFixed(2)),
                          color: p.color,
                        }))}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={50}
                        outerRadius={80}
                        paddingAngle={3}
                      >
                        {data.byProject.map((p) => (
                          <Cell key={p.projectId} fill={p.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(val) => `${val}h`}
                        contentStyle={{
                          backgroundColor: "#ffffff",
                          borderColor: "#e2e8f0",
                          borderRadius: "0.75rem",
                          color: "#0f172a",
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs">
            <h2 className="text-sm font-semibold text-slate-800 mb-4">
              Peak Focus Hours (Minutes by Hour of Day)
            </h2>
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.peakHours}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" stroke="#64748b" fontSize={11} interval={2} />
                  <YAxis stroke="#64748b" fontSize={12} unit="m" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#ffffff",
                      borderColor: "#e2e8f0",
                      borderRadius: "0.75rem",
                      color: "#0f172a",
                    }}
                  />
                  <Bar
                    dataKey="productiveMinutes"
                    name="Productive (min)"
                    fill="#3b82f6"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
