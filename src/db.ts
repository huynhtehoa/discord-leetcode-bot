import fs from "node:fs";
import path from "node:path";
import { Database } from "bun:sqlite";

export type SqliteDb = Database;

export type PostSource = "official_daily" | "random";

export interface DailyPostRow {
  calendar_key: string;
  source: PostSource;
  title_slug: string;
  title: string;
}

export function openDatabase(dbPath: string): SqliteDb {
  const dir = path.dirname(path.resolve(dbPath));
  fs.mkdirSync(dir, { recursive: true });
  const db = new Database(path.resolve(dbPath), { create: true });
  db.run(`
    CREATE TABLE IF NOT EXISTS daily_posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      calendar_key TEXT NOT NULL,
      source TEXT NOT NULL,
      title_slug TEXT NOT NULL,
      title TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(calendar_key, source)
    );
  `);
  return db;
}

export function findDailyPost(
  db: SqliteDb,
  calendarKey: string,
  source: PostSource,
): DailyPostRow | undefined {
  const row = db
    .query(
      `SELECT calendar_key, source, title_slug, title
       FROM daily_posts WHERE calendar_key = ? AND source = ?`,
    )
    .get(calendarKey, source) as DailyPostRow | null | undefined;
  return row ?? undefined;
}

function isUniqueConstraintFailure(e: unknown): boolean {
  if (e === null || typeof e !== "object") {
    return false;
  }
  const rec = e as { message?: string; errno?: number };
  if (typeof rec.message === "string" && rec.message.includes("UNIQUE constraint failed")) {
    return true;
  }
  if (rec.errno === 19 || rec.errno === 2067) {
    return true;
  }
  return false;
}

export function insertDailyPost(db: SqliteDb, row: DailyPostRow): "inserted" | "duplicate" {
  try {
    db.query(
      `INSERT INTO daily_posts (calendar_key, source, title_slug, title)
       VALUES (?, ?, ?, ?)`,
    ).run(row.calendar_key, row.source, row.title_slug, row.title);
    return "inserted";
  } catch (e) {
    if (isUniqueConstraintFailure(e)) {
      return "duplicate";
    }
    throw e;
  }
}
