import { describe, expect, it } from 'vitest';
import { applyResult, buildSnapshot, rankOf } from '../shared/snapshot';
import { scoreTeam } from '../shared/scoring';
import type { User } from '../shared/types';

const user = (id: string, main: string[], reserve: string | null, points = 0, jp: Record<string, number> = {}, cp: Record<string, number> = {}): User => ({
  id, username: id, role: 'user', teamName: 'Team ' + id, points,
  mainJumpers: main, reserveJumper: reserve, jumperPoints: jp, countedPoints: cp,
});

describe('rankOf', () => {
  it('gives equal points the same place and skips the next one', () => {
    const all = [300, 200, 200, 100];
    expect([300, 200, 200, 100].map((p) => rankOf(p, all))).toEqual([1, 2, 2, 4]);
  });
});

describe('applyResult', () => {
  const u = user('a', ['A', 'B', 'C', 'D', 'E'], 'R', 100, { A: 50, R: 10 }, { A: 50, R: 10 });
  it('adds team points, ranking points for all six, counted points for the best five only', () => {
    const result = scoreTeam(u, { A: 1, B: 2, C: 3, D: 4, E: 5, R: 6 }); // R (40) is dropped
    const applied = applyResult(u, result);
    expect(applied.points).toBe(100 + 335);
    expect(applied.jumperPoints.R).toBe(10 + 40);
    expect(applied.countedPoints.R).toBe(10);          // dropped: not counted
    expect(applied.jumperPoints.A).toBe(150);
    expect(applied.countedPoints.A).toBe(150);
  });
  it('does not change the user it was given', () => {
    const before = JSON.stringify(u);
    applyResult(u, scoreTeam(u, { A: 1 }));
    expect(JSON.stringify(u)).toBe(before);
  });
});

describe('buildSnapshot', () => {
  const a = user('a', ['A'], null, 100, { A: 100 }, { A: 100 });
  const b = user('b', ['B'], null, 100, { B: 100 }, { B: 100 });
  const c = user('c', ['C'], null, 0);
  it('stores totals and league places after the contest', () => {
    const after = {
      a: applyResult(a, scoreTeam(a, { A: 1 })),   // 200
      b: applyResult(b, scoreTeam(b, { B: 2 })),   // 180
      c: applyResult(c, scoreTeam(c, { C: 3 })),   // 60
    };
    const snap = buildSnapshot([a, b, c], after);
    expect(snap.teams.a.points).toBe(200); expect(snap.teams.a.rank).toBe(1);
    expect(snap.teams.b.points).toBe(180); expect(snap.teams.b.rank).toBe(2);
    expect(snap.teams.c.points).toBe(60);  expect(snap.teams.c.rank).toBe(3);
    expect(snap.teams.a.jumperPoints.A).toBe(200);
  });
  it('gives teams with equal totals the same place', () => {
    const after = { a: applyResult(a, scoreTeam(a, { A: 2 })), b: applyResult(b, scoreTeam(b, { B: 2 })) };
    const snap = buildSnapshot([a, b], after);
    expect(snap.teams.a.rank).toBe(1); expect(snap.teams.b.rank).toBe(1);
  });
});
