import { Pool, type PoolClient } from "pg";

const globalForDb = globalThis as unknown as {
  __worklogPool?: Pool;
  __worklogSchemaPromise?: Promise<void>;
};

export function getPool(): Pool {
  if (!globalForDb.__worklogPool) {
    const connectionString =
      process.env.DATABASE_URL || process.env.POSTGRES_URL;
    if (!connectionString) {
      throw new Error(
        "DATABASE_URL or POSTGRES_URL environment variable is not set"
      );
    }
    globalForDb.__worklogPool = new Pool({
      connectionString,
      max: 10,
    });
  }
  return globalForDb.__worklogPool;
}

async function initSchema(pool: Pool): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS projects (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      color TEXT NOT NULL DEFAULT '#3b82f6',
      target_hours_per_week DOUBLE PRECISION NOT NULL DEFAULT 0,
      archived INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS tags (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      is_productive INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS time_entries (
      id SERIAL PRIMARY KEY,
      project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      description TEXT NOT NULL DEFAULT '',
      started_at TIMESTAMPTZ NOT NULL,
      ended_at TIMESTAMPTZ,
      duration_seconds INTEGER,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS entry_tags (
      time_entry_id INTEGER NOT NULL REFERENCES time_entries(id) ON DELETE CASCADE,
      tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
      PRIMARY KEY (time_entry_id, tag_id)
    );

    CREATE INDEX IF NOT EXISTS idx_entries_started_at ON time_entries(started_at);
    CREATE INDEX IF NOT EXISTS idx_entries_project_id ON time_entries(project_id);
  `);

  const projectCountRes = await pool.query<{ count: string }>(
    "SELECT COUNT(*)::text AS count FROM projects"
  );
  if (Number(projectCountRes.rows[0]?.count ?? 0) === 0) {
    await pool.query(
      `INSERT INTO projects (name, color, target_hours_per_week)
       VALUES
         ('Core Product', '#3b82f6', 20),
         ('Client Work', '#10b981', 10),
         ('Learning & R&D', '#8b5cf6', 5)
       ON CONFLICT (name) DO NOTHING`
    );
  }

  const tagCountRes = await pool.query<{ count: string }>(
    "SELECT COUNT(*)::text AS count FROM tags"
  );
  if (Number(tagCountRes.rows[0]?.count ?? 0) === 0) {
    await pool.query(
      `INSERT INTO tags (name, is_productive)
       VALUES
         ('deep-work', 1),
         ('coding', 1),
         ('design', 1),
         ('meetings', 0),
         ('admin', 0)
       ON CONFLICT (name) DO NOTHING`
    );
  }
}

export async function ensureDb(): Promise<Pool> {
  const pool = getPool();
  if (!globalForDb.__worklogSchemaPromise) {
    globalForDb.__worklogSchemaPromise = initSchema(pool).catch((err) => {
      globalForDb.__worklogSchemaPromise = undefined;
      throw err;
    });
  }
  await globalForDb.__worklogSchemaPromise;
  return pool;
}

export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const pool = await ensureDb();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
