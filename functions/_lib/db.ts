import type { ContestRecord, ContestSnapshot, CorrectionEntry, CorrectionKind, TeamContestResult, User } from '../../shared/types';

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
      jumper_points TEXT NOT NULL DEFAULT '{}',
      counted_points TEXT NOT NULL DEFAULT '{}'
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS contest_log (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      contest_date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      payload TEXT NOT NULL,
      snapshot TEXT,
      request_id TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      voided_at TEXT,
      void_reason TEXT
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS correction_log (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      kind TEXT NOT NULL,
      user_id TEXT,
      team_name TEXT,
      jumper TEXT,
      contest_id TEXT,
      contest_name TEXT,
      old_value TEXT,
      new_value TEXT,
      note TEXT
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

  // contest_log gained snapshots, duplicate protection and "voided" status later.
  const cinfo = await db.prepare('PRAGMA table_info(contest_log)').all<{ name: string }>();
  const chave = new Set((cinfo.results ?? []).map((c) => c.name));
  const contestCols: [string, string][] = [
    ['snapshot', 'snapshot TEXT'],
    ['request_id', 'request_id TEXT'],
    ['status', "status TEXT NOT NULL DEFAULT 'active'"],
    ['voided_at', 'voided_at TEXT'],
    ['void_reason', 'void_reason TEXT'],
  ];
  for (const [col, ddl] of contestCols) {
    if (!chave.has(col)) await db.prepare(`ALTER TABLE contest_log ADD COLUMN ${ddl}`).run();
  }
  // one contest per request id: saving the same entry twice can never score it twice
  await db.prepare('CREATE UNIQUE INDEX IF NOT EXISTS idx_contest_request_id ON contest_log(request_id)').run();

  // counted_points was added later. When the column is created, start from the existing
  // jumper points (atomically, in one batch), then refine using the contest history.
  if (!have.has('counted_points')) {
    await db.batch([
      db.prepare("ALTER TABLE users ADD COLUMN counted_points TEXT NOT NULL DEFAULT '{}'"),
      db.prepare('UPDATE users SET counted_points = jumper_points'),
    ]);
    try {
      await refineCountedFromHistory(db);
    } catch (err) {
      console.error('Could not refine counted points from history (kept plain copy):', err);
    }
  }
}

/**
 * For contests already stored in the history we know exactly which results were dropped,
 * so take those points back out of the "counted" tally. Older contests (entered before the
 * history existed) are unknown and can be corrected by hand in the admin panel.
 */
async function refineCountedFromHistory(db: D1Database): Promise<void> {
  const [users, contests] = await Promise.all([loadUsers(db), loadContests(db, 5000)]);
  const updates: D1PreparedStatement[] = [];
  for (const u of users) {
    const counted = { ...u.countedPoints };
    let changed = false;
    for (const c of contests) {
      for (const j of c.teams[u.id]?.jumpers ?? []) {
        if (!j.counted && j.points > 0 && j.name in counted) {
          counted[j.name] = Math.max(0, (Number(counted[j.name]) || 0) - j.points);
          changed = true;
        }
      }
    }
    if (changed) {
      updates.push(db.prepare('UPDATE users SET counted_points = ? WHERE id = ?').bind(JSON.stringify(counted), u.id));
    }
  }
  if (updates.length) await db.batch(updates);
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
  counted_points: string | null;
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
    countedPoints: parseJson<Record<string, number>>(r.counted_points, {}),
  };
}

export async function loadUsers(db: D1Database): Promise<User[]> {
  const { results } = await db
    .prepare(
      'SELECT id, username, role, team_name, points, main_jumpers, reserve_jumper, jumper_points, counted_points FROM users ORDER BY rowid',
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
  snapshot: string | null;
  status: string | null;
  voided_at: string | null;
  void_reason: string | null;
  seq: number;
}

const CONTEST_COLUMNS = 'rowid AS seq, id, name, contest_date, created_at, payload, snapshot, status, voided_at, void_reason';

export function toContest(r: ContestRow): ContestRecord {
  return {
    id: r.id,
    seq: Number(r.seq) || 0,
    name: r.name,
    date: r.contest_date,
    createdAt: r.created_at,
    teams: parseJson<Record<string, TeamContestResult>>(r.payload, {}),
    status: r.status === 'voided' ? 'voided' : 'active',
    voidedAt: r.voided_at ?? null,
    voidReason: r.void_reason ?? null,
    snapshot: r.snapshot ? parseJson<ContestSnapshot | null>(r.snapshot, null) : null,
  };
}

export async function loadContests(db: D1Database, limit = 500): Promise<ContestRecord[]> {
  const { results } = await db
    .prepare(`SELECT ${CONTEST_COLUMNS} FROM contest_log ORDER BY contest_date DESC, created_at DESC, rowid DESC LIMIT ?`)
    .bind(limit)
    .all<ContestRow>();
  return (results ?? []).map(toContest);
}

export async function loadContest(db: D1Database, id: string): Promise<ContestRecord | null> {
  const row = await db.prepare(`SELECT ${CONTEST_COLUMNS} FROM contest_log WHERE id = ?`).bind(id).first<ContestRow>();
  return row ? toContest(row) : null;
}

// ---------- correction log ----------

export interface CorrectionInput {
  kind: CorrectionKind;
  userId?: string | null;
  teamName?: string | null;
  jumper?: string | null;
  contestId?: string | null;
  contestName?: string | null;
  oldValue?: string | number | null;
  newValue?: string | number | null;
  note?: string | null;
}

/** Statement that appends one line to the correction log. Run it in the same batch as the change itself. */
export function logCorrection(db: D1Database, c: CorrectionInput): D1PreparedStatement {
  const text = (v: string | number | null | undefined) => (v === null || v === undefined ? null : String(v));
  return db
    .prepare(
      'INSERT INTO correction_log (id, kind, user_id, team_name, jumper, contest_id, contest_name, old_value, new_value, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    )
    .bind(
      crypto.randomUUID(),
      c.kind,
      c.userId ?? null,
      c.teamName ?? null,
      c.jumper ?? null,
      c.contestId ?? null,
      c.contestName ?? null,
      text(c.oldValue),
      text(c.newValue),
      c.note ?? null,
    );
}

interface CorrectionRow {
  id: string;
  created_at: string;
  kind: string;
  user_id: string | null;
  team_name: string | null;
  jumper: string | null;
  contest_id: string | null;
  contest_name: string | null;
  old_value: string | null;
  new_value: string | null;
  note: string | null;
}

export async function loadCorrections(db: D1Database, limit = 500): Promise<CorrectionEntry[]> {
  const { results } = await db
    .prepare(
      'SELECT id, created_at, kind, user_id, team_name, jumper, contest_id, contest_name, old_value, new_value, note FROM correction_log ORDER BY created_at DESC, rowid DESC LIMIT ?',
    )
    .bind(limit)
    .all<CorrectionRow>();
  return (results ?? []).map((r) => ({
    id: r.id,
    createdAt: r.created_at,
    kind: r.kind as CorrectionKind,
    userId: r.user_id,
    teamName: r.team_name,
    jumper: r.jumper,
    contestId: r.contest_id,
    contestName: r.contest_name,
    oldValue: r.old_value,
    newValue: r.new_value,
    note: r.note,
  }));
}
