/** 音節與字母之間的轉換。字母一律使用相容字母（ㄱ、ㅏ），方便直接顯示。 */

const SYLLABLE_BASE = 0xac00;
const SYLLABLE_COUNT = 11172;

export const INITIALS = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'];
export const MEDIALS = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'];
/** 第一項是空字串，代表沒有終聲。 */
export const FINALS = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];

export interface Syllable {
  initial: string;
  medial: string;
  final: string;
}

export function decompose(char: string): Syllable | null {
  const index = char.charCodeAt(0) - SYLLABLE_BASE;
  if (char.length !== 1 || index < 0 || index >= SYLLABLE_COUNT) return null;
  return {
    initial: INITIALS[Math.floor(index / (MEDIALS.length * FINALS.length))]!,
    medial: MEDIALS[Math.floor(index / FINALS.length) % MEDIALS.length]!,
    final: FINALS[index % FINALS.length]!,
  };
}

export function compose({ initial, medial, final }: Syllable): string {
  const i = INITIALS.indexOf(initial);
  const m = MEDIALS.indexOf(medial);
  const f = FINALS.indexOf(final);
  if (i < 0 || m < 0 || f < 0) {
    throw new Error(`無法組成音節：${initial}${medial}${final}`);
  }
  return String.fromCharCode(SYLLABLE_BASE + (i * MEDIALS.length + m) * FINALS.length + f);
}

/** 需要連續按兩個鍵的字母。ㄲ、ㅆ 這類雙子音是單鍵加 Shift，不在此列。 */
const COMPOUNDS: Record<string, string> = {
  ㅘ: 'ㅗㅏ', ㅙ: 'ㅗㅐ', ㅚ: 'ㅗㅣ', ㅝ: 'ㅜㅓ', ㅞ: 'ㅜㅔ', ㅟ: 'ㅜㅣ', ㅢ: 'ㅡㅣ',
  ㄳ: 'ㄱㅅ', ㄵ: 'ㄴㅈ', ㄶ: 'ㄴㅎ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ', ㄼ: 'ㄹㅂ',
  ㄽ: 'ㄹㅅ', ㄾ: 'ㄹㅌ', ㄿ: 'ㄹㅍ', ㅀ: 'ㄹㅎ', ㅄ: 'ㅂㅅ',
};
const JOINED = new Map(Object.entries(COMPOUNDS).map(([whole, parts]) => [parts, whole]));

export function splitJamo(jamo: string): string[] {
  return [...(COMPOUNDS[jamo] ?? jamo)];
}

export function joinJamo(parts: string[]): string {
  const key = parts.join('');
  if (parts.length < 2) return key;
  const whole = JOINED.get(key);
  if (!whole) throw new Error(`無法合併字母：${key}`);
  return whole;
}
