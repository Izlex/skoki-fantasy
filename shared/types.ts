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
  /** Individual career points per jumper (for the "used jumpers" ranking). */
  jumperPoints: Record<string, number>;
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
