import { describe, expect, it } from 'vitest';
import type { Stage } from '../progress/mastery';
import { SCENES } from '../content/scenes';
import { strokeFor, type Stroke } from '../hangul/layout';
import { expectedSymbol } from '../typing/session';
import { createLevel, lockedEntry, NORMAL, REVEAL_SECONDS, strike, tick, type Entry, type Level, type LevelEvent } from './level';
import { keys, message, words, type PlayHint } from './view';

const start = (stage: Stage, entries: Entry[], restartOnMiss = false) =>
  tick(createLevel([entries], { ...NORMAL, restartOnMiss }, 1, new Map(entries.map((e) => [e, stage]))), 0.1).level;

/** 按一鍵，並回傳畫面會拿到的提示狀態。 */
function hit(level: Level, stroke: Stroke) {
  const { level: next, events } = strike(level, stroke);
  const miss = events.find((e): e is Extract<LevelEvent, { kind: 'miss' }> => e.kind === 'miss') ?? null;
  return { level: next, hint: { miss, wrongCode: miss && stroke.code, shiftHeld: false } };
}
const IDLE: PlayHint = { miss: null, wrongCode: null, shiftHeld: false };
const screen = (level: Level, hint: PlayHint = IDLE) => ({
  words: words(level, hint.miss),
  message: message(level, hint),
  keys: keys(level, hint),
});
/** 畫面上出現的韓文與字母；口吻標示「해요體」不是答案，不算在內。 */
const korean = (html: string) => html.replaceAll('해요體', '').match(/[\u1100-\u11ff\u3130-\u318f\uac00-\ud7a3]/gu) ?? [];
const WATER: Entry = { korean: '물', meaning: '水' };
const BREAD: Entry = { korean: '빵', meaning: '麵包' };

describe('第 1、2 階段', () => {
  it('第 1 階段顯示韓文、中文與下一鍵', () => {
    const view = screen(start(1, [WATER]));
    expect(view.words).toContain('물');
    expect(view.words).toContain('水');
    expect(view.message).toContain('按 ㅁ');
    expect(view.keys).toContain(' next ');
  });

  it('第 2 階段仍顯示韓文，但不提示下一鍵，打錯時也不標示', () => {
    const l = start(2, [WATER]);
    for (const view of [screen(l), screen(hit(l, strokeFor('ㅁ')).level)]) {
      expect(view.words).toContain('물');
      expect(view.keys).not.toContain('next');
      expect(view.message).not.toMatch(/按 [ㄱ-ㅣ]/);
    }
    const missed = hit(hit(l, strokeFor('ㅁ')).level, strokeFor('ㅃ'));
    expect(screen(missed.level, missed.hint).keys).not.toContain('next');
  });

  it('同畫面有不同階段時，鍵盤依目前該打的詞條決定', () => {
    const entries = [WATER, BREAD];
    let l = createLevel([entries], { ...NORMAL, waves: [{ minFalling: 2, fallScale: 1 }] }, 1, new Map<Entry, Stage>([[WATER, 3], [BREAD, 1]]));
    for (let i = 0; i < 10; i++) l = tick(l, 0.2).level;
    expect(l.falling).toHaveLength(2);
    expect(screen(l).keys).not.toContain('next');
    expect(screen(hit(l, strokeFor('ㅃ')).level).keys).toContain('next');
    expect(screen(hit(l, strokeFor('ㅁ')).level).keys).not.toContain('next');
  });
});

describe('第 3 階段不洩漏答案', () => {
  const ALL = SCENES.flatMap((scene) => scene.levels).flatMap((level) => level.entries);

  it.each([false, true])('所有詞條從頭打到尾、每一鍵都先打錯一次（從頭重打：%s）', (restartOnMiss) => {
    for (const entry of ALL) {
      let l = start(3, [entry], restartOnMiss);
      expect(korean(screen(l).words + screen(l).message)).toEqual([]);
      const steps = l.falling[0]!.typing.steps.map((s) => s.symbol);
      for (let done = 0; done < steps.length - 1; done++) {
        l = hit(l, strokeFor(steps[done]!)).level;
        const typed = steps.slice(0, done + 1);
        const check = (level: Level, hint: PlayHint, allowed: string[]) => {
          const view = screen(level, hint);
          const shown = korean(view.words.replace(/<div class="composed">.*?<\/div>/g, ''));
          for (const jamo of shown) expect(allowed).toContain(jamo);
          for (const jamo of korean(view.message)) expect(jamo).toBe(hint.miss?.pressed);
          expect(view.keys).not.toContain('next');
          expect(view.words).not.toContain(entry.korean);
        };
        check(l, IDLE, typed);
        const expected = expectedSymbol(lockedEntry(l)!.typing)!;
        const missed = hit(l, strokeFor(expected === 'ㅁ' ? 'ㄴ' : 'ㅁ'));
        check(missed.level, missed.hint, typed);
      }
    }
  });

  it('不透露還差終聲或還有幾個字', () => {
    const typed = (word: string) => {
      let l = start(3, [{ korean: word, meaning: '？' }]);
      for (const symbol of ['ㅂ', 'ㅏ']) l = hit(l, strokeFor(symbol)).level;
      return screen(l);
    };
    expect(typed('밥')).toEqual(typed('바나나'));
    expect(typed('바, 나')).toEqual(typed('바나나'));
  });

  it('已打對的部分會顯示', () => {
    let l = start(3, [WATER]);
    for (const symbol of ['ㅁ', 'ㅜ']) l = hit(l, strokeFor(symbol)).level;
    expect(screen(l).words).toContain('무');
  });

  it('按到不存在的開頭時，不說出正確的字母', () => {
    const missed = hit(start(3, [WATER]), strokeFor('ㅏ'));
    expect(korean(screen(missed.level, missed.hint).message)).toEqual(['ㅏ']);
  });

  it('停頓後顯示韓文，但仍不提示下一鍵', () => {
    const l = tick(start(3, [WATER]), REVEAL_SECONDS).level;
    expect(screen(l).words).toContain('물');
    expect(screen(l).keys).not.toContain('next');
  });
});
