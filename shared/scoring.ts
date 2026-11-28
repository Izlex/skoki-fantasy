import type { Positions, TeamContestResult, User, JumperResult } from './types';

/** Points awarded for a finishing position (same table as the World Cup). */
export const FIS_POINTS: Record<number, number> = {
  1: 100, 2: 80, 3: 60, 4: 50, 5: 45, 6: 40, 7: 36, 8: 32, 9: 29, 10: 26,
  11: 24, 12: 22, 13: 20, 14: 18, 15: 16, 16: 15, 17: 14, 18: 13, 19: 12, 20: 11,
  21: 10, 22: 9, 23: 8, 24: 7, 25: 6, 26: 5, 27: 4, 28: 3, 29: 2, 30: 1,
};

export const MAX_MAIN_JUMPERS = 5;
/** How many of a team's results (main + reserve = up to 6) count per contest. */
export const COUNTED_RESULTS = 5;

export function pointsForPosition(position: number | null | undefined): number {
  if (position == null || !Number.isInteger(position) || position < 1) return 0;
  return FIS_POINTS[position] ?? 0;
}

/** Turns text from an input box into a position, or null if empty / invalid. */
export function parsePosition(raw: string | null | undefined): number | null {
  if (raw == null) return null;
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const n = parseInt(trimmed, 10);
  return n >= 1 ? n : null;
}

/**
 * Scores one team for one contest: every jumper gets points for the position
 * and only the best COUNTED_RESULTS of them go to the team total.
 */
export function scoreTeam(
  team: Pick<User, 'teamName' | 'mainJumpers' | 'reserveJumper'>,
  positions: Positions,
): TeamContestResult {
  const roster = [
    ...team.mainJumpers.map((name) => ({ name, reserve: false })),
    ...(team.reserveJumper ? [{ name: team.reserveJumper, reserve: true }] : []),
  ];

  const base = roster.map(({ name, reserve }) => {
    const position = positions[name] ?? null;
    return { name, reserve, position, points: pointsForPosition(position) };
  });

  const bestFirst = base
    .map((_, i) => i)
    .sort((a, b) => base[b].points - base[a].points || a - b);
  const counted = new Set(bestFirst.slice(0, COUNTED_RESULTS));

  const jumpers: JumperResult[] = base.map((j, i) => ({ ...j, counted: counted.has(i) }));
  const teamPoints = jumpers.filter((j) => j.counted).reduce((sum, j) => sum + j.points, 0);

  return { teamName: team.teamName, jumpers, teamPoints };
}
