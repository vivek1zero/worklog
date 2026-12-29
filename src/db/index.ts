import { DatabaseSync } from "node:sqlite";
import path from "path";

const globalForDb = globalThis as unknown as {
  __worklogDb?: DatabaseSync;
};

function initSchema(db: DatabaseSync) {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      color TEXT NOT NULL DEFAULT '#3b82f6',
      target_hours_per_week REAL NOT NULL DEFAULT 0,
      archived INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS tags (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      is_productive INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS time_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      description TEXT NOT NULL DEFAULT '',
      started_at TEXT NOT NULL,
      ended_at TEXT,
      duration_seconds INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS entry_tags (
      time_entry_id INTEGER NOT NULL REFERENCES time_entries(id) ON DELETE CASCADE,
      tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
      PRIMARY KEY (time_entry_id, tag_id)
    );

    CREATE INDEX IF NOT EXISTS idx_entries_started_at ON time_entries(started_at);
    CREATE INDEX IF NOT EXISTS idx_entries_project_id ON time_entries(project_id);
  `);

  const projectCount = db
    .prepare("SELECT COUNT(*) as count FROM projects")
    .get() as { count: number };

  if (projectCount.count === 0) {
    const insertProject = db.prepare(
      "INSERT INTO projects (name, color, target_hours_per_week) VALUES (?, ?, ?)"
    );
    insertProject.run("Core Product", "#3b82f6", 20);
    insertProject.run("Client Work", "#10b981", 10);
    insertProject.run("Learning & R&D", "#8b5cf6", 5);
  }

  const tagCount = db
    .prepare("SELECT COUNT(*) as count FROM tags")
    .get() as { count: number };

  if (tagCount.count === 0) {
    const insertTag = db.prepare(
      "INSERT INTO tags (name, is_productive) VALUES (?, ?)"
    );
    insertTag.run("deep-work", 1);
    insertTag.run("coding", 1);
    insertTag.run("design", 1);
    insertTag.run("meetings", 0);
    insertTag.run("admin", 0);
  }
}

export function getDb(): DatabaseSync {
  if (!globalForDb.__worklogDb) {
    const dbPath = path.join(process.cwd(), "worklog.db");
    const db = new DatabaseSync(dbPath);
    initSchema(db);
    globalForDb.__worklogDb = db;
  }
  return globalForDb.__worklogDb;
}

export function withTransaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec("BEGIN");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}
