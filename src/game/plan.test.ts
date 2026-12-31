import { describe, expect, it } from 'vitest';
import type { Entry } from './level';
import { planLevel } from './plan';
import { seededRandom } from './random';

const entries = (...words: string[]): Entry[] => words.map((korean) => ({ korean, meaning: korean }));
const FRESH = entries('물', '우유', '빵', '과자', '껌', '콜라', '맥주', '얼음', '김밥');
const REVIEW = entries('우산', '휴지', '할인', '품절', '봉투', '라면', '사탕', '현금');
const SEEDS = Array.from({ length: 50 }, (_, seed) => seed);

const plan = (fresh: Entry[], review: Entry[], seed = 1) =>
  planLevel({ fresh, review, waves: 3, random: seededRandom(seed) });
const countOf = (waves: Entry[][], entry: Entry) => waves.flat().filter((e) => e === entry).length;

describe('每關的詞條安排', () => {
  it('同一波不會有重複的詞條', () => {
    for (const seed of SEEDS) {
      for (const review of [[], REVIEW.slice(0, 2), REVIEW]) {
        for (const wave of plan(FRESH, review, seed)) expect(new Set(wave).size).toBe(wave.length);
      }
    }
  });

  it('每個新詞條出現一到兩次，其餘約三成是複習', () => {
    for (const seed of SEEDS) {
      const waves = plan(FRESH, REVIEW, seed);
      for (const entry of FRESH) expect([1, 2]).toContain(countOf(waves, entry));
      const reviewed = waves.flat().filter((e) => REVIEW.includes(e)).length;
      expect(reviewed / waves.flat().length).toBeGreaterThan(0.25);
      expect(reviewed / waves.flat().length).toBeLessThan(0.35);
    }
  });

  it('複習依傳入的順序優先安排', () => {
    const waves = plan(FRESH, REVIEW);
    const used = REVIEW.map((entry) => countOf(waves, entry));
    expect(used).toEqual([...used].sort((a, b) => b - a));
    expect(used[0]).toBe(1);
    expect(plan(FRESH, [...REVIEW].reverse()).flat()).toContain(REVIEW.at(-1));
  });

  it('沒有可複習的詞條時，以新詞條補上，總量差不多', () => {
    for (const seed of SEEDS) {
      const waves = plan(FRESH, [], seed);
      expect(new Set(waves.flat())).toEqual(new Set(FRESH));
      expect(Math.abs(waves.flat().length - plan(FRESH, REVIEW, seed).flat().length)).toBeLessThanOrEqual(3);
    }
  });

  it('同樣的隨機來源得到同樣的安排，不同的則會變化', () => {
    expect(plan(FRESH, REVIEW, 7)).toEqual(plan(FRESH, REVIEW, 7));
    expect(plan(FRESH, REVIEW, 7)).not.toEqual(plan(FRESH, REVIEW, 8));
  });

  it('詞條很少時每波都不是空的', () => {
    for (const wave of plan(entries('물', '빵', '껌'), [])) expect(wave.length).toBeGreaterThan(0);
  });
});
