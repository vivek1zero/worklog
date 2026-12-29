# Personal Worklog & Time Tracker — Full Blueprint

A local-first personal work tracker to start/stop work timers, separate **productive focus time** from overhead, review **end-of-day summaries**, and analyze **time spent across projects**.

---

## 1. Core Design Principles

1. **Timestamp-Driven (Crash-Safe):** Never rely on an in-memory `setInterval` counter as the source of truth. Store `started_at` and `ended_at` in UTC; compute elapsed duration dynamically (`now - started_at`).
2. **Single Active Timer:** Enforce at most **one** running entry (`ended_at IS NULL`) at a time. Starting a new timer automatically stops the previous one.
3. **Low Friction:** Starting, switching, or stopping a timer should take 1–2 clicks or a single keyboard shortcut.
4. **Local-First & Private:** All work data stays in a local SQLite database (`worklog.db`)—fast, offline-capable, and easy to back up or export.

---

## 2. Feature Specification

### Phase 1 — MVP (Daily Tracking Loop)
- **Persistent Timer Bar:**
  - Select **Project** + optional **Task/Note** + optional **Tags**.
  - Start / Stop / Switch project in one action.
  - Live elapsed timer (`HH:MM:SS`) synced to `started_at`.
- **Session Log & Manual Edits:**
  - View today's timeline of sessions.
  - Edit start/end times or descriptions if you forgot to stop the timer.
  - Add manual entries for offline work or meetings.
- **End-of-Day Summary:**
  - Total logged time today.
  - **Productive time** vs. **non-productive/overhead time** (based on session tags).
  - Time per project for the day.

### Phase 2 — Project & Productivity Analytics
- **Project Analysis Dashboard:**
  - Bar/stacked charts: Daily & weekly hours per project.
  - Donut/pie chart: Project share over custom date ranges (Today, 7d, 30d, All).
  - Weekly target tracking (e.g., `15h / 20h` goal per project).
- **Productivity Insights:**
  - **Peak Hours Heatmap:** Hour-of-day distribution showing when you do your deepest work.
  - **Focus Ratio:** `productive_seconds / total_logged_seconds` trend over time.
  - **Streak Counter:** Consecutive days meeting your daily productive-hour goal.
- **Quality-of-Life & Export:**
  - Idle detection prompt (*"Idle for 15m — keep, discard, or split?"*).
  - Pomodoro / focus interval optional mode.
  - Export daily/weekly reports to **CSV**, **JSON**, or **Markdown**.

---

## 3. Recommended Tech Stack

| Layer | Choice | Why |
| :--- | :--- | :--- |
| **Framework** | **Next.js (App Router) + TypeScript** *(or Vite + React + Fastify)* | Full-stack TypeScript in one repo; easy local server + API routes. |
| **Styling** | **Tailwind CSS** | Fast, clean UI with dark/light mode support. |
| **Database** | **SQLite** (`better-sqlite3` or Drizzle ORM) | Zero-setup single-file DB (`worklog.db`), fast SQL aggregations. |
| **Charts** | **Recharts** or **Chart.js** | Simple responsive bar, donut, and trend charts. |
| **Desktop Wrapper (Optional later)** | **Tauri** | Turn the web app into a lightweight Windows system-tray app later without rewriting the UI. |

---

## 4. Database Schema (SQLite)

```sql
-- Projects you track work against
CREATE TABLE projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  color TEXT NOT NULL DEFAULT '#3b82f6',
  target_hours_per_week REAL DEFAULT 0,
  archived INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Tags to classify work (e.g., deep-work, coding, meetings, admin)
CREATE TABLE tags (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  is_productive INTEGER NOT NULL DEFAULT 1
);

-- Individual work sessions
CREATE TABLE time_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  description TEXT DEFAULT '',
  started_at TEXT NOT NULL,              -- ISO-8601 UTC timestamp
  ended_at TEXT,                         -- NULL while timer is running
  duration_seconds INTEGER,              -- Computed & stored on stop
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Many-to-many link between entries and tags
CREATE TABLE entry_tags (
  time_entry_id INTEGER NOT NULL REFERENCES time_entries(id) ON DELETE CASCADE,
  tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (time_entry_id, tag_id)
);

-- Helpful indexes for daily & project queries
CREATE INDEX idx_entries_started_at ON time_entries(started_at);
CREATE INDEX idx_entries_project_id ON time_entries(project_id);
```

### Core Aggregation Logic (End-of-Day & Project Analysis)

- **Total & Productive Time Today:**
  Sum `duration_seconds` for all entries where `started_at` falls within the user's local day boundaries (converted to UTC). An entry counts as **productive** if it has at least one tag with `is_productive = 1` (or if untagged, default to productive unless marked otherwise).
- **Project Breakdown:**
  `GROUP BY project_id` with `SUM(duration_seconds)` for the selected date range.

---

## 5. Full Project Directory Structure

```text
worklog/
├── WORKLOG_BLUEPRINT.md          # This architecture & planning document
├── package.json                  # Dependencies & scripts (dev, build, db:migrate)
├── tsconfig.json
├── next.config.ts                # (or vite.config.ts)
├── worklog.db                    # Local SQLite database (add to .gitignore)
├── .gitignore
└── src/
    ├── app/
    │   ├── layout.tsx            # App shell, navigation sidebar, persistent TimerBar
    │   ├── page.tsx              # Today view: Active timer + End-of-Day summary + Timeline
    │   ├── analytics/
    │   │   └── page.tsx          # Project breakdown, weekly trends, productivity ratio
    │   ├── projects/
    │   │   └── page.tsx          # Create/edit/archive projects & weekly targets
    │   └── api/
    │       ├── timer/
    │       │   ├── start/route.ts    # POST: stop any running entry, start new entry
    │       │   ├── stop/route.ts     # POST: set ended_at + duration_seconds
    │       │   └── current/route.ts  # GET: fetch active running entry
    │       ├── entries/
    │       │   ├── route.ts          # GET (by date range), POST (manual entry)
    │       │   └── [id]/route.ts     # PATCH (edit), DELETE
    │       ├── projects/route.ts     # GET, POST, PATCH
    │       ├── tags/route.ts         # GET, POST
    │       └── analytics/route.ts    # GET: EOD summary, project totals, daily series
    ├── components/
    │   ├── TimerBar.tsx          # Sticky top/bottom bar with live clock & project picker
    │   ├── DailySummaryCards.tsx # Total time, Productive time, Focus %, Top project
    │   ├── SessionTimeline.tsx   # List of today's entries with inline edit/delete
    │   ├── ManualEntryModal.tsx  # Add/edit forgotten session
    │   └── charts/
    │       ├── ProjectPieChart.tsx
    │       └── WeeklyBarChart.tsx
    ├── db/
    │   ├── index.ts              # SQLite connection singleton
    │   ├── schema.ts             # Drizzle schema or raw SQL migrations
    │   └── queries.ts            # Reusable query helpers (EOD, project stats)
    └── lib/
        ├── time.ts               # formatDuration(), localDayToUtcRange()
        └── export.ts             # CSV / JSON / Markdown report generator
```

---

## 6. Step-by-Step Build Roadmap

1. **Step 1 — Initialize Project:** Set up Next.js + TypeScript + Tailwind CSS + `better-sqlite3` (or Drizzle) and run the SQLite schema migration.
2. **Step 2 — Timer API & State:** Implement `/api/timer/start`, `/api/timer/stop`, `/api/timer/current`, and `/api/entries` with single-active-timer enforcement.
3. **Step 3 — Today View UI:** Build `TimerBar.tsx`, `DailySummaryCards.tsx`, and `SessionTimeline.tsx`.
4. **Step 4 — Projects & Tags Management:** Add CRUD UI for projects (with colors & weekly targets) and productive/non-productive tags.
5. **Step 5 — Analytics View:** Build `/api/analytics` aggregations and render project distribution + weekly productive-hours charts.
6. **Step 6 — Polish & Export:** Add keyboard shortcuts, CSV/Markdown end-of-day export, and optional idle detection.
