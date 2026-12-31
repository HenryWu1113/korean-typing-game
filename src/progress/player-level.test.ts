import { describe, expect, it } from 'vitest';
import { SCENES } from '../content/scenes';
import { createBattle } from '../boss/battle';
import { NORMAL } from '../game/level';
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
    expect(playerLevel(0)).toEqual({ level: 1, earned: 0, needed: 300 });
    expect(playerLevel(299)).toEqual({ level: 1, earned: 299, needed: 300 });
    expect(playerLevel(300)).toEqual({ level: 2, earned: 0, needed: 450 });
    expect(playerLevel(750)).toMatchObject({ level: 3, earned: 0 });
    expect(playerLevel(1500)).toMatchObject({ level: 4, earned: 0 });
  });

  it('全部解鎖後仍會繼續升級', () => {
    expect(playerLevel(1500 + 900 * 3 + 10)).toEqual({ level: 7, earned: 10, needed: 900 });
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
      now: { level: 2, earned: 30, needed: 450 },
      leveledUp: true,
      unlocked: ['freeze'],
    });
    expect(openProgress(storage).xp).toBe(330);
  });

  it('沒有新解鎖的升級也算升級', () => {
    const progress = openProgress(memory('{"version":1,"cleared":[],"xp":2399}'));
    expect(earnXp(progress, { strokes: 1, won: false })).toMatchObject({ leveledUp: true, unlocked: [] });
  });
});

it('從頭依序過關時，第 2 關就解鎖冰凍，打完第一個場景前解鎖自動終聲', () => {
  const scene = SCENES.find(({ boss }) => boss)!;
  const progress = openProgress(memory());
  const levels = scene.levels.map(({ entries }) => {
    const waves = planLevel({ fresh: entries, review: [], waves: 3, random: seededRandom(1) });
    const { level } = simulate(waves, NORMAL, { secondsPerKey: 1.5 });
    earnXp(progress, { strokes: level.strokes, won: level.status === 'won' });
    return playerLevel(progress.xp).level;
  });
  earnXp(progress, { strokes: createBattle(scene.boss!.turns, NORMAL).maxStamina, won: true });
  expect(levels.slice(0, 2)).toEqual([1, 2]);
  expect(playerLevel(progress.xp).level).toBe(3);
});
