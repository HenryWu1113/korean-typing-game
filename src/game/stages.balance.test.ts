import { describe, expect, it } from 'vitest';
import { drawEntries, reviewEntries, SCENES, type LevelContent } from '../content/scenes';
import type { Stage } from '../progress/mastery';
import { configFor, type Difficulty } from './difficulty';
import { planLevel } from './plan';
import { seededRandom, shuffle } from './random';
import { simulate } from './simulation';

const GAMES = 40;

const sceneOf = (content: LevelContent) => SCENES.find((scene) => scene.levels.includes(content))!;

/** 以固定速度玩同一關多次，每次的詞條安排不同。missRate 是每一鍵打錯的機率。 */
function games(content: LevelContent, difficulty: Difficulty, secondsPerKey: number, missRate = 0, stage: Stage = 1, recalls = true) {
  const results = Array.from({ length: GAMES }, (_, seed) => {
    const random = seededRandom(seed);
    const fresh = drawEntries(content, () => false, random);
    const review = shuffle(reviewEntries(content.id, (entry) => !content.entries.includes(entry)), random);
    const waves = planLevel({ fresh, review, waves: 3, random });
    const config = configFor(difficulty, sceneOf(content).timeScale);
    return simulate(waves, config, { secondsPerKey, misses: () => random() < missRate, recalls: () => recalls }, stage);
  });
  return {
    winRate: results.filter((r) => r.level.status === 'won').length / GAMES,
    minutes: results.reduce((sum, r) => sum + r.seconds, 0) / GAMES / 60,
    duplicated: results.some((r) => r.duplicated),
  };
}

const [BEGINNER, ...LATER] = SCENES;

describe.each(BEGINNER!.levels)('新手場景 $id', (content) => {
  it('比便利商店寬鬆：普通難度下，每鍵 2.6 秒且偶爾打錯仍能過關，同樣速度在便利商店過不了', () => {
    expect(games(content, 'normal', 2.6, 0.05).winRate).toBeGreaterThan(0.95);
    expect(games(LATER[0]!.levels[0]!, 'normal', 2.6, 0.05).winRate).toBeLessThan(0.1);
  });

  it('以新手的速度約 3 分鐘一關，同一詞條不會同時出現兩個', () => {
    const { minutes, duplicated } = games(content, 'normal', 2.3);
    expect(minutes).toBeGreaterThan(2.5);
    expect(minutes).toBeLessThan(4);
    expect(duplicated).toBe(false);
  });

  it('打得快的人不會覺得拖，悠閒則連每鍵 3.5 秒都能過關', () => {
    expect(games(content, 'normal', 0.8).minutes).toBeLessThan(2);
    expect(games(content, 'easy', 3.5, 0.05).winRate).toBeGreaterThan(0.9);
  });

  it('全是第 3 提示階段、一個都想不起來時，等到顯示韓文再打仍能過關', () => {
    expect(games(content, 'normal', 2.3, 0.05, 3, false).winRate).toBeGreaterThan(0.95);
  });
});

describe.each(LATER.flatMap((scene) => scene.levels))('$id', (content) => {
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
