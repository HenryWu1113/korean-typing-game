import './style.css';
import { DEMO_ENTRIES } from './demo-entries';
import type { Stroke } from './hangul/layout';
import { listenKeyboard } from './typing/keyboard';
import { expectedSymbol, press, startTyping, viewChars, type PressResult } from './typing/session';
import { render } from './view';

const COMPLETE_PAUSE_MS = 900;
const root = document.querySelector<HTMLElement>('#app')!;

let index = 0;
let session = startTyping(DEMO_ENTRIES[0]!.korean);
let last: PressResult | null = null;
let lastCode: string | null = null;
let shiftHeld = false;
let totalMistakes = 0;
let advanceTimer: number | undefined;

const isFinished = () => index >= DEMO_ENTRIES.length;

function draw(): void {
  render(root, {
    entry: DEMO_ENTRIES[Math.min(index, DEMO_ENTRIES.length - 1)]!,
    position: index + 1,
    total: DEMO_ENTRIES.length,
    chars: viewChars(session),
    expected: expectedSymbol(session),
    last,
    lastCode,
    shiftHeld,
    finished: isFinished() ? { mistakes: totalMistakes } : null,
  });
  document.querySelector('#restart')?.addEventListener('click', restart);
}

function open(next: number): void {
  clearTimeout(advanceTimer);
  advanceTimer = undefined;
  index = next;
  last = null;
  lastCode = null;
  if (!isFinished()) session = startTyping(DEMO_ENTRIES[index]!.korean);
  draw();
}

function restart(): void {
  totalMistakes = 0;
  open(0);
}

function onStroke(stroke: Stroke): boolean {
  if (isFinished()) {
    if (stroke.code !== 'Enter') return false;
    restart();
    return true;
  }
  let outcome = press(session, stroke);
  // 打完後的停頓期間繼續打字，就直接進入下一個詞條，不漏掉這一鍵。
  if (advanceTimer !== undefined && /^Key|^Space$/.test(stroke.code)) {
    open(index + 1);
    if (isFinished()) return true;
    outcome = press(session, stroke);
  }
  if (outcome.result.kind === 'ignored') return false;
  session = outcome.session;
  last = outcome.result;
  lastCode = stroke.code;
  if (last.kind === 'miss') totalMistakes += 1;
  if (last.kind === 'complete') advanceTimer = window.setTimeout(() => open(index + 1), COMPLETE_PAUSE_MS);
  draw();
  return true;
}

listenKeyboard({
  onStroke,
  onShift: (held) => {
    if (held === shiftHeld) return;
    shiftHeld = held;
    if (!isFinished()) draw();
  },
});
draw();
