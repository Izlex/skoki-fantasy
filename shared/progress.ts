import { rankOf } from './snapshot';
import type { ContestRecord, User } from './types';

export interface ProgressPoint {
  /** "Start" for the first point, otherwise the contest */
  label: string;
  date: string | null;
  contestName: string | null;
}

export interface TeamProgressSeries {
  userId: string;
  teamName: string;
  /** team total at each point (null = team did not exist yet) */
  totals: (number | null)[];
  /** league place at each point, 1 = best (equal points share a place) */
  ranks: (number | null)[];
}

export interface TeamProgress {
  points: ProgressPoint[];
  series: TeamProgressSeries[];
}

/**
 * Data for the "Progres drużynowy" chart, built ONLY from the snapshots stored with each contest
 * (so later manual corrections cannot rewrite the past).
 *
 * - Contests are used in the order they were entered, because every snapshot is cumulative in that order.
 * - Cancelled contests and contests saved before snapshots existed are left out; nothing is estimated.
 * - "Start" = the totals right BEFORE the first snapshot contest: its snapshot total minus the points
 *   that contest gave (both are recorded values).
 * Returns null when there is nothing to draw yet.
 */
export function teamProgress(contests: ContestRecord[], users: User[]): TeamProgress | null {
  const usable = contests.filter((c) => c.status === 'active' && c.snapshot).sort((a, b) => a.seq - b.seq);
  if (usable.length === 0) return null;
  const first = usable[0];

  const before = users.map((u) => {
    const snap = first.snapshot!.teams[u.id];
    return snap ? snap.points - (first.teams[u.id]?.teamPoints ?? 0) : null;
  });
  const known = before.filter((v): v is number => v !== null);

  const series = users.map((u, i) => ({
    userId: u.id,
    teamName: u.teamName,
    totals: [before[i], ...usable.map((c) => c.snapshot!.teams[u.id]?.points ?? null)],
    ranks: [before[i] === null ? null : rankOf(before[i]!, known), ...usable.map((c) => c.snapshot!.teams[u.id]?.rank ?? null)],
  }));

  return {
    points: [
      { label: 'Start', date: null, contestName: null },
      ...usable.map((c) => ({ label: c.name, date: c.date, contestName: c.name })),
    ],
    series,
  };
}
