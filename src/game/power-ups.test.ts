import { describe, expect, it } from 'vitest';
import { strokeFor } from '../hangul/layout';
import { startTyping } from '../typing/session';
import { choosePowerUp, createLevel, strike, tick, type Level, type LevelConfig } from './level';
import { splitWaves } from './simulation';
import { drawOffers, NO_POWER_UPS, type PowerUp } from './power-ups';

const CONFIG: LevelConfig = { hearts: 3, lanes: 4, spawnBase: 1, spawnPerStroke: 0, fallBase: 10, fallPerStroke: 0, waves: [], timeScale: 1, restartOnMiss: false };
const entry = (korean: string) => ({ korean, meaning: korean });
const level = (...waves: string[][]) => createLevel(waves.map((w) => w.map(entry)), CONFIG);
const withPower = (l: Level, kind: PowerUp, count = 1): Level => ({
  ...l,
  powerUps: { ...NO_POWER_UPS, [kind]: count },
});
const run = (start: Level, seconds: number) => {
  let current = start;
  for (let t = 0; t < seconds; t += 0.5) current = tick(current, 0.5).level;
  return current;
};
const typeWord = (start: Level, korean: string) => {
  let current = { level: start, events: [] } as ReturnType<typeof strike>;
  for (const { symbol } of startTyping(korean).steps) current = strike(current.level, strokeFor(symbol));
  return current;
};
const words = (l: Level) => l.falling.map((f) => f.entry.korean);
const choosing = () => typeWord(tick(level(['물'], ['빵'], ['껌']), 0.1).level, '물').level;

describe('波次', () => {
  it('平均分配，不遺漏詞條', () => {
    const entries = [...'가나다라마바사아'].map(entry);
    const waves = splitWaves(entries, 3);
    expect(waves.flat()).toEqual(entries);
    expect(waves.map((w) => w.length)).toEqual([3, 2, 3]);
  });

  it('清空一波後停下來等玩家選，選完才開始下一波', () => {
    const l = choosing();
    expect(l).toMatchObject({ status: 'choosing', wave: 1 });
    expect(tick(l, 5).level).toBe(l);
    expect(strike(l, strokeFor('ㅃ')).events).toEqual([]);

    const next = choosePowerUp(l, l.offers[0]!);
    expect(next).toMatchObject({ status: 'playing', wave: 2, offers: [] });
    expect(words(tick(next, 0.1).level)).toEqual(['빵']);
  });

  it('後面的波次會提早補上詞條，但不會同時冒出來', () => {
    const l = createLevel([['물'], ['빵', '껌', '차']].map((w) => w.map(entry)), { ...CONFIG, spawnBase: 99, waves: [{ minFalling: 1, fallScale: 1 }, { minFalling: 2, fallScale: 1 }] });
    const done = typeWord(tick(l, 0.1).level, '물').level;
    const second = tick(choosePowerUp(done, done.offers[0]!), 0.1).level;
    expect(second.falling).toHaveLength(1);
    expect(run(second, 1).falling).toHaveLength(1);
    expect(run(second, 2).falling).toHaveLength(2);
    expect(run(second, 6).falling).toHaveLength(2);
  });

  it('最後一個詞條落地也會結束該波；愛心歸零則直接失敗', () => {
    const l = tick(level(['물'], ['빵']), 0.1).level;
    expect(run(l, 11)).toMatchObject({ status: 'choosing', hearts: 2 });
    expect(run({ ...l, hearts: 1 }, 11).status).toBe('lost');
  });

  it('最後一波結束就過關，不再選強化', () => {
    let l = choosing();
    l = typeWord(tick(choosePowerUp(l, l.offers[0]!), 0.1).level, '빵').level;
    expect(l.status).toBe('choosing');
    l = typeWord(tick(choosePowerUp(l, l.offers[0]!), 0.1).level, '껌').level;
    expect(l).toMatchObject({ status: 'won', wave: 3 });
  });
});

describe('三選一', () => {
  it('永遠是三個不重複的；愛心全滿時沒有回血，缺愛心時才會出現', () => {
    const seen = new Set<PowerUp>();
    for (let seed = 0; seed < 500; seed++) {
      const full = drawOffers(seed, true).offers;
      const hurt = drawOffers(seed, false).offers;
      expect(new Set(full).size).toBe(3);
      expect(new Set(hurt).size).toBe(3);
      expect(full).not.toContain('heal');
      hurt.forEach((kind) => seen.add(kind));
    }
    expect(seen.size).toBe(5);
  });

  it('同一個種子得到同樣的選項，連續抽則會變', () => {
    expect(drawOffers(7, false)).toEqual(drawOffers(7, false));
    expect(drawOffers(7, false).seed).not.toBe(7);
  });

  it('不能選不在選項內的強化', () => {
    const l = choosing();
    expect(choosePowerUp(l, 'heal')).toBe(l);
  });

  it('重複取得會累加', () => {
    const l: Level = { ...withPower(choosing(), 'slow'), offers: ['slow'] };
    expect(choosePowerUp(l, 'slow').powerUps.slow).toBe(2);
  });
});

describe('效果', () => {
  it('慢動作讓詞條落得更慢，越多越慢', () => {
    const y = (count: number) => run(withPower(tick(level(['물']), 0.1).level, 'slow', count), 5).falling[0]!.y;
    expect(y(1)).toBeLessThan(y(0));
    expect(y(2)).toBeLessThan(y(1));
  });

  it('護盾抵擋一次落地後用掉，仍列入漏掉的詞條', () => {
    const first = tick(level(['물', '빵', '껌']), 0.1).level;
    const l = run(withPower(run(first, 3), 'shield'), 6);
    const { level: after, events } = tick(l, 1.2);
    expect(events).toContainEqual(expect.objectContaining({ kind: 'landed', blocked: true }));
    expect(after).toMatchObject({ hearts: 3, powerUps: { shield: 0 } });
    expect(after.landed).toHaveLength(1);
    expect(run(after, 1).hearts).toBe(2);
  });

  it('同時落地兩個時，一個護盾只擋一個', () => {
    const l = withPower(run(level(['물', '빵', '껌']), 2), 'shield');
    expect(tick(l, 20).level).toMatchObject({ hearts: 3 - (l.falling.length - 1), powerUps: { shield: 0 } });
  });

  it('回血恢復一顆，不超過上限', () => {
    const l: Level = { ...choosing(), offers: ['heal'] };
    expect(choosePowerUp({ ...l, hearts: 1 }, 'heal').hearts).toBe(2);
    expect(choosePowerUp(l, 'heal').hearts).toBe(3);
  });

  it('連鎖爆炸在打完長單字時消除最近的詞條，並與玩家打完的分開計算', () => {
    const l = withPower(run(level(['도시락', '물', '빵']), 3), 'chain');
    expect(l.falling).toHaveLength(3);
    const { level: after, events } = typeWord(l, '도시락');
    expect(events.map((e) => e.kind)).toEqual(['cleared', 'blasted']);
    expect(after).toMatchObject({ cleared: 1, blasted: 1 });
    expect(after.falling).toHaveLength(1);

    const from = l.falling[0]!;
    const distances = l.falling.slice(1).map((f) => Math.abs(f.lane - from.lane));
    const left = Math.abs(after.falling[0]!.lane - from.lane);
    expect(left).toBe(Math.max(...distances));
    expect(typeWord(withPower(l, 'chain', 2), '도시락').level.falling).toHaveLength(0);
  });

  it('短單字或沒有連鎖爆炸時不會消除別的', () => {
    const l = run(level(['도시락', '물', '빵']), 3);
    expect(typeWord(withPower(l, 'chain'), '물').level.falling).toHaveLength(2);
    expect(typeWord(l, '도시락').level.falling).toHaveLength(2);
  });

  it('連鎖爆炸清空該波時，正常進入選擇', () => {
    const l = withPower(run(level(['도시락', '물'], ['빵']), 2), 'chain');
    expect(typeWord(l, '도시락').level.status).toBe('choosing');
  });

  it('連擊加分依連擊數多給分數', () => {
    const l = tick(level(['물', '빵']), 0.1).level;
    const plain = typeWord({ ...l, combo: 20 }, '물').level.score;
    const boosted = (combo: number) => typeWord(withPower({ ...l, combo }, 'comboBonus'), '물').level.score;
    expect(boosted(20)).toBeGreaterThan(plain);
    expect(boosted(40) - boosted(20)).toBeGreaterThan(20);
  });
});
