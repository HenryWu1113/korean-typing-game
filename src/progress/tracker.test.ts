import { describe, expect, it } from 'vitest';
import { createLevel, releaseLock, strike, tick, type Entry, type Level, type LevelConfig, type Outcome } from '../game/level';
import type { Mastery } from './mastery';
import { NEW_MASTERY } from './mastery';
import { openProgress } from './store';
import { trackMastery, type StageChange } from './tracker';

const CONFIG: LevelConfig = { hearts: 2, lanes: 4, spawnBase: 1, spawnPerStroke: 0, fallBase: 10, fallPerStroke: 0, waves: [], timeScale: 1, restartOnMiss: false };
const WATER: Entry = { id: 'water', korean: '물', meaning: '水' };
const BREAD: Entry = { id: 'bread', korean: '빵', meaning: '麵包' };
const LUNCH: Entry = { id: 'lunch', korean: '도시락', meaning: '便當' };

/** 玩一關並把事件都交給熟練度紀錄。 */
function play(entries: Entry[], records: Record<string, Mastery> = {}, { levelId = 'a-1', today = '2027-01-04', config = CONFIG } = {}) {
  let text: string | null = null;
  const storage = () => ({ getItem: () => text, setItem: (_: string, value: string) => void (text = value) });
  const progress = openProgress(storage);
  for (const [id, record] of Object.entries(records)) progress.setMastery(id, record);
  const tracker = trackMastery(progress, levelId, () => today);
  const changes: StageChange[] = [];
  let level: Level = createLevel([entries], config, 1, tracker.stagesOf(entries));
  const apply = ({ level: next, events }: Outcome) => {
    level = next;
    for (const event of events) changes.push(...[tracker.record(event)].filter((c) => c !== null));
  };
  return {
    changes,
    /** 從儲存空間重新讀取，確認事件當下就已存檔。 */
    saved: (entry: Entry) => openProgress(storage).mastery[entry.id!],
    get level() {
      return level;
    },
    set level(next: Level) {
      level = next;
    },
    wait(seconds: number) {
      for (let t = 0; t < seconds; t += 0.5) apply(tick(level, 0.5));
    },
    type(keys: string) {
      for (const k of keys) apply(strike(level, { code: `Key${k.toUpperCase()}`, shift: k !== k.toLowerCase() }));
    },
  };
}

const nearly: Mastery = { ...NEW_MASTERY, progress: 1 };

describe('關卡事件與熟練度', () => {
  it('詞條一出現就記為遇過', () => {
    const game = play([WATER, BREAD]);
    game.wait(0.5);
    expect(game.saved(WATER)).toEqual(NEW_MASTERY);
    expect(game.saved(BREAD)).toBeUndefined();
  });

  it('一鍵不錯地完成便計次，累計到了就升階', () => {
    const game = play([WATER, BREAD], { water: nearly });
    game.wait(1);
    game.type('anf');
    expect(game.saved(WATER)).toMatchObject({ stage: 2, progress: 0 });
    expect(game.changes).toEqual([{ from: 1, to: 2 }]);
  });

  it('同一關卡同一天已計過就不再計', () => {
    const game = play([WATER], { water: { ...nearly, countedOn: '2027-01-04', countedLevels: ['a-1'] } });
    game.wait(1);
    game.type('anf');
    expect(game.saved(WATER)).toMatchObject({ stage: 1, progress: 1 });
  });

  it('打錯或放棄過就不計次；打錯在當下就記為常錯，同一次出現只記一次', () => {
    const game = play([WATER, BREAD], { water: nearly, bread: nearly });
    game.wait(2);
    game.type('akk');
    expect(game.saved(WATER)).toMatchObject({ trouble: 1 });
    game.type('nf');
    game.type('Q');
    game.level = releaseLock(game.level);
    game.type('Qkd');
    expect(game.level.cleared).toBe(2);
    expect(game.saved(WATER)).toMatchObject({ stage: 1, progress: 1, trouble: 1 });
    expect(game.saved(BREAD)).toMatchObject({ stage: 1, progress: 1, trouble: 0 });
  });

  it('打不存在的開頭不記在任何詞條上', () => {
    const game = play([WATER]);
    game.wait(1);
    game.type('kkk');
    expect(game.saved(WATER)).toEqual(NEW_MASTERY);
  });

  it('落地便退階，關卡失敗時仍保留', () => {
    const game = play([WATER], { water: { ...NEW_MASTERY, stage: 3 } }, { config: { ...CONFIG, hearts: 1 } });
    game.wait(20);
    expect(game.level.status).toBe('lost');
    expect(game.saved(WATER)).toMatchObject({ stage: 2 });
    expect(game.changes).toEqual([{ from: 3, to: 2 }]);
  });

  it('連鎖爆炸消除的不計次也不退階，打完的那個照常計次', () => {
    const game = play([LUNCH, WATER], { water: { ...nearly, stage: 2 }, lunch: nearly });
    game.wait(2);
    game.level = { ...game.level, powerUps: { ...game.level.powerUps, chain: 1 } };
    game.type('ehtlfkr');
    expect(game.level.blasted).toBe(1);
    expect(game.saved(WATER)).toEqual({ ...nearly, stage: 2 });
    expect(game.saved(LUNCH)).toMatchObject({ stage: 2 });
  });

  it('難度不影響計次與退階', () => {
    for (const config of [CONFIG, { ...CONFIG, hearts: 8, timeScale: 1.35 }, { ...CONFIG, timeScale: 0.7, restartOnMiss: true }]) {
      const game = play([WATER, BREAD], { water: nearly, bread: { ...NEW_MASTERY, stage: 3 } }, { config });
      game.wait(1.5);
      game.type('anf');
      game.wait(20);
      expect(game.saved(WATER)).toMatchObject({ stage: 2 });
      expect(game.saved(BREAD)).toMatchObject({ stage: 2 });
    }
  });

  it('靠自動終聲完成的不計次', () => {
    const game = play([WATER, BREAD], { water: nearly });
    game.level = { ...game.level, powerUps: { ...game.level.powerUps, autoFinal: 1 } };
    game.wait(1);
    game.type('an');
    expect(game.level.cleared).toBe(1);
    expect(game.saved(WATER)).toEqual(nearly);
  });

  it('被暴擊清除的詞條不計次，也不退階', () => {
    const recalled: Mastery = { ...NEW_MASTERY, stage: 3 };
    const waiting: Mastery = { ...NEW_MASTERY, stage: 2, progress: 1 };
    const game = play([WATER, BREAD], { water: recalled, bread: waiting });
    game.level = { ...game.level, powerUps: { ...game.level.powerUps, crit: 1 } };
    // 第 3 階段的水多給了回想時間，麵包要等久一點才出現；先打一鍵避免顯示韓文。
    game.wait(4);
    game.type('a');
    game.wait(3);
    expect(game.level.falling).toHaveLength(2);
    game.type('nf');
    expect(game.level).toMatchObject({ cleared: 1, blasted: 1 });
    expect(game.saved(BREAD)).toEqual(waiting);
    expect(game.changes).toEqual([]);
  });
});
