import { describe, expect, it } from 'vitest';
import { strokeFor } from '../hangul/layout';
import { startTyping } from '../typing/session';
import type { Stage } from '../progress/mastery';
import { choosePowerUp, createLevel, isFlawless, lockedEntry, releaseLock, REVEAL_SECONDS, setStage, strike, tick, type Level, type LevelConfig } from './level';
import { splitWaves } from './simulation';
import { drawOffers, STARTER_POWER_UPS, type PowerUp } from './power-ups';

const CONFIG: LevelConfig = { hearts: 3, lanes: 4, spawnBase: 1, spawnPerStroke: 0, fallBase: 10, fallPerStroke: 0, waves: [], timeScale: 1, restartOnMiss: false };
const entry = (korean: string) => ({ korean, meaning: korean });
const level = (...waves: string[][]) => createLevel(waves.map((w) => w.map(entry)), CONFIG);
const withPower = (l: Level, kind: PowerUp, count = 1): Level => ({
  ...l,
  powerUps: { ...l.powerUps, [kind]: count },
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
  /** 抽很多次，收集所有出現過的選項；每次都要是三個不重複的。 */
  const offered = (l: Level) => {
    const seen = new Set<PowerUp>();
    for (let seed = 0; seed < 300; seed++) {
      const { offers } = typeWord({ ...l, seed }, l.falling[0]!.entry.korean).level;
      expect(new Set(offers).size).toBe(3);
      offers.forEach((kind) => seen.add(kind));
    }
    return seen;
  };
  const EVERY: PowerUp[] = [...STARTER_POWER_UPS, 'freeze', 'autoFinal', 'crit'];
  /** 只有兩個短詞條的關卡；下一波的詞條在 stage 階段。 */
  const start = (available: readonly PowerUp[], stage: Stage = 1) => {
    const [water, bread] = [entry('물'), entry('빵')];
    return tick(createLevel([[water], [bread]], CONFIG, 1, new Map([[bread, stage]]), available), 0.1).level;
  };

  it('愛心全滿時沒有回血，缺愛心時才會出現', () => {
    expect(offered(start(STARTER_POWER_UPS))).toEqual(new Set(['slow', 'chain', 'shield', 'comboBonus']));
    expect(offered({ ...start(STARTER_POWER_UPS), hearts: 1 })).toEqual(new Set(STARTER_POWER_UPS));
  });

  it('只出現已解鎖的強化', () => {
    expect(offered(start([...STARTER_POWER_UPS, 'freeze']))).toContain('freeze');
    expect(offered(start([...STARTER_POWER_UPS, 'freeze']))).not.toContain('autoFinal');
  });

  it('之後還有第 3 提示階段的詞條時才會出現暴擊', () => {
    expect(offered(start(EVERY, 2))).not.toContain('crit');
    expect(offered(start(EVERY, 3))).toContain('crit');
  });

  it('自動終聲與暴擊已經有了就不再出現，仍有三個可選', () => {
    const seen = offered(withPower(withPower(start(EVERY, 3), 'autoFinal'), 'crit'));
    expect(seen).not.toContain('crit');
    expect(offered(withPower(start(EVERY, 3), 'autoFinal'))).not.toContain('autoFinal');
    expect(offered(withPower(start(EVERY, 3), 'freeze'))).toContain('freeze');
  });

  it('波次最後一個詞條改變提示階段時，暴擊依改變後的階段決定', () => {
    const water = entry('물');
    const kinds = (from: Stage, to: Stage) => {
      const seen = new Set<PowerUp>();
      for (let seed = 0; seed < 300; seed++) {
        const l = tick(createLevel([[water], [water]], CONFIG, seed, new Map([[water, from]]), EVERY), 0.1).level;
        const after = setStage(typeWord(l, '물').level, water, to);
        expect(new Set(after.offers).size).toBe(3);
        after.offers.forEach((kind) => seen.add(kind));
      }
      return seen;
    };
    expect(kinds(2, 3)).toContain('crit');
    expect(kinds(3, 2)).not.toContain('crit');
  });

  it('同一個種子得到同樣的選項，連續抽則會變', () => {
    expect(drawOffers(7, STARTER_POWER_UPS)).toEqual(drawOffers(7, STARTER_POWER_UPS));
    expect(drawOffers(7, STARTER_POWER_UPS).seed).not.toBe(7);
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

/** 依序按字母，收集所有事件。 */
const press = (start: Level, symbols: string) => {
  let current = start;
  const events = [...symbols].flatMap((symbol) => {
    const outcome = strike(current, strokeFor(symbol));
    current = outcome.level;
    return outcome.events;
  });
  return { level: current, events, kinds: events.map((e) => e.kind) };
};

describe('冰凍', () => {
  const at = (combo: number, count = 1) => withPower({ ...run(level(['도시락', '물', '빵', '껌']), 1), combo }, 'freeze', count);
  /** 打一鍵後，詞條停住幾秒。 */
  const frozenSeconds = (start: Level) => {
    let l = press(start, 'ㄷ').level;
    const { y } = l.falling[0]!;
    let seconds = 0;
    for (; l.falling[0]!.y === y; seconds += 0.25) l = tick(l, 0.25).level;
    return seconds - 0.25;
  };

  it('每 15 連擊停住 2 秒，再次取得時停得更久', () => {
    expect(frozenSeconds(at(14))).toBeCloseTo(2);
    expect(frozenSeconds(at(29))).toBeCloseTo(2);
    expect(frozenSeconds(at(13))).toBeCloseTo(0);
    expect(frozenSeconds(at(14, 0))).toBeCloseTo(0);
    expect(frozenSeconds(at(14, 2))).toBeCloseTo(3);
  });

  it('觸發時告知停住幾秒', () => {
    expect(press(at(14), 'ㄷ').events).toMatchObject([{ kind: 'hit' }, { kind: 'frozen', seconds: 2 }]);
  });

  it('停住期間不會出現新的詞條，但仍可打字；清空畫面則馬上補上', () => {
    const l = press(at(14), 'ㄷ').level;
    const count = l.falling.length;
    expect(run(l, 1.5).falling).toHaveLength(count);
    expect(press(run(l, 1), 'ㅗ').kinds).toEqual(['hit']);

    const cleared = press(withPower({ ...tick(level(['물', '빵']), 0.1).level, combo: 12 }, 'freeze'), 'ㅁㅜㄹ');
    expect(cleared.kinds).toEqual(['hit', 'hit', 'cleared', 'frozen']);
    const next = tick(cleared.level, 0.1).level;
    expect(words(next)).toEqual(['빵']);
    expect(run(next, 1).falling[0]!.y).toBe(0);
  });

  it('一次推進的時間超過剩下的冰凍時，多出來的照常落下', () => {
    const l = press(at(14), 'ㄷ').level;
    const y = (after: Level) => after.falling[0]!.y - l.falling[0]!.y;
    expect(y(tick(l, 3).level)).toBeCloseTo(y(tick({ ...l, frozen: 0 }, 1).level));
  });

  it('停住的時間不算進第 3 提示階段的停頓', () => {
    const water = entry('물');
    const l = tick(createLevel([[water]], { ...CONFIG, fallBase: 60 }, 1, new Map([[water, 3]])), 0.1).level;
    const frozen = press(withPower({ ...l, combo: 14 }, 'freeze'), 'ㅁ').level;
    expect(run(frozen, REVEAL_SECONDS + 1.5).falling[0]!.revealed).toBe(false);
    expect(run(frozen, REVEAL_SECONDS + 2.5).falling[0]!.revealed).toBe(true);
  });

  it('波次結束時不觸發，也不會帶到下一波', () => {
    const last = press(withPower({ ...tick(level(['물'], ['빵']), 0.1).level, combo: 12 }, 'freeze'), 'ㅁㅜㄹ');
    expect(last.kinds).toEqual(['hit', 'hit', 'cleared']);
    const mid = press(withPower({ ...tick(level(['물'], ['빵']), 0.1).level, combo: 13 }, 'freeze'), 'ㅁㅜㄹ').level;
    expect(choosePowerUp(mid, mid.offers[0]!).frozen).toBe(0);
  });
});

describe('自動終聲', () => {
  const auto = (...list: string[]) => withPower(run(level(list), list.length), 'autoFinal');
  const cleared = (l: Level, symbols: string) => press(l, symbols).events.flatMap((e) => (e.kind === 'cleared' ? [e.item] : []));

  it('打完中聲就填入終聲，最後一個音節會直接完成詞條', () => {
    expect(press(auto('물'), 'ㅁㅜ')).toMatchObject({ kinds: ['hit', 'cleared'], level: { cleared: 1, combo: 2, lockedId: null } });
    expect(press(auto('우산'), 'ㅇㅜㅅㅏ').kinds.at(-1)).toBe('cleared');
  });

  it('複合終聲一次填完，複合母音要打完才填', () => {
    expect(press(auto('값'), 'ㄱㅏ').kinds).toEqual(['hit', 'cleared']);
    expect(press(auto('닭고기'), 'ㄷㅏㄱㅗㄱㅣ').kinds.at(-1)).toBe('cleared');
    expect(press(auto('원'), 'ㅇㅜ').kinds).toEqual(['hit', 'hit']);
    expect(press(auto('원'), 'ㅇㅜㅓ').kinds.at(-1)).toBe('cleared');
  });

  it('靠它完成的不算一鍵不錯；沒有終聲的詞條照常計算', () => {
    expect(cleared(auto('물'), 'ㅁㅜ').map(isFlawless)).toEqual([false]);
    expect(cleared(auto('우유'), 'ㅇㅜㅇㅠ').map(isFlawless)).toEqual([true]);
    expect(cleared(withPower(auto('물'), 'autoFinal', 0), 'ㅁㅜㄹ').map(isFlawless)).toEqual([true]);
  });

  it('習慣性地自己再打一次終聲時不算打錯，每個字母只放過一次', () => {
    const typed = press(auto('닭고기'), 'ㄷㅏㄹㄱㄱㅗㄱㅣ');
    expect(typed.kinds).toEqual(['hit', 'hit', 'hit', 'hit', 'hit', 'cleared']);
    expect(typed.level).toMatchObject({ mistakes: 0, combo: 6 });
    expect(press(auto('물', '빵'), 'ㅁㅜㄹ')).toMatchObject({ kinds: ['hit', 'cleared'], level: { mistakes: 0, lockedId: null } });
    expect(press(auto('물', '빵'), 'ㅁㅜㄹㄹ').kinds.at(-1)).toBe('miss');
    expect(press(auto('김밥'), 'ㄱㅣㅂㅁ').kinds.at(-1)).toBe('miss');
  });

  it('剛打完詞條時補打的終聲，不會鎖定剛好以它開頭的詞條', () => {
    const typed = press(auto('물', '라면'), 'ㅁㅜㄹ');
    expect(typed).toMatchObject({ kinds: ['hit', 'cleared'], level: { lockedId: null, mistakes: 0, combo: 2 } });
    expect(press(typed.level, 'ㄹ').kinds).toEqual(['hit']);
    expect(press(auto('값', '버스'), 'ㄱㅏㅂㅅ').kinds).toEqual(['hit', 'cleared']);
  });

  it('只在剛打完的約 0.6 秒內吞掉，之後照常鎖定；冰凍中也照樣計時', () => {
    const done = press(auto('물', '라면'), 'ㅁㅜ').level;
    expect(press(tick(done, 0.5).level, 'ㄹ').kinds).toEqual([]);
    expect(press(tick(done, 0.7).level, 'ㄹ').kinds).toEqual(['hit']);
    expect(press(tick({ ...done, frozen: 5 }, 0.7).level, 'ㄹ').kinds).toEqual(['hit']);
  });

  it('剛打完時按其他字母，馬上就能鎖定下一個詞條', () => {
    expect(press(auto('물', '빵'), 'ㅁㅜㅃ').kinds.at(-1)).toBe('hit');
    expect(press(auto('나무', '라면'), 'ㄴㅏㅁㅜㄹ').kinds.at(-1)).toBe('hit');
  });

  it('地獄打錯從頭重打時，終聲會再次填入', () => {
    const l = auto('김밥');
    const hell: Level = { ...l, config: { ...l.config, restartOnMiss: true } };
    const missed = press(hell, 'ㄱㅣㅂㅋ');
    expect(missed.events.at(-1)).toMatchObject({ kind: 'miss', restarted: true });
    expect(lockedEntry(missed.level)!.typing.done).toBe(0);
    expect(press(missed.level, 'ㄱㅣㅂㅏ').kinds.at(-1)).toBe('cleared');
  });

  it('放棄鎖定後可以重新打', () => {
    const released = releaseLock(press(auto('김밥'), 'ㄱㅣ').level);
    expect(press(released, 'ㅁ').kinds).toEqual(['miss']);
    expect(press(released, 'ㄱㅣㅂㅏ').kinds.at(-1)).toBe('cleared');
  });

  it('第 3 提示階段沒看到韓文時仍得兩倍分', () => {
    const water = entry('물');
    const l = tick(createLevel([[water]], CONFIG, 1, new Map([[water, 3]])), 0.1).level;
    expect(press(withPower(l, 'autoFinal'), 'ㅁㅜ').level.score).toBe((30 + 2) * 2);
  });
});

describe('暴擊', () => {
  const crit = (stage: Stage) => {
    // 第 3 階段的詞條之後會隔較久才出現下一個，因此排在最後。
    const entries = ['빵', '껌', '물'].map(entry);
    return withPower(run(createLevel([entries], CONFIG, 1, new Map([[entries[2]!, stage]])), 2.5), 'crit');
  };

  it('完成第 3 提示階段的詞條時清除全場，並與玩家打完的分開計算', () => {
    const { level: after, events } = press(crit(3), 'ㅁㅜㄹ');
    expect(crit(3).falling).toHaveLength(3);
    expect(events.slice(-3)).toMatchObject([{ kind: 'cleared' }, { kind: 'blasted', by: 'crit' }, { kind: 'blasted', by: 'crit' }]);
    expect(after).toMatchObject({ cleared: 1, blasted: 2, falling: [], status: 'won' });
  });

  it('其他階段或沒有暴擊時不會清除', () => {
    expect(press(crit(2), 'ㅁㅜㄹ').level.falling).toHaveLength(2);
    expect(press(withPower(crit(3), 'crit', 0), 'ㅁㅜㄹ').level.falling).toHaveLength(2);
  });

  it('同時有連鎖爆炸時，每個詞條只消除一次', () => {
    const [lunch, water] = [entry('도시락'), entry('물')];
    const l = run(createLevel([[water, lunch]], CONFIG, 1, new Map([[lunch, 3]])), 1.5);
    const { events } = press(withPower(withPower(l, 'chain'), 'crit'), 'ㄷㅗㅅㅣㄹㅏㄱ');
    expect(events.filter((e) => e.kind === 'blasted')).toHaveLength(1);
  });
});

it('消除的總鍵數包含自動消除的詞條，不含落地的', () => {
  const l = withPower(run(level(['도시락', '물', '빵']), 3), 'chain', 2);
  expect(typeWord(l, '도시락').level.strokes).toBe(7 + 3 + 3);
  expect(run(tick(level(['물']), 0.1).level, 12).strokes).toBe(0);
});
