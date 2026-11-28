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

export interface ContestRecord {
  id: string;
  name: string;
  date: string; // YYYY-MM-DD
  createdAt: string;
  teams: Record<string, TeamContestResult>; // keyed by user id
}

/** jumper name -> finishing position (null / missing = did not score) */
export type Positions = Record<string, number | null>;
