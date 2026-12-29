import { getDb, withTransaction } from "./index";

export interface TagDTO {
  id: number;
  name: string;
  is_productive: number;
}

export interface ProjectDTO {
  id: number;
  name: string;
  color: string;
  target_hours_per_week: number;
  archived: number;
  created_at: string;
}

export interface TimeEntryDTO {
  id: number;
  project_id: number;
  project_name: string;
  project_color: string;
  description: string;
  started_at: string;
  ended_at: string | null;
  duration_seconds: number | null;
  tags: TagDTO[];
  is_productive: boolean;
}

function attachTagsAndProductivity(
  entries: Array<{
    id: number;
    project_id: number;
    project_name: string;
    project_color: string;
    description: string;
    started_at: string;
    ended_at: string | null;
    duration_seconds: number | null;
  }>
): TimeEntryDTO[] {
  if (entries.length === 0) return [];
  const db = getDb();
  const ids = entries.map((e) => e.id);
  const placeholders = ids.map(() => "?").join(",");

  const tagRows = db
    .prepare(
      `SELECT et.time_entry_id, t.id, t.name, t.is_productive
       FROM entry_tags et
       JOIN tags t ON t.id = et.tag_id
       WHERE et.time_entry_id IN (${placeholders})`
    )
    .all(...ids) as Array<{
    time_entry_id: number;
    id: number;
    name: string;
    is_productive: number;
  }>;

  const tagsByEntry = new Map<number, TagDTO[]>();
  for (const row of tagRows) {
    const list = tagsByEntry.get(row.time_entry_id) ?? [];
    list.push({ id: row.id, name: row.name, is_productive: row.is_productive });
    tagsByEntry.set(row.time_entry_id, list);
  }

  return entries.map((entry) => {
    const tags = tagsByEntry.get(entry.id) ?? [];
    // Untagged sessions default to productive; tagged sessions are productive if any tag is productive.
    const isProductive =
      tags.length === 0 || tags.some((t) => t.is_productive === 1);
    return {
      ...entry,
      tags,
      is_productive: isProductive,
    };
  });
}

export function getCurrentTimer(): TimeEntryDTO | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT te.id, te.project_id, p.name AS project_name, p.color AS project_color,
              te.description, te.started_at, te.ended_at, te.duration_seconds
       FROM time_entries te
       JOIN projects p ON p.id = te.project_id
       WHERE te.ended_at IS NULL
       ORDER BY te.started_at DESC
       LIMIT 1`
    )
    .get() as
    | {
        id: number;
        project_id: number;
        project_name: string;
        project_color: string;
        description: string;
        started_at: string;
        ended_at: string | null;
        duration_seconds: number | null;
      }
    | undefined;

  if (!row) return null;
  return attachTagsAndProductivity([row])[0];
}

export function stopActiveTimer(nowIso = new Date().toISOString()): TimeEntryDTO | null {
  const db = getDb();
  const active = db
    .prepare("SELECT id, started_at FROM time_entries WHERE ended_at IS NULL")
    .all() as Array<{ id: number; started_at: string }>;

  if (active.length === 0) return null;

  const endMs = new Date(nowIso).getTime();
  const updateStmt = db.prepare(
    "UPDATE time_entries SET ended_at = ?, duration_seconds = ? WHERE id = ?"
  );

  withTransaction(db, () => {
    for (const row of active) {
      const startMs = new Date(row.started_at).getTime();
      const duration = Math.max(0, Math.round((endMs - startMs) / 1000));
      updateStmt.run(nowIso, duration, row.id);
    }
  });

  const lastId = active[active.length - 1].id;
  return getEntryById(lastId);
}

export function startTimer(input: {
  projectId: number;
  description?: string;
  tagIds?: number[];
}): TimeEntryDTO {
  const db = getDb();
  const nowIso = new Date().toISOString();

  const entryId = withTransaction(db, () => {
    stopActiveTimer(nowIso);

    const res = db
      .prepare(
        `INSERT INTO time_entries (project_id, description, started_at, ended_at, duration_seconds)
         VALUES (?, ?, ?, NULL, NULL)`
      )
      .run(input.projectId, (input.description ?? "").trim(), nowIso);

    const newId = Number(res.lastInsertRowid);
    if (input.tagIds && input.tagIds.length > 0) {
      const insertTag = db.prepare(
        "INSERT OR IGNORE INTO entry_tags (time_entry_id, tag_id) VALUES (?, ?)"
      );
      for (const tagId of input.tagIds) {
        insertTag.run(newId, tagId);
      }
    }
    return newId;
  });

  return getEntryById(entryId)!;
}

export function getEntryById(id: number): TimeEntryDTO | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT te.id, te.project_id, p.name AS project_name, p.color AS project_color,
              te.description, te.started_at, te.ended_at, te.duration_seconds
       FROM time_entries te
       JOIN projects p ON p.id = te.project_id
       WHERE te.id = ?`
    )
    .get(id) as
    | {
        id: number;
        project_id: number;
        project_name: string;
        project_color: string;
        description: string;
        started_at: string;
        ended_at: string | null;
        duration_seconds: number | null;
      }
    | undefined;

  if (!row) return null;
  return attachTagsAndProductivity([row])[0];
}

export function getEntriesByRange(
  startUtc: string,
  endUtc: string
): TimeEntryDTO[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT te.id, te.project_id, p.name AS project_name, p.color AS project_color,
              te.description, te.started_at, te.ended_at, te.duration_seconds
       FROM time_entries te
       JOIN projects p ON p.id = te.project_id
       WHERE te.started_at >= ? AND te.started_at <= ?
       ORDER BY te.started_at DESC`
    )
    .all(startUtc, endUtc) as Array<{
    id: number;
    project_id: number;
    project_name: string;
    project_color: string;
    description: string;
    started_at: string;
    ended_at: string | null;
    duration_seconds: number | null;
  }>;

  return attachTagsAndProductivity(rows);
}

export function createManualEntry(input: {
  projectId: number;
  description?: string;
  startedAt: string;
  endedAt: string;
  tagIds?: number[];
}): TimeEntryDTO {
  const db = getDb();
  const startMs = new Date(input.startedAt).getTime();
  const endMs = new Date(input.endedAt).getTime();
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
    throw new Error("End time must be after start time");
  }
  const durationSeconds = Math.round((endMs - startMs) / 1000);

  const entryId = withTransaction(db, () => {
    const res = db
      .prepare(
        `INSERT INTO time_entries (project_id, description, started_at, ended_at, duration_seconds)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(
        input.projectId,
        (input.description ?? "").trim(),
        new Date(startMs).toISOString(),
        new Date(endMs).toISOString(),
        durationSeconds
      );
    const newId = Number(res.lastInsertRowid);
    if (input.tagIds && input.tagIds.length > 0) {
      const insertTag = db.prepare(
        "INSERT OR IGNORE INTO entry_tags (time_entry_id, tag_id) VALUES (?, ?)"
      );
      for (const tagId of input.tagIds) {
        insertTag.run(newId, tagId);
      }
    }
    return newId;
  });

  return getEntryById(entryId)!;
}

export function updateEntry(
  id: number,
  input: {
    projectId?: number;
    description?: string;
    startedAt?: string;
    endedAt?: string | null;
    tagIds?: number[];
  }
): TimeEntryDTO | null {
  const db = getDb();
  const existing = getEntryById(id);
  if (!existing) return null;

  const nextProjectId = input.projectId ?? existing.project_id;
  const nextDescription =
    input.description !== undefined
      ? input.description.trim()
      : existing.description;
  const nextStartedAt = input.startedAt ?? existing.started_at;
  const nextEndedAt =
    input.endedAt !== undefined ? input.endedAt : existing.ended_at;

  let nextDuration: number | null = existing.duration_seconds;
  if (nextEndedAt !== null) {
    const startMs = new Date(nextStartedAt).getTime();
    const endMs = new Date(nextEndedAt).getTime();
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs < startMs) {
      throw new Error("End time must be after start time");
    }
    nextDuration = Math.round((endMs - startMs) / 1000);
  } else {
    nextDuration = null;
  }

  withTransaction(db, () => {
    db.prepare(
      `UPDATE time_entries
       SET project_id = ?, description = ?, started_at = ?, ended_at = ?, duration_seconds = ?
       WHERE id = ?`
    ).run(
      nextProjectId,
      nextDescription,
      new Date(nextStartedAt).toISOString(),
      nextEndedAt ? new Date(nextEndedAt).toISOString() : null,
      nextDuration,
      id
    );

    if (input.tagIds !== undefined) {
      db.prepare("DELETE FROM entry_tags WHERE time_entry_id = ?").run(id);
      const insertTag = db.prepare(
        "INSERT OR IGNORE INTO entry_tags (time_entry_id, tag_id) VALUES (?, ?)"
      );
      for (const tagId of input.tagIds) {
        insertTag.run(id, tagId);
      }
    }
  });

  return getEntryById(id);
}

export function deleteEntry(id: number): boolean {
  const db = getDb();
  const res = db.prepare("DELETE FROM time_entries WHERE id = ?").run(id);
  return res.changes > 0;
}

export function getProjects(includeArchived = false): ProjectDTO[] {
  const db = getDb();
  const sql = includeArchived
    ? "SELECT * FROM projects ORDER BY archived ASC, name ASC"
    : "SELECT * FROM projects WHERE archived = 0 ORDER BY name ASC";
  return db.prepare(sql).all() as unknown as ProjectDTO[];
}

export function createProject(input: {
  name: string;
  color?: string;
  targetHoursPerWeek?: number;
}): ProjectDTO {
  const db = getDb();
  const res = db
    .prepare(
      "INSERT INTO projects (name, color, target_hours_per_week) VALUES (?, ?, ?)"
    )
    .run(
      input.name.trim(),
      input.color ?? "#3b82f6",
      input.targetHoursPerWeek ?? 0
    );
  return db
    .prepare("SELECT * FROM projects WHERE id = ?")
    .get(Number(res.lastInsertRowid)) as unknown as ProjectDTO;
}

export function updateProject(
  id: number,
  input: {
    name?: string;
    color?: string;
    targetHoursPerWeek?: number;
    archived?: boolean;
  }
): ProjectDTO | null {
  const db = getDb();
  const existing = db
    .prepare("SELECT * FROM projects WHERE id = ?")
    .get(id) as unknown as ProjectDTO | undefined;
  if (!existing) return null;

  db.prepare(
    `UPDATE projects
     SET name = ?, color = ?, target_hours_per_week = ?, archived = ?
     WHERE id = ?`
  ).run(
    input.name !== undefined ? input.name.trim() : existing.name,
    input.color ?? existing.color,
    input.targetHoursPerWeek !== undefined
      ? input.targetHoursPerWeek
      : existing.target_hours_per_week,
    input.archived !== undefined ? (input.archived ? 1 : 0) : existing.archived,
    id
  );

  return db
    .prepare("SELECT * FROM projects WHERE id = ?")
    .get(id) as unknown as ProjectDTO;
}

export function getTags(): TagDTO[] {
  const db = getDb();
  return db
    .prepare("SELECT * FROM tags ORDER BY is_productive DESC, name ASC")
    .all() as unknown as TagDTO[];
}

export function createTag(input: {
  name: string;
  isProductive?: boolean;
}): TagDTO {
  const db = getDb();
  const res = db
    .prepare("INSERT INTO tags (name, is_productive) VALUES (?, ?)")
    .run(input.name.trim().toLowerCase(), input.isProductive === false ? 0 : 1);
  return db
    .prepare("SELECT * FROM tags WHERE id = ?")
    .get(Number(res.lastInsertRowid)) as unknown as TagDTO;
}

export function computeSummaryFromEntries(
  entries: TimeEntryDTO[],
  nowMs = Date.now()
) {
  let totalSeconds = 0;
  let productiveSeconds = 0;
  const projectMap = new Map<
    number,
    {
      projectId: number;
      projectName: string;
      color: string;
      totalSeconds: number;
      productiveSeconds: number;
    }
  >();

  for (const entry of entries) {
    const duration =
      entry.duration_seconds !== null
        ? entry.duration_seconds
        : Math.max(
            0,
            Math.round((nowMs - new Date(entry.started_at).getTime()) / 1000)
          );

    totalSeconds += duration;
    if (entry.is_productive) {
      productiveSeconds += duration;
    }

    const existing = projectMap.get(entry.project_id) ?? {
      projectId: entry.project_id,
      projectName: entry.project_name,
      color: entry.project_color,
      totalSeconds: 0,
      productiveSeconds: 0,
    };
    existing.totalSeconds += duration;
    if (entry.is_productive) {
      existing.productiveSeconds += duration;
    }
    projectMap.set(entry.project_id, existing);
  }

  const overheadSeconds = Math.max(0, totalSeconds - productiveSeconds);
  const focusRatio =
    totalSeconds > 0 ? Math.round((productiveSeconds / totalSeconds) * 100) : 0;

  const byProject = Array.from(projectMap.values()).sort(
    (a, b) => b.totalSeconds - a.totalSeconds
  );

  return {
    totalSeconds,
    productiveSeconds,
    overheadSeconds,
    focusRatio,
    byProject,
  };
}
