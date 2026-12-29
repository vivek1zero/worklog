import type { PoolClient } from "pg";
import { ensureDb, withTransaction } from "./index";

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

interface RawEntryRow {
  id: number;
  project_id: number;
  project_name: string;
  project_color: string;
  description: string;
  started_at: Date | string;
  ended_at: Date | string | null;
  duration_seconds: number | null;
}

function toIso(val: Date | string): string {
  return val instanceof Date ? val.toISOString() : new Date(val).toISOString();
}

async function attachTagsAndProductivity(
  entries: RawEntryRow[]
): Promise<TimeEntryDTO[]> {
  if (entries.length === 0) return [];
  const pool = await ensureDb();
  const ids = entries.map((e) => e.id);

  const tagRes = await pool.query<{
    time_entry_id: number;
    id: number;
    name: string;
    is_productive: number;
  }>(
    `SELECT et.time_entry_id, t.id, t.name, t.is_productive
     FROM entry_tags et
     JOIN tags t ON t.id = et.tag_id
     WHERE et.time_entry_id = ANY($1::int[])`,
    [ids]
  );

  const tagsByEntry = new Map<number, TagDTO[]>();
  for (const row of tagRes.rows) {
    const list = tagsByEntry.get(row.time_entry_id) ?? [];
    list.push({ id: row.id, name: row.name, is_productive: row.is_productive });
    tagsByEntry.set(row.time_entry_id, list);
  }

  return entries.map((entry) => {
    const tags = tagsByEntry.get(entry.id) ?? [];
    const isProductive =
      tags.length === 0 || tags.some((t) => t.is_productive === 1);
    return {
      id: entry.id,
      project_id: entry.project_id,
      project_name: entry.project_name,
      project_color: entry.project_color,
      description: entry.description,
      started_at: toIso(entry.started_at),
      ended_at: entry.ended_at ? toIso(entry.ended_at) : null,
      duration_seconds: entry.duration_seconds,
      tags,
      is_productive: isProductive,
    };
  });
}

export async function getCurrentTimer(): Promise<TimeEntryDTO | null> {
  const pool = await ensureDb();
  const res = await pool.query<RawEntryRow>(
    `SELECT te.id, te.project_id, p.name AS project_name, p.color AS project_color,
            te.description, te.started_at, te.ended_at, te.duration_seconds
     FROM time_entries te
     JOIN projects p ON p.id = te.project_id
     WHERE te.ended_at IS NULL
     ORDER BY te.started_at DESC
     LIMIT 1`
  );

  if (res.rows.length === 0) return null;
  const enriched = await attachTagsAndProductivity([res.rows[0]]);
  return enriched[0];
}

async function stopActiveWithClient(
  client: PoolClient,
  nowIso: string
): Promise<number | null> {
  const activeRes = await client.query<{ id: number; started_at: Date | string }>(
    "SELECT id, started_at FROM time_entries WHERE ended_at IS NULL"
  );
  if (activeRes.rows.length === 0) return null;

  const endMs = new Date(nowIso).getTime();
  for (const row of activeRes.rows) {
    const startMs = new Date(row.started_at).getTime();
    const duration = Math.max(0, Math.round((endMs - startMs) / 1000));
    await client.query(
      "UPDATE time_entries SET ended_at = $1, duration_seconds = $2 WHERE id = $3",
      [nowIso, duration, row.id]
    );
  }
  return activeRes.rows[activeRes.rows.length - 1].id;
}

export async function stopActiveTimer(
  nowIso = new Date().toISOString()
): Promise<TimeEntryDTO | null> {
  const lastId = await withTransaction((client) =>
    stopActiveWithClient(client, nowIso)
  );
  if (!lastId) return null;
  return getEntryById(lastId);
}

export async function startTimer(input: {
  projectId: number;
  description?: string;
  tagIds?: number[];
}): Promise<TimeEntryDTO> {
  const nowIso = new Date().toISOString();
  const entryId = await withTransaction(async (client) => {
    await stopActiveWithClient(client, nowIso);

    const insertRes = await client.query<{ id: number }>(
      `INSERT INTO time_entries (project_id, description, started_at, ended_at, duration_seconds)
       VALUES ($1, $2, $3, NULL, NULL)
       RETURNING id`,
      [input.projectId, (input.description ?? "").trim(), nowIso]
    );

    const newId = insertRes.rows[0].id;
    if (input.tagIds && input.tagIds.length > 0) {
      for (const tagId of input.tagIds) {
        await client.query(
          "INSERT INTO entry_tags (time_entry_id, tag_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
          [newId, tagId]
        );
      }
    }
    return newId;
  });

  return (await getEntryById(entryId))!;
}

export async function getEntryById(id: number): Promise<TimeEntryDTO | null> {
  const pool = await ensureDb();
  const res = await pool.query<RawEntryRow>(
    `SELECT te.id, te.project_id, p.name AS project_name, p.color AS project_color,
            te.description, te.started_at, te.ended_at, te.duration_seconds
     FROM time_entries te
     JOIN projects p ON p.id = te.project_id
     WHERE te.id = $1`,
    [id]
  );

  if (res.rows.length === 0) return null;
  const enriched = await attachTagsAndProductivity([res.rows[0]]);
  return enriched[0];
}

export async function getEntriesByRange(
  startUtc: string,
  endUtc: string
): Promise<TimeEntryDTO[]> {
  const pool = await ensureDb();
  const res = await pool.query<RawEntryRow>(
    `SELECT te.id, te.project_id, p.name AS project_name, p.color AS project_color,
            te.description, te.started_at, te.ended_at, te.duration_seconds
     FROM time_entries te
     JOIN projects p ON p.id = te.project_id
     WHERE te.started_at >= $1 AND te.started_at <= $2
     ORDER BY te.started_at DESC`,
    [startUtc, endUtc]
  );

  return attachTagsAndProductivity(res.rows);
}

export async function createManualEntry(input: {
  projectId: number;
  description?: string;
  startedAt: string;
  endedAt: string;
  tagIds?: number[];
}): Promise<TimeEntryDTO> {
  const startMs = new Date(input.startedAt).getTime();
  const endMs = new Date(input.endedAt).getTime();
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
    throw new Error("End time must be after start time");
  }
  const durationSeconds = Math.round((endMs - startMs) / 1000);

  const entryId = await withTransaction(async (client) => {
    const insertRes = await client.query<{ id: number }>(
      `INSERT INTO time_entries (project_id, description, started_at, ended_at, duration_seconds)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id`,
      [
        input.projectId,
        (input.description ?? "").trim(),
        new Date(startMs).toISOString(),
        new Date(endMs).toISOString(),
        durationSeconds,
      ]
    );
    const newId = insertRes.rows[0].id;
    if (input.tagIds && input.tagIds.length > 0) {
      for (const tagId of input.tagIds) {
        await client.query(
          "INSERT INTO entry_tags (time_entry_id, tag_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
          [newId, tagId]
        );
      }
    }
    return newId;
  });

  return (await getEntryById(entryId))!;
}

export async function updateEntry(
  id: number,
  input: {
    projectId?: number;
    description?: string;
    startedAt?: string;
    endedAt?: string | null;
    tagIds?: number[];
  }
): Promise<TimeEntryDTO | null> {
  const existing = await getEntryById(id);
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

  await withTransaction(async (client) => {
    await client.query(
      `UPDATE time_entries
       SET project_id = $1, description = $2, started_at = $3, ended_at = $4, duration_seconds = $5
       WHERE id = $6`,
      [
        nextProjectId,
        nextDescription,
        new Date(nextStartedAt).toISOString(),
        nextEndedAt ? new Date(nextEndedAt).toISOString() : null,
        nextDuration,
        id,
      ]
    );

    if (input.tagIds !== undefined) {
      await client.query("DELETE FROM entry_tags WHERE time_entry_id = $1", [
        id,
      ]);
      for (const tagId of input.tagIds) {
        await client.query(
          "INSERT INTO entry_tags (time_entry_id, tag_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
          [id, tagId]
        );
      }
    }
  });

  return getEntryById(id);
}

export async function deleteEntry(id: number): Promise<boolean> {
  const pool = await ensureDb();
  const res = await pool.query("DELETE FROM time_entries WHERE id = $1", [id]);
  return (res.rowCount ?? 0) > 0;
}

export async function getProjects(
  includeArchived = false
): Promise<ProjectDTO[]> {
  const pool = await ensureDb();
  const sql = includeArchived
    ? "SELECT * FROM projects ORDER BY archived ASC, name ASC"
    : "SELECT * FROM projects WHERE archived = 0 ORDER BY name ASC";
  const res = await pool.query<ProjectDTO>(sql);
  return res.rows;
}

export async function createProject(input: {
  name: string;
  color?: string;
  targetHoursPerWeek?: number;
}): Promise<ProjectDTO> {
  const pool = await ensureDb();
  const res = await pool.query<ProjectDTO>(
    `INSERT INTO projects (name, color, target_hours_per_week)
     VALUES ($1, $2, $3)
     RETURNING *`,
    [
      input.name.trim(),
      input.color ?? "#3b82f6",
      input.targetHoursPerWeek ?? 0,
    ]
  );
  return res.rows[0];
}

export async function updateProject(
  id: number,
  input: {
    name?: string;
    color?: string;
    targetHoursPerWeek?: number;
    archived?: boolean;
  }
): Promise<ProjectDTO | null> {
  const pool = await ensureDb();
  const existingRes = await pool.query<ProjectDTO>(
    "SELECT * FROM projects WHERE id = $1",
    [id]
  );
  const existing = existingRes.rows[0];
  if (!existing) return null;

  const updatedRes = await pool.query<ProjectDTO>(
    `UPDATE projects
     SET name = $1, color = $2, target_hours_per_week = $3, archived = $4
     WHERE id = $5
     RETURNING *`,
    [
      input.name !== undefined ? input.name.trim() : existing.name,
      input.color ?? existing.color,
      input.targetHoursPerWeek !== undefined
        ? input.targetHoursPerWeek
        : existing.target_hours_per_week,
      input.archived !== undefined ? (input.archived ? 1 : 0) : existing.archived,
      id,
    ]
  );
  return updatedRes.rows[0];
}

export async function getTags(): Promise<TagDTO[]> {
  const pool = await ensureDb();
  const res = await pool.query<TagDTO>(
    "SELECT * FROM tags ORDER BY is_productive DESC, name ASC"
  );
  return res.rows;
}

export async function createTag(input: {
  name: string;
  isProductive?: boolean;
}): Promise<TagDTO> {
  const pool = await ensureDb();
  const res = await pool.query<TagDTO>(
    `INSERT INTO tags (name, is_productive)
     VALUES ($1, $2)
     RETURNING *`,
    [input.name.trim().toLowerCase(), input.isProductive === false ? 0 : 1]
  );
  return res.rows[0];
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
