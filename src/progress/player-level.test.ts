import { describe, expect, it } from 'vitest';
import { drawEntries, reviewEntries, SCENES } from '../content/scenes';
import { createBattle } from '../boss/battle';
import { configFor } from '../game/difficulty';
import { planLevel } from '../game/plan';
import { seededRandom } from '../game/random';
import { simulate } from '../game/simulation';
import { earnXp, playerLevel, powerUpsAt, xpFor } from './player-level';
import { openProgress } from './store';

const STARTERS = ['slow', 'chain', 'shield', 'heal', 'comboBonus'];

function memory(initial: string | null = null) {
  let text = initial;
  return () => ({ getItem: () => text, setItem: (_: string, value: string) => void (text = value) });
}

describe('玩家等級', () => {
  it('從等級 1 開始，剛好達到門檻就升級，並說明還差多少', () => {
    expect(playerLevel(0)).toEqual({ level: 1, earned: 0, needed: 220 });
    expect(playerLevel(219)).toEqual({ level: 1, earned: 219, needed: 220 });
    expect(playerLevel(220)).toEqual({ level: 2, earned: 0, needed: 430 });
    expect(playerLevel(650)).toMatchObject({ level: 3, earned: 0 });
    expect(playerLevel(1300)).toMatchObject({ level: 4, earned: 0 });
  });

  it('全部解鎖後仍會繼續升級', () => {
    expect(playerLevel(1300 + 800 * 3 + 10)).toEqual({ level: 7, earned: 10, needed: 800 });
  });

  it('依玩家等級逐一解鎖冰凍、自動終聲、暴擊', () => {
    expect(powerUpsAt(1)).toEqual(STARTERS);
    expect(powerUpsAt(2)).toEqual([...STARTERS, 'freeze']);
    expect(powerUpsAt(3)).toEqual([...STARTERS, 'freeze', 'autoFinal']);
    expect(powerUpsAt(4)).toEqual([...STARTERS, 'freeze', 'autoFinal', 'crit']);
    expect(powerUpsAt(50)).toHaveLength(8);
  });
});

describe('獲得經驗值', () => {
  it('過關與失敗都有，過關較多；一個都沒打完也有一點', () => {
    expect(xpFor({ strokes: 115, won: true })).toBe(165);
    expect(xpFor({ strokes: 115, won: false })).toBe(135);
    expect(xpFor({ strokes: 0, won: false })).toBe(20);
  });

  it('當下就存檔，並回報升級與解鎖了什麼', () => {
    const storage = memory();
    const progress = openProgress(storage);
    expect(earnXp(progress, { strokes: 115, won: true })).toMatchObject({ gained: 165, leveledUp: false, unlocked: [] });
    expect(earnXp(progress, { strokes: 115, won: true })).toEqual({
      gained: 165,
      now: { level: 2, earned: 110, needed: 430 },
      leveledUp: true,
      unlocked: ['freeze'],
    });
    expect(openProgress(storage).xp).toBe(330);
  });

  it('另一個分頁得到的經驗值會加總，但升級與解鎖只算這一次的', () => {
    const storage = memory();
    const [progress, other] = [openProgress(storage), openProgress(storage)];
    other.addXp(300);
    expect(earnXp(progress, { strokes: 0, won: false })).toEqual({
      gained: 20,
      now: { level: 2, earned: 100, needed: 430 },
      leveledUp: false,
      unlocked: [],
    });
  });

  it('沒有新解鎖的升級也算升級', () => {
    const progress = openProgress(memory('{"version":1,"cleared":[],"xp":2099}'));
    expect(earnXp(progress, { strokes: 1, won: false })).toMatchObject({ leveledUp: true, unlocked: [] });
  });
});

it('從頭依序過關時，第 2 關解鎖冰凍，第一個場景結束前後解鎖自動終聲，第二個場景內解鎖暴擊', () => {
  const progress = openProgress(memory());
  const reached: number[] = [];
  const play = (strokes: number) => {
    earnXp(progress, { strokes, won: true });
    reached.push(playerLevel(progress.xp).level);
  };
  for (const { levels, boss, timeScale } of SCENES.slice(0, 2)) {
    for (const content of levels) {
      const random = seededRandom(1);
      const fresh = drawEntries(content, () => false, random);
      const review = reviewEntries(content.id, (entry) => !content.entries.includes(entry));
      const waves = planLevel({ fresh, review, waves: 3, random });
      const { level } = simulate(waves, configFor('normal', timeScale), { secondsPerKey: 1.5 });
      expect(level.status).toBe('won');
      play(level.strokes);
    }
    play(createBattle(boss.turns, configFor('normal')).maxStamina);
  }
  const gamesTo = (level: number) => reached.findIndex((l) => l >= level) + 1;
  expect(gamesTo(2)).toBe(2);
  expect(gamesTo(3)).toBeGreaterThanOrEqual(4);
  expect(gamesTo(3)).toBeLessThanOrEqual(6);
  expect(gamesTo(4)).toBeGreaterThan(6);
});
