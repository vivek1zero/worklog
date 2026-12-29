# Technology Stack & R&D Guide — Personal Worklog

This document breaks down the technology choices, alternatives, and R&D checkpoints for building the **Personal Worklog & Time Tracker** described in [WORKLOG_BLUEPRINT.md](./WORKLOG_BLUEPRINT.md).

---

## 1. Recommended Default Stack (Best Balance of Speed & Simplicity)

| Layer | Recommended Choice | Purpose |
| :--- | :--- | :--- |
| **Language** | **TypeScript** | End-to-end type safety across UI, API, and database queries. |
| **Framework** | **Next.js (App Router)** | Full-stack React UI + local API routes in a single codebase. |
| **Styling & UI** | **Tailwind CSS + Lucide Icons** | Fast, clean layout with dark/light mode and crisp timer/chart icons. |
| **Database** | **SQLite** (`better-sqlite3`) | Local, zero-config, single-file database (`worklog.db`), fast SQL aggregations. |
| **ORM / Query Layer** | **Drizzle ORM** | Lightweight, SQL-like TypeScript queries with easy migrations. |
| **Charts & Analytics** | **Recharts** | Composable React charts for project breakdown, daily bars, and focus trends. |
| **Date / Time Utilities** | **date-fns** | Lightweight UTC ↔ local timezone conversion and day/week boundary helpers. |
| **Future Desktop App** | **Tauri** *(optional Phase 3)* | Wraps the web app into a native Windows tray app with global shortcuts & idle detection. |

---

## 2. Stack Options & Tradeoffs (For R&D Comparison)

### A. App Architecture & Framework
1. **Next.js (App Router) — Recommended**
   - *Pros:* Single repo, built-in API routes (`/api/...`), easy local `npm run dev`, no CORS issues.
   - *Cons:* Slightly heavier dev server than plain Vite.
2. **Vite + React (Frontend) + Fastify / Express (Backend)**
   - *Pros:* Very fast HMR, clean separation between frontend and backend API.
   - *Cons:* Two dev processes to run and coordinate.
3. **Python (FastAPI) + React / HTMX**
   - *Pros:* Great if you prefer Python for data/analytics scripts.
   - *Cons:* Mixed-language toolchain (Python venv + Node).

### B. Database & Storage
1. **SQLite (`better-sqlite3` + Drizzle ORM) — Recommended**
   - *Pros:* No Docker or DB server needed; `worklog.db` is a single file you can back up or copy anywhere; `SUM` / `GROUP BY` queries are instant.
   - *Cons:* Local to one machine unless synced (e.g., via cloud folder or future sync API).
2. **PostgreSQL**
   - *Pros:* Best if you plan to host on a server and sync across multiple devices.
   - *Cons:* Requires running a Postgres instance or managed cloud DB.
3. **JSON / Markdown Files**
   - *Pros:* Human-readable.
   - *Cons:* Slow and awkward for project/date-range analytics as entries grow.

### C. Charting Libraries
1. **Recharts — Recommended:** React-native components (`BarChart`, `PieChart`, `ResponsiveContainer`), easy to customize with Tailwind colors.
2. **Chart.js (`react-chartjs-2`):** Very mature, canvas-based (good for huge datasets).
3. **Apache ECharts:** Great if you want GitHub-style contribution heatmaps out of the box.

### D. Desktop & System-Tray Integration (Optional Phase 3)
1. **Tauri (Rust + Webview) — Recommended:** Tiny binary (~5–15 MB), low RAM, native Windows tray icon, idle-time APIs, and global hotkeys.
2. **Electron:** Larger bundle (~100+ MB) and higher RAM usage, but pure JS/Node ecosystem.

---

## 3. R&D Checklist (Before Writing Production Code)

Use this checklist to test small spikes and lock in decisions:

- [ ] **Windows Native Build Check (`better-sqlite3`):** Verify `better-sqlite3` installs cleanly on your Windows Node.js version (or test `@libsql/client` / `sql.js` as a zero-native-compile fallback).
- [ ] **Timezone & Day-Boundary Spike:** Confirm how "Today" is queried when `started_at` is stored in UTC ISO-8601 (e.g., `2026-12-24T18:30:00Z` vs local `00:00:00`–`23:59:59`).
- [ ] **Midnight-Crossing Sessions:** Decide how a session starting at `23:30` and ending at `01:00` should be counted in End-of-Day totals (attributed to start day vs. split at midnight).
- [ ] **Productive Time Rule:** Decide default behavior for untagged sessions (count as productive by default, or require a `#productive` / `#deep-work` tag).
- [ ] **Backup & Export Format:** Pick your preferred daily report format (CSV for Excel, JSON for raw backup, or Markdown for Obsidian/notes).

---

## 4. Quick-Start Commands (When Ready to Start)

```powershell
# 1. Scaffold Next.js + TypeScript + Tailwind in the current folder
npx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir

# 2. Install database, charting, and date utilities
npm install drizzle-orm better-sqlite3 date-fns recharts lucide-react
npm install -D drizzle-kit @types/better-sqlite3
```
