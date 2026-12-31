import { describe, expect, it } from 'vitest';
import { FINALS, INITIALS, MEDIALS, compose, decompose } from '../hangul/syllable';
import type { Stroke } from '../hangul/layout';
import { expectedSymbol, press, startTyping, viewChars, type TypingSession } from './session';

/** 以 QWERTY 位置表示按鍵，大寫代表按住 Shift。 */
const strokes = (keys: string): Stroke[] =>
  [...keys].map((k) =>
    k === ' ' ? { code: 'Space', shift: false } : { code: `Key${k.toUpperCase()}`, shift: k !== k.toLowerCase() },
  );

function type(text: string, keys: string) {
  let session: TypingSession = startTyping(text);
  const kinds: string[] = [];
  const shown = strokes(keys).map((stroke) => {
    const outcome = press(session, stroke);
    session = outcome.session;
    kinds.push(outcome.result.kind);
    return viewChars(session).map((c) => c.composed).join('');
  });
  return { session, kinds, shown };
}

// 獨立於程式內配置的對照表，取自標準두벌식鍵位。
const INITIAL_KEYS = 'r R s e E f a q Q t T d w W c z x v g'.split(' ');
const MEDIAL_KEYS = 'k o i O j p u P h hk ho hl y n nj np nl b m ml l'.split(' ');
const FINAL_KEYS = ['', ...'r R rt s sw sg e f fr fa fq ft fx fv fg a q qt t T d w c z x v g'.split(' ')];

describe('音節拆解與按鍵序列', () => {
  it('所有音節都能用標準두벌식按鍵打完，且組出原字', () => {
    const wrong: string[] = [];
    INITIALS.forEach((initial, i) =>
      MEDIALS.forEach((medial, m) =>
        FINALS.forEach((final, f) => {
          const char = compose({ initial, medial, final });
          const { kinds, shown } = type(char, INITIAL_KEYS[i]! + MEDIAL_KEYS[m]! + FINAL_KEYS[f]!);
          const clean = kinds.every((k, n) => k === (n === kinds.length - 1 ? 'complete' : 'hit'));
          if (!clean || shown.at(-1) !== char) wrong.push(char);
        }),
      ),
    );
    expect([INITIALS.length, MEDIALS.length, FINALS.length]).toEqual([19, 21, 28]);
    expect(wrong).toEqual([]);
  });

  it('拆解結果符合實際韓文字', () => {
    expect(decompose('가')).toEqual({ initial: 'ㄱ', medial: 'ㅏ', final: '' });
    expect(decompose('밥')).toEqual({ initial: 'ㅂ', medial: 'ㅏ', final: 'ㅂ' });
    expect(decompose('힣')).toEqual({ initial: 'ㅎ', medial: 'ㅣ', final: 'ㅎ' });
    expect(decompose('ㅂ')).toBeNull();
    expect(decompose('a')).toBeNull();
  });
});

describe('逐字母輸入', () => {
  it('逐格組出音節', () => {
    expect(type('밥', 'qkq').shown).toEqual(['ㅂ', '바', '밥']);
    expect(type('과', 'rhk').shown).toEqual(['ㄱ', '고', '과']);
    expect(type('닭', 'ekfr').shown).toEqual(['ㄷ', '다', '달', '닭']);
  });

  it('下一音節的初聲不會暫時併入前一音節', () => {
    expect(type('배고파', 'qorhvk').shown).toEqual(['ㅂ', '배', '배ㄱ', '배고', '배고ㅍ', '배고파']);
  });

  it('打錯時停在原位並保留進度', () => {
    const { session, kinds, shown } = type('밥', 'qkw');
    expect(kinds).toEqual(['hit', 'hit', 'miss']);
    expect(shown.at(-1)).toBe('바');
    expect(session.mistakes).toBe(1);
    expect(expectedSymbol(session)).toBe('ㅂ');
  });

  it('雙子音必須按 Shift，沒有 Shift 變化的鍵則不受影響', () => {
    expect(type('빵', 'q').kinds).toEqual(['miss']);
    expect(type('밥', 'Q').kinds).toEqual(['miss']);
    expect(type('빵', 'QKD').kinds).toEqual(['hit', 'hit', 'complete']);
  });

  it('空格要打，標點自動補上', () => {
    const { kinds, shown } = type('이거 얼마예요?', 'dlrj djfakdPdy');
    expect(kinds.at(-1)).toBe('complete');
    expect(kinds).not.toContain('miss');
    expect(shown.at(-1)).toBe('이거 얼마예요?');
    expect(type('이거 얼마', 'dlrjd').kinds.at(-1)).toBe('miss');
  });

  it('句中的標點也會自動略過', () => {
    expect(type('네, 네', 'sp sp').shown).toEqual(['ㄴ', '네,', '네, ', '네, ㄴ', '네, 네']);
  });

  it('忽略無關按鍵，打完後不再接受輸入', () => {
    const start = startTyping('나');
    expect(press(start, { code: 'Digit1', shift: false }).result.kind).toBe('ignored');
    expect(type('나', 'skk').kinds).toEqual(['hit', 'complete', 'ignored']);
  });

  it('接受分解形式的韓文，拒絕打不出的內容', () => {
    expect(type('밥'.normalize('NFD'), 'qkq').kinds.at(-1)).toBe('complete');
    expect(() => startTyping('CU 편의점')).toThrow();
    expect(() => startTyping('?')).toThrow();
  });
});
