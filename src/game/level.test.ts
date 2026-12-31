import { describe, expect, it } from 'vitest';
import type { Stage } from '../progress/mastery';
import { createLevel, isFlawless, isKoreanHidden, lockedEntry, releaseLock, REVEAL_SECONDS, setStage, strike, tick, type Level, type LevelConfig, type LevelEvent } from './level';

const CONFIG: LevelConfig = { hearts: 2, lanes: 4, spawnBase: 1, spawnPerStroke: 0, fallBase: 10, fallPerStroke: 0, waves: [], timeScale: 1, restartOnMiss: false };
const levelWith = (config: Partial<LevelConfig>, ...words: string[]) =>
  createLevel([words.map((korean) => ({ korean, meaning: korean }))], { ...CONFIG, ...config });
const level = (...words: string[]) => levelWith({}, ...words);

const run = (start: Level, seconds: number, step = 0.5) => {
  let current = start;
  for (let t = 0; t < seconds; t += step) current = tick(current, step).level;
  return current;
};
const type = (start: Level, keys: string) =>
  [...keys].reduce(
    (l, k) => strike(l, { code: `Key${k.toUpperCase()}`, shift: k !== k.toLowerCase() }).level,
    start,
  );
const words = (l: Level) => l.falling.map((f) => f.entry.korean);

describe('出現', () => {
  it('依間隔出現，畫面清空時立刻補上', () => {
    let l = tick(level('물', '빵', '껌'), 0.1).level;
    expect(words(l)).toEqual(['물']);
    l = tick(l, 0.5).level;
    expect(words(l)).toEqual(['물']);
    l = tick(type(l, 'anf'), 0.1).level;
    expect(words(l)).toEqual(['빵']);
  });

  it('優先挑開頭不同的詞條，沒有選擇時仍會出現', () => {
    const l = run(level('우유', '우산', '물'), 1.5);
    expect(words(l)).toEqual(['우유', '물']);
    expect(words(run(l, 1))).toEqual(['우유', '물', '우산']);
  });

  it('同時落下的詞條分散在不同道', () => {
    const l = run(level('물', '빵', '껌', '차'), 4);
    expect(new Set(l.falling.map((f) => f.lane)).size).toBe(4);
  });
});

describe('鎖定', () => {
  it('第一個字母鎖定相符且最接近地面的詞條', () => {
    const l = type(run(level('우유', '우산'), 2), 'd');
    expect(lockedEntry(l)?.entry.korean).toBe('우유');
  });

  it('鎖定後只輸入該詞條，不會跳到別的', () => {
    const l = type(run(level('물', '빵'), 2), 'aQ');
    expect(lockedEntry(l)?.entry.korean).toBe('물');
    expect(l.mistakes).toBe(1);
  });

  it('放棄鎖定後進度歸零，可改打別的', () => {
    const l = releaseLock(type(run(level('물', '빵'), 2), 'an'));
    expect(l.lockedId).toBeNull();
    expect(l.falling.every((f) => f.typing.done === 0)).toBe(true);
    expect(lockedEntry(type(l, 'Q'))?.entry.korean).toBe('빵');
  });

  it('鎖定的詞條落地時解除，可立刻打下一個', () => {
    let l = type(run(level('물', '빵'), 2), 'a');
    while (words(l).includes('물')) l = tick(l, 0.5).level;
    expect(l.lockedId).toBeNull();
    expect(lockedEntry(type(l, 'Q'))?.entry.korean).toBe('빵');
  });
});

describe('連擊與分數', () => {
  it('打對累計，打錯只中斷連擊', () => {
    const l = type(run(level('물', '빵'), 1), 'an');
    expect(l.combo).toBe(2);
    const missed = type(l, 'k');
    expect(missed).toMatchObject({ combo: 0, bestCombo: 2, mistakes: 1, hearts: 2 });
    expect(lockedEntry(missed)?.typing.done).toBe(2);
  });

  it('沒有相符詞條時算打錯，但不鎖定', () => {
    const l = type(run(level('물'), 1), 'k');
    expect(l).toMatchObject({ mistakes: 1, lockedId: null });
  });

  it('打完才得分，落地不得分也不中斷連擊', () => {
    let l = type(run(level('물', '빵'), 1.5), 'anf');
    expect(l).toMatchObject({ cleared: 1, score: 33, combo: 3 });
    l = run(l, 12);
    expect(l).toMatchObject({ score: 33, combo: 3, hearts: 1 });
  });
});

describe('打錯須從頭重打', () => {
  const strict = (...words: string[]) => levelWith({ restartOnMiss: true }, ...words);

  it('該詞條的輸入歸零、連擊中斷，但維持鎖定且不扣愛心', () => {
    const l = type(run(strict('물', '빵'), 2), 'anQ');
    expect(l).toMatchObject({ combo: 0, mistakes: 1, hearts: 2 });
    expect(lockedEntry(l)).toMatchObject({ entry: { korean: '물' }, typing: { done: 0 } });
    expect(type(l, 'f').cleared).toBe(0);
    expect(type(l, 'anf')).toMatchObject({ cleared: 1, combo: 3 });
  });

  it('只有真的失去進度時才說要從頭打', () => {
    const wrong = { code: 'KeyK', shift: false };
    const spawned = run(strict('물', '빵'), 2);
    expect(strike(spawned, wrong).events).toMatchObject([{ kind: 'miss', restarted: false }]);
    const typed = strike(type(spawned, 'an'), wrong);
    expect(typed.events).toMatchObject([{ kind: 'miss', expected: 'ㄹ', restarted: true }]);
    expect(strike(typed.level, wrong).events).toMatchObject([{ kind: 'miss', expected: 'ㅁ', restarted: false }]);
    expect(strike(type(run(level('물'), 1), 'an'), wrong).events).toMatchObject([{ restarted: false }]);
  });

  it('沒有鎖定時打錯，不影響任何詞條', () => {
    const l = run(strict('물', '빵'), 2);
    expect(type(l, 'k').falling).toEqual(l.falling);
  });
});

describe('時間倍數', () => {
  it('同時放慢或加快落下與出現的間隔', () => {
    const at = (timeScale: number) => run(levelWith({ timeScale }, '물', '빵', '껌', '차'), 4);
    expect(at(2).falling[0]!.y).toBeCloseTo(at(1).falling[0]!.y / 2);
    expect(at(0.5).falling[0]!.y).toBeCloseTo(at(1).falling[0]!.y * 2);
    expect([2, 1].map((scale) => at(scale).falling.length)).toEqual([2, 4]);
  });
});

describe('結束', () => {
  it('所有詞條處理完即過關，漏掉的會記錄下來', () => {
    const l = type(run(level('물'), 1), 'anf');
    expect(l.status).toBe('won');
    const leaked = run(level('물'), 12);
    expect(leaked).toMatchObject({ status: 'won', hearts: 1 });
    expect(leaked.landed.map((e) => e.korean)).toEqual(['물']);
  });

  it('愛心歸零即失敗，之後不再變動', () => {
    const l = run(level('물', '빵', '껌'), 15);
    expect(l).toMatchObject({ status: 'lost', hearts: 0 });
    expect(tick(l, 5).level).toBe(l);
    expect(type(l, 'R')).toBe(l);
  });

  it('最後一個詞條落地使愛心歸零時算失敗', () => {
    expect(run(level('물', '빵'), 15).status).toBe('lost');
  });
});

describe('長句', () => {
  const pace = { ...CONFIG, waves: [{ minFalling: 2, fallScale: 1 }], spawnBase: 8 };
  const start = (...texts: string[]) => createLevel([texts.map((korean) => ({ korean, meaning: korean }))], pace);

  it('按鍵數多的句子落得更慢，單字不受影響', () => {
    const height = (text: string) => run(start(text), 5).falling[0]!.y;
    expect(height('삼각김밥')).toBeCloseTo(height('물'));
    expect(height('이거 데워 주세요')).toBeLessThan(height('물'));
  });

  it('長句在畫面上時不提早補上詞條，時間到了仍會出現', () => {
    expect(words(run(start('빵', '물'), 4))).toEqual(['빵', '물']);
    const l = run(start('이거 데워 주세요', '물'), 4);
    expect(words(l)).toEqual(['이거 데워 주세요']);
    expect(words(run(l, 6))).toEqual(['이거 데워 주세요', '물']);
  });
});

describe('一鍵不錯', () => {
  const finish = (l: Level, keys: string) => {
    const before = type(l, keys.slice(0, -1));
    const last = keys.at(-1)!;
    const { events } = strike(before, { code: `Key${last.toUpperCase()}`, shift: false });
    const cleared = events.find((e): e is Extract<LevelEvent, { kind: 'cleared' }> => e.kind === 'cleared');
    return isFlawless(cleared!.item);
  };
  const spawned = (config: Partial<LevelConfig> = {}) => run(levelWith(config, '물', '우유'), 2);

  it('從頭到尾沒打錯才算', () => {
    expect(finish(spawned(), 'anf')).toBe(true);
    expect(finish(spawned(), 'ankf')).toBe(false);
  });

  it('地獄從頭重打後打完也不算', () => {
    expect(finish(spawned({ restartOnMiss: true }), 'ankanf')).toBe(false);
  });

  it('放棄鎖定後重打不算，不論放棄前有沒有打錯', () => {
    expect(finish(releaseLock(type(spawned(), 'an')), 'anf')).toBe(false);
    expect(finish(releaseLock(type(spawned(), 'ak')), 'anf')).toBe(false);
  });

  it('只歸咎於該詞條，不影響別的詞條', () => {
    expect(finish(type(spawned(), 'akknf'), 'dndb')).toBe(true);
    expect(finish(releaseLock(type(spawned(), 'a')), 'dndb')).toBe(true);
  });

  it('沒有鎖定時按到不存在的開頭，不歸咎於任何詞條', () => {
    const { level: l, events } = strike(spawned(), { code: 'KeyK', shift: false });
    expect(events).toMatchObject([{ kind: 'miss', item: null }]);
    expect(finish(l, 'anf')).toBe(true);
  });

  it('打錯的事件帶有被打錯的詞條', () => {
    const { events } = strike(type(spawned(), 'a'), { code: 'KeyK', shift: false });
    expect(events).toMatchObject([{ kind: 'miss', item: { entry: { korean: '물' } } }]);
  });
});

describe('提示階段', () => {
  /** 各詞條的提示階段依序由 stages 指定。 */
  const staged = (stages: Stage[], ...words: string[]) => {
    const entries = words.map((korean) => ({ korean, meaning: korean }));
    return createLevel([entries], { ...CONFIG, fallBase: 40, waves: [{ minFalling: 2, fallScale: 1 }] }, 1, new Map(entries.map((e, i) => [e, stages[i]!])));
  };
  const hidden = (l: Level) => l.falling.filter(isKoreanHidden).map((f) => f.entry.korean);
  /** 每半秒推進一次，直到顯示韓文，回傳經過的秒數。 */
  const untilRevealed = (start: Level, korean: string) => {
    let l = start;
    for (let seconds = 0; seconds < 30; seconds += 0.5) {
      if (!hidden(l).includes(korean)) return seconds;
      l = tick(l, 0.5).level;
    }
    throw new Error('一直沒有顯示韓文');
  };

  it('只有第 3 階段看不到韓文', () => {
    expect(hidden(run(staged([1, 2, 3], '물', '빵', '콜라'), 2.5))).toEqual(['콜라']);
  });

  it('沒看到韓文就打完，得分加倍', () => {
    expect(type(run(staged([3], '물'), 1), 'anf').score).toBe(66);
    expect(type(run(staged([2], '물'), 1), 'anf').score).toBe(33);
  });

  it('打錯仍可加倍，只有顯示韓文才不加倍', () => {
    expect(type(run(staged([3], '물'), 1), 'aknf').score).toBe(64);
  });

  it('停頓幾秒後顯示韓文，該次不加倍也不算一鍵不錯', () => {
    let l = tick(staged([3], '물'), 0.1).level;
    let shown: LevelEvent[] = [];
    while (hidden(l).length > 0) ({ level: l, events: shown } = tick(l, 0.5));
    expect(shown).toMatchObject([{ kind: 'revealed', item: { entry: { korean: '물' }, revealed: true } }]);
    expect(isFlawless(l.falling[0]!)).toBe(false);
    expect(type(l, 'anf').score).toBe(33);
  });

  it('打對字母就重新計時；打錯不會，亂按的人也等得到提示', () => {
    const waited = run(staged([3], '물'), REVEAL_SECONDS - 1);
    expect(untilRevealed(type(waited, 'a'), '물')).toBeGreaterThanOrEqual(REVEAL_SECONDS - 0.5);
    expect(untilRevealed(type(waited, 'k'), '물')).toBeLessThanOrEqual(1.5);
  });

  it('只計算目前該打的詞條，等待中的不會被偷走時間', () => {
    let l = run(staged([1, 3], '우산', '물'), 2);
    // 先花很久慢慢打 우산，물 一直在旁邊等。
    for (const key of 'dntks') l = type(run(l, 1.5), key);
    expect(l.cleared).toBe(1);
    expect(hidden(l)).toEqual(['물']);
    expect(untilRevealed(l, '물')).toBeGreaterThanOrEqual(REVEAL_SECONDS - 0.5);
  });

  it('鎖定的詞條優先於最低的詞條計時', () => {
    const l = run(type(run(staged([3, 3], '물', '빵'), 2), 'Q'), REVEAL_SECONDS + 1);
    expect(hidden(l)).toEqual(['물']);
  });

  it('多給回想的時間，落得較慢；其他階段不變', () => {
    const at = (stage: Stage) => run(staged([stage, 1], '물', '빵'), 1).falling[0]!.y;
    expect(at(2)).toBe(at(1));
    expect(at(3)).toBeLessThan(at(1));
  });

  it('關卡中改變階段，之後再出現時才套用', () => {
    const water = { korean: '물', meaning: '水' };
    let l = tick(createLevel([[water], [water]], CONFIG, 1), 0.1).level;
    l = setStage(l, water, 3);
    expect(hidden(l)).toEqual([]);
    expect(l.queue.length + l.laterWaves.length).toBe(1);
    l = tick({ ...l, falling: [], queue: [water] }, 0.1).level;
    expect(hidden(l)).toEqual(['물']);
  });

  it('連鎖爆炸消除第 3 階段的詞條時不加倍', () => {
    const l = run(staged([1, 3], '도시락', '물'), 2);
    const boom = type({ ...l, powerUps: { ...l.powerUps, chain: 1 } }, 'ehtlfkr');
    expect(boom).toMatchObject({ blasted: 1, score: 77 + 30 });
  });
});
