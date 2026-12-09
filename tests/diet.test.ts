import { describe, expect, it } from 'vitest';
import { parseKey } from '../src/lib/dates';
import { ARCHIVED, bestStreak, CURRENT, dateOfDay, endKey, inRound, maxScore, phraseFor, ROUND_4, scoreOf, WINTER_ARC } from '../src/lib/diet';

describe('diet rounds', () => {
  it('has a phrase for every day, and each round starts on a Monday', () => {
    for (const r of [CURRENT, ...ARCHIVED]) {
      expect(r.phrases).toHaveLength(r.days);
      expect(parseKey(r.start).getDay()).toBe(1);
    }
  });

  it('keeps the Winter Arc archived and Round 4 current', () => {
    expect(CURRENT).toBe(ROUND_4);
    expect(ARCHIVED).toContain(WINTER_ARC);
    expect(endKey(WINTER_ARC)).toBe('2026-12-07');
    expect(ROUND_4.start).toBe('2027-01-11');
    expect(endKey(ROUND_4)).toBe('2027-02-08');
    expect(dateOfDay(ROUND_4, ROUND_4.glutenFrom)).toBe('2027-01-18');
  });

  it('does not let rounds overlap', () => {
    expect(inRound(WINTER_ARC, ROUND_4.start)).toBe(false);
    expect(inRound(ROUND_4, endKey(WINTER_ARC))).toBe(false);
  });

  it('scores and streaks within a round', () => {
    const r = WINTER_ARC;
    expect(scoreOf(r, { sugar: true, gluten: true, protein: true, water: 8, sleep: 7 }, 1)).toBe(4); // gluten grace week
    expect(maxScore(r, 8)).toBe(5);
    const days = { '2026-11-09': { sugar: true }, '2026-11-10': { sugar: true }, '2026-11-12': { sugar: true }, '2026-11-13': { sugar: true }, '2026-11-14': { sugar: true } };
    expect(bestStreak(r, days, 'sugar')).toBe(3);
    expect(phraseFor(ROUND_4, -5).text).toContain('11 January');
  });
});
