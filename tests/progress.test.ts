import { describe, expect, it } from 'vitest';
import { teamProgress } from '../shared/progress';
import type { ContestRecord, TeamContestResult, User } from '../shared/types';

const user = (id: string): User => ({
  id, username: id, role: 'user', teamName: 'Team ' + id, points: 0,
  mainJumpers: [], reserveJumper: null, jumperPoints: {}, countedPoints: {},
});
const res = (teamPoints: number): TeamContestResult => ({ teamName: '', jumpers: [], teamPoints });

/** after = { id: [totalAfter, rankAfter] }, gained = { id: pointsGained } */
const contest = (seq: number, name: string, date: string, after: Record<string, [number, number]>, gained: Record<string, number>,
  extra: Partial<ContestRecord> = {}): ContestRecord => ({
  id: name, seq, name, date, createdAt: '', status: 'active', voidedAt: null, voidReason: null,
  teams: Object.fromEntries(Object.entries(gained).map(([id, g]) => [id, res(g)])),
  snapshot: { teams: Object.fromEntries(Object.entries(after).map(([id, [points, rank]]) => [id, { teamName: id, points, rank, jumperPoints: {}, countedPoints: {} }])) },
  ...extra,
});

const users = [user('a'), user('b')];

describe('teamProgress', () => {
  it('returns null when there are no snapshots to draw', () => {
    expect(teamProgress([], users)).toBeNull();
    expect(teamProgress([contest(1, 'K1', '2026-11-01', { a: [10, 1] }, { a: 10 }, { snapshot: null })], users)).toBeNull();
  });

  it('starts from the recorded totals right before the first snapshot contest', () => {
    // newest first, like the API returns them
    const list = [
      contest(2, 'K2', '2026-11-08', { a: [500, 1], b: [450, 2] }, { a: 100, b: 150 }),
      contest(1, 'K1', '2026-11-01', { a: [400, 1], b: [300, 2] }, { a: 150, b: 100 }),
    ];
    const p = teamProgress(list, users)!;
    expect(p.points.map((x) => x.label)).toEqual(['Start', 'K1', 'K2']);
    expect(p.points.map((x) => x.date)).toEqual([null, '2026-11-01', '2026-11-08']);
    expect(p.series[0].totals).toEqual([250, 400, 500]);   // 400 - 150
    expect(p.series[1].totals).toEqual([200, 300, 450]);   // 300 - 100
    expect(p.series[0].ranks).toEqual([1, 1, 1]);
    expect(p.series[1].ranks).toEqual([2, 2, 2]);
  });

  it('uses the order contests were ENTERED, not their dates', () => {
    const list = [
      contest(2, 'wpisany później, wcześniejsza data', '2026-10-01', { a: [300, 1], b: [200, 2] }, { a: 100, b: 100 }),
      contest(1, 'wpisany pierwszy', '2026-11-01', { a: [200, 1], b: [100, 2] }, { a: 200, b: 100 }),
    ];
    const p = teamProgress(list, users)!;
    expect(p.points.map((x) => x.label)).toEqual(['Start', 'wpisany pierwszy', 'wpisany później, wcześniejsza data']);
    expect(p.series[0].totals).toEqual([0, 200, 300]);   // keeps rising: no zig-zag
  });

  it('leaves out cancelled contests and contests without a snapshot', () => {
    const list = [
      contest(3, 'K3', '2026-11-15', { a: [300, 1], b: [200, 2] }, { a: 100, b: 100 }),
      contest(2, 'anulowany', '2026-11-08', { a: [999, 1], b: [999, 1] }, { a: 1, b: 1 }, { status: 'voided' }),
      contest(1, 'stary', '2026-11-01', {}, {}, { snapshot: null }),
    ];
    const p = teamProgress(list, users)!;
    expect(p.points.map((x) => x.label)).toEqual(['Start', 'K3']);
    expect(p.series[0].totals).toEqual([200, 300]);
  });

  it('gives teams with equal totals the same place at the start', () => {
    const list = [contest(1, 'K1', '2026-11-01', { a: [150, 1], b: [120, 2] }, { a: 50, b: 20 })];
    const p = teamProgress(list, users)!;
    expect(p.series[0].totals[0]).toBe(100); expect(p.series[1].totals[0]).toBe(100);
    expect(p.series[0].ranks[0]).toBe(1); expect(p.series[1].ranks[0]).toBe(1);
  });

  it('shows a gap (null) for a team that is missing from a snapshot instead of inventing a value', () => {
    const list = [contest(1, 'K1', '2026-11-01', { a: [100, 1] }, { a: 100 })];
    const p = teamProgress(list, users)!;
    expect(p.series[1].totals).toEqual([null, null]);
    expect(p.series[1].ranks).toEqual([null, null]);
  });
});
