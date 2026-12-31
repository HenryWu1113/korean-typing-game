import { describe, expect, it } from 'vitest';
import { strokeFor } from '../hangul/layout';
import { hintAfter, NO_HINT } from './hint';
import { createLevel, NORMAL, strike, tick, type Level } from './level';
import { message, type PlayHint } from './view';

/** 依序打字母並推進時間，像畫面一樣一路更新提示。 */
function play(waves: string[][]) {
  let level: Level = createLevel(waves.map((wave) => wave.map((korean) => ({ korean, meaning: korean }))), { ...NORMAL, waves: [{ minFalling: 2, fallScale: 1 }] });
  let hint: PlayHint = { ...NO_HINT, shiftHeld: false };
  const update = (outcome: ReturnType<typeof strike>, code: string | null) => {
    level = outcome.level;
    hint = hintAfter(hint, outcome, code);
  };
  return {
    wait(seconds: number) {
      for (let t = 0; t < seconds; t += 0.1) update(tick(level, 0.1), null);
    },
    type(symbols: string) {
      for (const symbol of symbols) update(strike(level, strokeFor(symbol)), strokeFor(symbol).code);
    },
    get level() {
      return level;
    },
    get hint() {
      return hint;
    },
  };
}

describe('打錯提示', () => {
  it('打錯後一直顯示，打對就清除', () => {
    const game = play([['물', '빵']]);
    game.wait(2);
    game.type('ㅁㅋ');
    game.wait(1);
    expect(game.hint).toMatchObject({ miss: { pressed: 'ㅋ', expected: 'ㅜ' }, wrongCode: strokeFor('ㅋ').code });
    game.type('ㅜ');
    expect(game.hint).toMatchObject(NO_HINT);
  });

  it('被打錯的詞條落地後清除，改為提示下一個詞條', () => {
    const game = play([['물', '빵']]);
    game.wait(2);
    game.type('ㅁㅋ');
    while (game.level.falling.some((f) => f.entry.korean === '물')) game.wait(0.1);
    expect(game.level).toMatchObject({ status: 'playing', falling: [{ entry: { korean: '빵' } }] });
    expect(game.hint).toMatchObject(NO_HINT);
    expect(message(game.level, game.hint)).toContain('ㅃ');
  });

  it('最後一個詞條落地而進入選強化時清除', () => {
    const game = play([['물'], ['빵']]);
    game.wait(0.1);
    game.type('ㅁㅋ');
    game.wait(30);
    expect(game.level.status).toBe('choosing');
    expect(game.hint).toMatchObject(NO_HINT);
  });

  it('其他詞條落地時，仍保留目前這個詞條的打錯提示', () => {
    const game = play([['물', '빵']]);
    game.wait(2);
    game.type('ㅃㅋ');
    while (game.level.falling.some((f) => f.entry.korean === '물')) game.wait(0.1);
    expect(game.hint.miss).toMatchObject({ item: { entry: { korean: '빵' } } });
  });

  it('沒有歸咎詞條的提示，不受詞條落地影響', () => {
    const game = play([['물', '빵']]);
    game.wait(2);
    game.type('ㅋ');
    while (game.level.falling.some((f) => f.entry.korean === '물')) game.wait(0.1);
    expect(game.hint.miss).toMatchObject({ item: null, pressed: 'ㅋ' });
  });
});
