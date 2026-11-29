-- Skoki Fantasy – database schema for Cloudflare D1.
--
-- You normally do NOT need to run this: the API creates / upgrades these
-- tables automatically on the first request (functions/_lib/db.ts).
-- It is kept here as documentation and for a manual fresh setup.
--
-- Safe to run repeatedly: nothing here drops or overwrites data.

CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT CHECK(role IN ('admin', 'user')) NOT NULL,
    team_name TEXT,
    points INTEGER NOT NULL DEFAULT 0,              -- league table total
    main_jumpers TEXT NOT NULL DEFAULT '[]',        -- JSON array of names (max 5)
    reserve_jumper TEXT,
    jumper_points TEXT NOT NULL DEFAULT '{}',       -- JSON object: name -> ALL points (individual ranking)
    counted_points TEXT NOT NULL DEFAULT '{}'       -- JSON object: name -> points that counted for the team (TOP 5 of 6)
);

-- One row per entered contest. `payload` stores the full per-team breakdown,
-- which is what makes "undo contest" exact.
CREATE TABLE IF NOT EXISTS contest_log (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    contest_date TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    payload TEXT NOT NULL,                          -- per-team breakdown of the contest
    snapshot TEXT,                                  -- league state right AFTER the contest (never rewritten); NULL for contests saved before snapshots existed
    request_id TEXT,                                -- unique per entry: the same entry saved twice is only scored once
    status TEXT NOT NULL DEFAULT 'active',          -- 'active' | 'voided' (cancelled: points taken back, record kept)
    voided_at TEXT,
    void_reason TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_contest_request_id ON contest_log(request_id);

-- Every manual change: what, old value, new value, when.
CREATE TABLE IF NOT EXISTS correction_log (
    id TEXT PRIMARY KEY,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    kind TEXT NOT NULL,        -- team_points | jumper_points | counted_points | roster | contest_void | reset
    user_id TEXT,
    team_name TEXT,
    jumper TEXT,
    contest_id TEXT,
    contest_name TEXT,
    old_value TEXT,
    new_value TEXT,
    note TEXT
);
