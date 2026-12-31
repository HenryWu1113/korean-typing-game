/** 두벌식鍵盤配置，以實體按鍵位置（KeyboardEvent.code）為準。 */

export interface Stroke {
  code: string;
  shift: boolean;
}

export interface KeyDef {
  code: string;
  latin: string;
  base: string;
  shifted?: string;
}

const row = (latin: string, jamo: string, shifted: Record<string, string> = {}): KeyDef[] =>
  [...latin].map((letter, i) => {
    const base = [...jamo][i]!;
    return { code: `Key${letter}`, latin: letter, base, shifted: shifted[base] };
  });

export const ROWS: KeyDef[][] = [
  row('QWERTYUIOP', 'ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔ', { ㅂ: 'ㅃ', ㅈ: 'ㅉ', ㄷ: 'ㄸ', ㄱ: 'ㄲ', ㅅ: 'ㅆ', ㅐ: 'ㅒ', ㅔ: 'ㅖ' }),
  row('ASDFGHJKL', 'ㅁㄴㅇㄹㅎㅗㅓㅏㅣ'),
  row('ZXCVBNM', 'ㅋㅌㅊㅍㅠㅜㅡ'),
];

const KEYS = new Map(ROWS.flat().map((key) => [key.code, key]));
const STROKES = new Map<string, Stroke>();
for (const key of KEYS.values()) {
  STROKES.set(key.base, { code: key.code, shift: false });
  if (key.shifted) STROKES.set(key.shifted, { code: key.code, shift: true });
}

export const SPACE = ' ';

export function strokeFor(symbol: string): Stroke {
  if (symbol === SPACE) return { code: 'Space', shift: false };
  const stroke = STROKES.get(symbol);
  if (!stroke) throw new Error(`鍵盤上沒有這個字母：${symbol}`);
  return stroke;
}

/** 按鍵實際打出的字母或空格；與打韓文無關的鍵回傳 null。沒有 Shift 變化的鍵會忽略 Shift。 */
export function symbolFor({ code, shift }: Stroke): string | null {
  if (code === 'Space') return SPACE;
  const key = KEYS.get(code);
  if (!key) return null;
  return (shift && key.shifted) || key.base;
}
