import { describe, expect, it } from 'vitest';
import { strokeFor } from '../hangul/layout';
import { expectedSymbol } from '../typing/session';
import { DIFFICULTIES } from '../game/difficulty';
import { createBattle, strike, tick, type BossBattle, type BossEvent } from './battle';

const line = (korean: string) => ({ korean, meaning: korean });
/** 네 是 2 鍵，우유 是 4 鍵。 */
const TURNS = [
  { line: line('봉투 필요하세요?'), reply: { korean: '네', meaning: '好' } },
  { line: line('뭐 드릴까요?'), reply: { korean: '우유', meaning: '牛奶' } },
];
const { normal, easy, hell } = DIFFICULTIES;

const start = (config = normal.config) => createBattle(TURNS, config);

/** 以 0.1 秒為單位推進，直到條件成立。 */
function waitUntil(battle: BossBattle, done: (battle: BossBattle) => boolean) {
  const events: BossEvent[] = [];
  let seconds = 0;
  while (!done(battle)) {
    const outcome = tick(battle, 0.1);
    battle = outcome.battle;
    events.push(...outcome.events);
    seconds += 0.1;
    if (seconds > 600) throw new Error('等不到指定的狀態');
  }
  return { battle, events, seconds };
}
const answering = (battle: BossBattle) => waitUntil(battle, (b) => b.phase === 'answering').battle;
const timeOut = (battle: BossBattle) => waitUntil(battle, (b) => b.phase === 'timedOut' || b.phase === 'lost');

function type(battle: BossBattle, symbols: string) {
  const events: BossEvent[] = [];
  for (const symbol of symbols) {
    const outcome = strike(battle, strokeFor(symbol));
    battle = outcome.battle;
    events.push(...outcome.events);
  }
  return { battle, events };
}

describe('倒數', () => {
  it('對方說話時還不倒數，說完才開始', () => {
    const { battle, seconds } = waitUntil(start(), (b) => b.phase === 'answering');
    expect(seconds).toBeGreaterThan(1);
    expect(battle.timeLeft).toBe(battle.timeLimit);
    expect(tick(battle, 1).battle.timeLeft).toBeCloseTo(battle.timeLimit - 1);
  });

  it('對方還在說話時就可以先打', () => {
    expect(type(start(), 'ㄴㅔ').battle.phase).toBe('replied');
  });

  it('按鍵越多時限越長，並依難度縮放', () => {
    const second = waitUntil(type(start(), 'ㄴㅔ').battle, (b) => b.turn === 1).battle;
    expect(second.timeLimit).toBeGreaterThan(start().timeLimit);
    expect(start(easy.config).timeLimit).toBeGreaterThan(start().timeLimit);
    expect(start(hell.config).timeLimit).toBeLessThan(start().timeLimit);
  });
});

describe('打完回應', () => {
  it('依按鍵數減少耐力，稍停後對方說下一句', () => {
    const first = start();
    expect(first).toMatchObject({ stamina: 6, maxStamina: 6 });
    const { battle, events } = type(first, 'ㄴㅔ');
    expect(battle).toMatchObject({ phase: 'replied', turn: 0, stamina: 4 });
    expect(events.map((e) => e.kind)).toEqual(['hit', 'replied']);
    expect(events[1]).toMatchObject({ damage: 2 });

    const next = waitUntil(battle, (b) => b.phase === 'speaking');
    expect(next.battle.turn).toBe(1);
    expect(expectedSymbol(next.battle.typing)).toBe('ㅇ');
    expect(next.events.map((e) => e.kind)).toEqual(['spoke']);
  });

  it('稍停時按鍵不算打錯', () => {
    const { battle } = type(start(), 'ㄴㅔ');
    expect(strike(battle, strokeFor('ㅁ'))).toEqual({ battle, events: [] });
  });

  it('耐力歸零立刻過關，之後不再變化', () => {
    const second = waitUntil(type(start(), 'ㄴㅔ').battle, (b) => b.turn === 1).battle;
    const { battle } = type(second, 'ㅇㅜㅇㅠ');
    expect(battle).toMatchObject({ phase: 'won', stamina: 0, combo: 6, hearts: 5 });
    expect(tick(battle, 100)).toEqual({ battle, events: [] });
    expect(strike(battle, strokeFor('ㅁ'))).toEqual({ battle, events: [] });
  });
});

describe('超時', () => {
  it('失去一顆愛心並保留打到哪裡，稍停後從頭重試同一句', () => {
    const typed = type(answering(start()), 'ㄴ').battle;
    const { battle, events } = timeOut(typed);
    expect(battle).toMatchObject({ phase: 'timedOut', turn: 0, hearts: 4, stamina: 6 });
    expect(battle.typing.done).toBe(1);
    expect(battle.missed).toEqual([TURNS[0]!.reply]);
    expect(events.map((e) => e.kind)).toEqual(['timedOut']);

    const retry = waitUntil(battle, (b) => b.phase === 'speaking').battle;
    expect(retry).toMatchObject({ turn: 0, timeLeft: retry.timeLimit });
    expect(retry.typing.done).toBe(0);
  });

  it('愛心歸零即失敗', () => {
    let battle = start(hell.config);
    for (const hearts of [2, 1]) {
      battle = timeOut(battle).battle;
      expect(battle).toMatchObject({ phase: 'timedOut', hearts });
      battle = answering(battle);
    }
    expect(timeOut(battle).battle).toMatchObject({ phase: 'lost', hearts: 0 });
  });
});

describe('打錯', () => {
  it('普通難度中斷連擊，但保留已打的部分', () => {
    const { battle, events } = type(start(), 'ㄴㅁ');
    expect(battle).toMatchObject({ combo: 0, bestCombo: 1, mistakes: 1, hearts: 5 });
    expect(battle.typing.done).toBe(1);
    expect(events.at(-1)).toEqual({ kind: 'miss', pressed: 'ㅁ', expected: 'ㅔ', restarted: false });
  });

  it('地獄難度還要從頭打', () => {
    const { battle, events } = type(start(hell.config), 'ㄴㅁ');
    expect(battle.typing.done).toBe(0);
    expect(events.at(-1)).toMatchObject({ restarted: true });
  });
});
