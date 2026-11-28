import { describe, expect, it } from 'vitest';
import { FIS_POINTS, parsePosition, pointsForPosition, scoreTeam } from '../shared/scoring';
import { ALL_JUMPERS } from '../shared/jumpers';

const team = {
  teamName: 'Test',
  mainJumpers: ['A', 'B', 'C', 'D', 'E'],
  reserveJumper: 'R',
};

describe('pointsForPosition', () => {
  it('follows the World Cup table', () => {
    expect(pointsForPosition(1)).toBe(100);
    expect(pointsForPosition(2)).toBe(80);
    expect(pointsForPosition(30)).toBe(1);
  });
  it('gives 0 outside the top 30 or for missing / invalid positions', () => {
    expect(pointsForPosition(31)).toBe(0);
    expect(pointsForPosition(0)).toBe(0);
    expect(pointsForPosition(-4)).toBe(0);
    expect(pointsForPosition(null)).toBe(0);
    expect(pointsForPosition(undefined)).toBe(0);
    expect(pointsForPosition(2.5)).toBe(0);
  });
  it('has 30 entries', () => {
    expect(Object.keys(FIS_POINTS)).toHaveLength(30);
  });
});

describe('parsePosition', () => {
  it('parses whole positive numbers', () => {
    expect(parsePosition('7')).toBe(7);
    expect(parsePosition(' 12 ')).toBe(12);
  });
  it('returns null for empty or junk input', () => {
    expect(parsePosition('')).toBeNull();
    expect(parsePosition('  ')).toBeNull();
    expect(parsePosition('abc')).toBeNull();
    expect(parsePosition('1.5')).toBeNull();
    expect(parsePosition('-3')).toBeNull();
    expect(parsePosition('0')).toBeNull();
    expect(parsePosition(undefined)).toBeNull();
  });
});

describe('scoreTeam', () => {
  it('counts only the best 5 of 6 results', () => {
    const r = scoreTeam(team, { A: 1, B: 2, C: 3, D: 4, E: 5, R: 6 });
    // 100+80+60+50+45+40 = 375, minus the lowest (40)
    expect(r.teamPoints).toBe(335);
    expect(r.jumpers.filter((j) => j.counted)).toHaveLength(5);
    expect(r.jumpers.find((j) => j.name === 'R')?.counted).toBe(false);
  });
  it('lets the reserve replace a weak main jumper', () => {
    const r = scoreTeam(team, { A: 1, B: 2, C: 3, D: 4, E: null, R: 5 });
    expect(r.teamPoints).toBe(100 + 80 + 60 + 50 + 45);
    expect(r.jumpers.find((j) => j.name === 'E')?.counted).toBe(false);
    expect(r.jumpers.find((j) => j.name === 'R')?.counted).toBe(true);
  });
  it('scores unfinished jumpers as 0', () => {
    const r = scoreTeam(team, { A: 40, B: 45 });
    expect(r.teamPoints).toBe(0);
  });
  it('handles teams with fewer than 5 jumpers and no reserve', () => {
    const r = scoreTeam({ teamName: 'Small', mainJumpers: ['A', 'B'], reserveJumper: null }, { A: 1, B: 3 });
    expect(r.teamPoints).toBe(160);
    expect(r.jumpers).toHaveLength(2);
  });
  it('handles an empty team', () => {
    expect(scoreTeam({ teamName: 'Empty', mainJumpers: [], reserveJumper: null }, { A: 1 }).teamPoints).toBe(0);
  });
  it('ignores positions of jumpers from other teams', () => {
    const r = scoreTeam(team, { Z: 1, A: 10 });
    expect(r.teamPoints).toBe(26);
  });
});

describe('jumper list', () => {
  it('has no duplicate names', () => {
    expect(new Set(ALL_JUMPERS).size).toBe(ALL_JUMPERS.length);
  });
});
