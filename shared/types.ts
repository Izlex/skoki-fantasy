export type Role = 'admin' | 'user';

export interface User {
  id: string;
  username: string;
  role: Role;
  teamName: string;
  mainJumpers: string[];
  reserveJumper: string | null;
  /** Team total in the league table (sum of TOP 5 of 6 from every contest). */
  points: number;
  /** ALL points each jumper has earned (the individual "used jumpers" ranking). */
  jumperPoints: Record<string, number>;
  /**
   * The part of jumperPoints that counted towards the team total (jumper was in the
   * team's best 5 of 6 for that contest). jumperPoints - countedPoints = points of
   * results that were dropped. Shown in the league table.
   */
  countedPoints: Record<string, number>;
}

export interface JumperResult {
  name: string;
  reserve: boolean;
  position: number | null;
  points: number;
  /** true if this result is one of the 5 that count towards the team total */
  counted: boolean;
}

export interface TeamContestResult {
  teamName: string;
  jumpers: JumperResult[];
  teamPoints: number;
}

/** State of one team right AFTER a contest, frozen when the contest was saved. */
export interface TeamSnapshot {
  teamName: string;
  points: number; // team total after the contest
  rank: number; // official league place after the contest (equal points share a place)
  jumperPoints: Record<string, number>; // all individual points after the contest
  countedPoints: Record<string, number>; // points that counted for the team after the contest
}

/** League state immediately after a contest. Never rewritten later. */
export interface ContestSnapshot {
  teams: Record<string, TeamSnapshot>; // keyed by user id
}

export type ContestStatus = 'active' | 'voided';

export interface ContestRecord {
  id: string;
  /** order in which contests were entered (snapshots are cumulative in this order) */
  seq: number;
  name: string;
  date: string; // YYYY-MM-DD
  createdAt: string;
  teams: Record<string, TeamContestResult>; // keyed by user id
  /** 'voided' = cancelled by the admin: points were taken back, but the record is kept. */
  status: ContestStatus;
  voidedAt: string | null;
  voidReason: string | null;
  /** null for contests saved before snapshots existed (nothing is invented for them) */
  snapshot: ContestSnapshot | null;
}

export type CorrectionKind = 'team_points' | 'jumper_points' | 'counted_points' | 'roster' | 'contest_void' | 'reset';

/** One line of the correction log: what changed, from what, to what, and when. */
export interface CorrectionEntry {
  id: string;
  createdAt: string;
  kind: CorrectionKind;
  userId: string | null;
  teamName: string | null;
  jumper: string | null;
  contestId: string | null;
  contestName: string | null;
  oldValue: string | null;
  newValue: string | null;
  note: string | null;
}

/** jumper name -> finishing position (null / missing = did not score) */
export type Positions = Record<string, number | null>;
