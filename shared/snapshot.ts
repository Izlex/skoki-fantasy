import type { ContestSnapshot, TeamContestResult, User } from './types';

/** Equal points share a place (1, 2, 2, 4 …). */
export function rankOf(points: number, allPoints: number[]): number {
  return 1 + allPoints.filter((p) => p > points).length;
}

export interface AppliedResult {
  points: number;
  jumperPoints: Record<string, number>;
  countedPoints: Record<string, number>;
}

/**
 * What a team's stored totals become after a contest result is added.
 * This is the ONLY place where a contest result is added to the stored totals.
 */
export function applyResult(user: User, result: TeamContestResult): AppliedResult {
  const jumperPoints = { ...user.jumperPoints };
  const countedPoints = { ...user.countedPoints };
  for (const j of result.jumpers) {
    jumperPoints[j.name] = (Number(jumperPoints[j.name]) || 0) + j.points; // everything goes to the ranking
    countedPoints[j.name] = (Number(countedPoints[j.name]) || 0) + (j.counted ? j.points : 0); // TOP 5 only
  }
  return { points: user.points + result.teamPoints, jumperPoints, countedPoints };
}

/** Freezes the league as it stands after a contest. `after` is keyed by user id. */
export function buildSnapshot(users: User[], after: Record<string, AppliedResult>): ContestSnapshot {
  const totals = users.map((u) => after[u.id]?.points ?? u.points);
  const teams: ContestSnapshot['teams'] = {};
  for (const u of users) {
    const a = after[u.id] ?? { points: u.points, jumperPoints: u.jumperPoints, countedPoints: u.countedPoints };
    teams[u.id] = {
      teamName: u.teamName,
      points: a.points,
      rank: rankOf(a.points, totals),
      jumperPoints: a.jumperPoints,
      countedPoints: a.countedPoints,
    };
  }
  return { teams };
}
