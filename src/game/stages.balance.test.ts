import { describe, expect, it } from 'vitest';
import { earlierEntries, SCENES, type LevelContent } from '../content/scenes';
import type { Stage } from '../progress/mastery';
import { DIFFICULTIES, type Difficulty } from './difficulty';
import { planLevel } from './plan';
import { seededRandom, shuffle } from './random';
import { simulate } from './simulation';

const GAMES = 40;

/** 以固定速度玩同一關多次，每次的詞條安排不同。missRate 是每一鍵打錯的機率。 */
function games(content: LevelContent, difficulty: Difficulty, secondsPerKey: number, missRate = 0, stage: Stage = 1, recalls = true) {
  const results = Array.from({ length: GAMES }, (_, seed) => {
    const random = seededRandom(seed);
    const waves = planLevel({ fresh: content.entries, review: shuffle(earlierEntries(content.id), random), waves: 3, random });
    return simulate(waves, DIFFICULTIES[difficulty].config, { secondsPerKey, misses: () => random() < missRate, recalls: () => recalls }, stage);
  });
  return {
    winRate: results.filter((r) => r.level.status === 'won').length / GAMES,
    minutes: results.reduce((sum, r) => sum + r.seconds, 0) / GAMES / 60,
    duplicated: results.some((r) => r.duplicated),
  };
}

describe.each(SCENES.flatMap((scene) => scene.levels))('$id', (content) => {
  it('普通難度下，每鍵 1.8 秒都能過關，放著太慢則會失敗', () => {
    expect(games(content, 'normal', 1.8).winRate).toBe(1);
    expect(games(content, 'normal', 3.5).winRate).toBe(0);
  });

  it('全是第 3 提示階段、一個都想不起來時，等到顯示韓文再打仍能過關', () => {
    expect(games(content, 'normal', 1.8, 0.05, 3, false).winRate).toBeGreaterThan(0.95);
    expect(games(content, 'easy', 2.8, 0.05, 3, false).winRate).toBeGreaterThan(0.9);
    expect(games(content, 'hell', 0.8, 0.05, 3, false).winRate).toBeGreaterThan(0.6);
  });

  it('每鍵 1.5 秒時約 3 分鐘一關，同一詞條不會同時出現兩個', () => {
    const { minutes, duplicated } = games(content, 'normal', 1.5);
    expect(minutes).toBeGreaterThan(2.5);
    expect(minutes).toBeLessThan(3.5);
    expect(duplicated).toBe(false);
  });

  it('偶爾打錯時，悠閒適合很慢的玩家，地獄對打得快的玩家不是幾乎過不了', () => {
    expect(games(content, 'easy', 2.8, 0.05).winRate).toBeGreaterThan(0.9);
    expect(games(content, 'hell', 0.8, 0.05).winRate).toBeGreaterThan(0.6);
  });
});
