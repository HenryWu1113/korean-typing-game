/** 逐字母輸入一個詞條的規則。不依賴畫面。 */
import { compose, decompose, joinJamo, splitJamo } from '../hangul/syllable';
import { SPACE, symbolFor, type Stroke } from '../hangul/layout';

export type SlotRole = 'initial' | 'medial' | 'final';

interface Step {
  charIndex: number;
  symbol: string;
}

interface Slot {
  role: SlotRole;
  jamo: string;
  parts: string[];
}

interface Char {
  text: string;
  kind: 'syllable' | 'space' | 'auto';
  slots: Slot[];
  /** 這個字之前總共要按幾鍵。 */
  start: number;
}

export interface TypingSession {
  readonly chars: readonly Char[];
  readonly steps: readonly Step[];
  readonly done: number;
  readonly mistakes: number;
  /** 曾經自動填入終聲。 */
  readonly autoFilled: boolean;
}

export type PressResult =
  | { kind: 'ignored' }
  | { kind: 'hit' }
  | { kind: 'complete' }
  /** restarted：這次打錯讓已輸入的部分歸零。 */
  | { kind: 'miss'; pressed: string; expected: string; restarted: boolean };

export interface SlotView {
  role: SlotRole;
  jamo: string;
  parts: { jamo: string; typed: boolean }[];
}

export interface CharView {
  text: string;
  kind: Char['kind'];
  status: 'done' | 'current' | 'pending';
  /** 目前已組出的樣子，例如 ㅂ → 바 → 밥。 */
  composed: string;
  slots: SlotView[];
}

export function startTyping(text: string): TypingSession {
  const chars: Char[] = [];
  const steps: Step[] = [];
  [...text.normalize('NFC')].forEach((char, charIndex) => {
    const start = steps.length;
    const syllable = decompose(char);
    if (syllable) {
      const slots = (['initial', 'medial', 'final'] as const)
        .filter((role) => syllable[role])
        .map((role) => ({ role, jamo: syllable[role], parts: splitJamo(syllable[role]) }));
      chars.push({ text: char, kind: 'syllable', slots, start });
      for (const slot of slots) for (const symbol of slot.parts) steps.push({ charIndex, symbol });
    } else if (char === SPACE) {
      chars.push({ text: char, kind: 'space', slots: [], start });
      steps.push({ charIndex, symbol: SPACE });
    } else if (/\p{P}/u.test(char)) {
      chars.push({ text: char, kind: 'auto', slots: [], start });
    } else {
      throw new Error(`詞條「${text}」含有無法輸入的字元：${char}`);
    }
  });
  if (steps.length === 0) throw new Error('詞條沒有可輸入的內容');
  return { chars, steps, done: 0, mistakes: 0, autoFilled: false };
}

export function expectedSymbol(session: TypingSession): string | null {
  return session.steps[session.done]?.symbol ?? null;
}

/** restartOnMiss：打錯時整個詞條從頭打，否則停在原處。 */
export function press(
  session: TypingSession,
  stroke: Stroke,
  restartOnMiss = false,
): { session: TypingSession; result: PressResult } {
  const pressed = symbolFor(stroke);
  const expected = expectedSymbol(session);
  if (pressed === null || expected === null) return { session, result: { kind: 'ignored' } };
  if (pressed !== expected) {
    const restarted = restartOnMiss && session.done > 0;
    return {
      session: { ...session, done: restarted ? 0 : session.done, mistakes: session.mistakes + 1 },
      result: { kind: 'miss', pressed, expected, restarted },
    };
  }
  const next = { ...session, done: session.done + 1 };
  return { session: next, result: { kind: next.done === next.steps.length ? 'complete' : 'hit' } };
}

/** 剛打完中聲時，填入該音節的整個終聲；其他時候或沒有終聲則不變。 */
export function fillFinal(session: TypingSession): TypingSession {
  const next = session.steps[session.done];
  const char = next && session.chars[next.charIndex]!;
  const final = char?.slots.find(({ role }) => role === 'final');
  if (!char || !final) return session;
  const finalStart = char.start + char.slots.reduce((sum, slot) => sum + (slot === final ? 0 : slot.parts.length), 0);
  return session.done === finalStart
    ? { ...session, done: session.done + final.parts.length, autoFilled: true }
    : session;
}

export function viewChars({ chars, steps, done }: TypingSession): CharView[] {
  const currentIndex = steps[done]?.charIndex ?? chars.length;
  return chars.map((char, index) => {
    let remaining = done - char.start;
    const slots = char.slots.map(({ role, jamo, parts }) => ({
      role,
      jamo,
      parts: parts.map((part) => ({ jamo: part, typed: remaining-- > 0 })),
    }));
    const status = index < currentIndex ? 'done' : index === currentIndex ? 'current' : 'pending';
    return {
      text: char.text,
      kind: char.kind,
      status,
      composed: char.kind === 'syllable' ? composeTyped(slots) : status === 'done' ? char.text : '',
      slots,
    };
  });
}

/** 只含已打對的部分，連還差哪些位置也不透露，供看不到韓文時使用。 */
export function viewTyped(session: TypingSession): CharView[] {
  const last = session.steps[session.done - 1]?.charIndex ?? -1;
  return viewChars(session)
    .slice(0, last + 1)
    .map((char) => ({
      ...char,
      text: char.composed,
      status: 'done',
      slots: char.slots
        .map((slot) => ({ ...slot, parts: slot.parts.filter((part) => part.typed) }))
        .filter((slot) => slot.parts.length > 0)
        .map((slot) => ({ ...slot, jamo: joinJamo(slot.parts.map((part) => part.jamo)) })),
    }));
}

function composeTyped(slots: SlotView[]): string {
  const typed = (role: SlotRole) =>
    joinJamo((slots.find((s) => s.role === role)?.parts ?? []).filter((p) => p.typed).map((p) => p.jamo));
  const initial = typed('initial');
  const medial = typed('medial');
  return medial ? compose({ initial, medial, final: typed('final') }) : initial;
}
