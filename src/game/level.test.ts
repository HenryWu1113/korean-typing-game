import { describe, expect, it } from 'vitest';
import { createLevel, lockedEntry, releaseLock, strike, tick, type Level, type LevelConfig } from './level';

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
