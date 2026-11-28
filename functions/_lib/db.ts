import type { ContestRecord, TeamContestResult, User } from '../../shared/types';

export interface Env {
  DB: D1Database;
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/**
 * Creates missing tables / columns so the app works on a fresh database AND on
 * the existing one (whose `users` table was extended by hand and never
 * documented). Safe to run repeatedly; runs once per worker instance.
 */
let ready: Promise<void> | null = null;
export function ensureSchema(db: D1Database): Promise<void> {
  if (!ready) {
    ready = migrate(db).catch((err) => {
      ready = null;
      throw err;
    });
  }
  return ready;
}

async function migrate(db: D1Database): Promise<void> {
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT CHECK(role IN ('admin', 'user')) NOT NULL,
      team_name TEXT,
      points INTEGER NOT NULL DEFAULT 0,
      main_jumpers TEXT NOT NULL DEFAULT '[]',
      reserve_jumper TEXT,
      jumper_points TEXT NOT NULL DEFAULT '{}'
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS contest_log (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      contest_date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      payload TEXT NOT NULL
    )`),
  ]);

  const info = await db.prepare('PRAGMA table_info(users)').all<{ name: string }>();
  const have = new Set((info.results ?? []).map((c) => c.name));
  const missing: [string, string][] = [
    ['points', "points INTEGER NOT NULL DEFAULT 0"],
    ['main_jumpers', "main_jumpers TEXT NOT NULL DEFAULT '[]'"],
    ['reserve_jumper', 'reserve_jumper TEXT'],
    ['jumper_points', "jumper_points TEXT NOT NULL DEFAULT '{}'"],
  ];
  for (const [col, ddl] of missing) {
    if (!have.has(col)) await db.prepare(`ALTER TABLE users ADD COLUMN ${ddl}`).run();
  }
}

function parseJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string') return (raw as T) ?? fallback;
  try {
    return (JSON.parse(raw) as T) ?? fallback;
  } catch {
    return fallback;
  }
}

interface UserRow {
  id: string;
  username: string;
  role: string;
  team_name: string | null;
  points: number | null;
  main_jumpers: string | null;
  reserve_jumper: string | null;
  jumper_points: string | null;
}

function toUser(r: UserRow): User {
  return {
    id: r.id,
    username: r.username,
    role: r.role === 'admin' ? 'admin' : 'user',
    teamName: r.team_name || 'Moja Drużyna',
    points: Number(r.points) || 0,
    mainJumpers: parseJson<string[]>(r.main_jumpers, []),
    reserveJumper: r.reserve_jumper || null,
    jumperPoints: parseJson<Record<string, number>>(r.jumper_points, {}),
  };
}

export async function loadUsers(db: D1Database): Promise<User[]> {
  const { results } = await db
    .prepare(
      'SELECT id, username, role, team_name, points, main_jumpers, reserve_jumper, jumper_points FROM users ORDER BY rowid',
    )
    .all<UserRow>();
  return (results ?? []).map(toUser);
}

interface ContestRow {
  id: string;
  name: string;
  contest_date: string;
  created_at: string;
  payload: string;
}

export function toContest(r: ContestRow): ContestRecord {
  return {
    id: r.id,
    name: r.name,
    date: r.contest_date,
    createdAt: r.created_at,
    teams: parseJson<Record<string, TeamContestResult>>(r.payload, {}),
  };
}

export async function loadContests(db: D1Database, limit = 200): Promise<ContestRecord[]> {
  const { results } = await db
    .prepare(
      'SELECT id, name, contest_date, created_at, payload FROM contest_log ORDER BY contest_date DESC, created_at DESC, rowid DESC LIMIT ?',
    )
    .bind(limit)
    .all<ContestRow>();
  return (results ?? []).map(toContest);
}

export async function loadContest(db: D1Database, id: string): Promise<ContestRecord | null> {
  const row = await db
    .prepare('SELECT id, name, contest_date, created_at, payload FROM contest_log WHERE id = ?')
    .bind(id)
    .first<ContestRow>();
  return row ? toContest(row) : null;
}
