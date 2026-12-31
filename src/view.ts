import { ROWS, SPACE, strokeFor, type KeyDef } from './hangul/layout';
import type { CharView, PressResult, SlotRole } from './typing/session';
import type { DemoEntry } from './demo-entries';

const ROLE_LABEL: Record<SlotRole, string> = { initial: '初聲', medial: '中聲', final: '終聲' };
const LEFT_HAND = new Set([...'QWERTASDFGZXCV'].map((l) => `Key${l}`));

export interface Screen {
  entry: DemoEntry;
  position: number;
  total: number;
  chars: CharView[];
  expected: string | null;
  last: PressResult | null;
  lastCode: string | null;
  shiftHeld: boolean;
  finished: { mistakes: number } | null;
}

export function render(root: HTMLElement, screen: Screen): void {
  root.innerHTML = screen.finished ? finishedView(screen.finished.mistakes) : typingView(screen);
}

const name = (symbol: string) => (symbol === SPACE ? '空格' : symbol);

function typingView(s: Screen): string {
  return `
    <header>
      <span>${s.position} / ${s.total}</span>
      <span>${s.entry.focus}</span>
    </header>
    <section class="sign">
      <p class="meaning">${s.entry.meaning}</p>
      <p class="target" lang="ko">${s.chars.map((c) => `<span class="${c.status}">${c.text}</span>`).join('')}</p>
      <div class="tiles" lang="ko">${s.chars.map((c) => tile(c, s.last?.kind === 'miss')).join('')}</div>
    </section>
    <p class="message ${s.last?.kind ?? ''}" role="status">${message(s)}</p>
    ${keyboard(s)}`;
}

function tile(char: CharView, missed: boolean): string {
  const shake = missed && char.status === 'current' ? 'missed' : '';
  if (char.kind === 'auto') return `<div class="mark">${char.composed}</div>`;
  if (char.kind === 'space') return `<div class="space ${char.status} ${shake}">空格</div>`;
  const slots = char.slots.map((slot) => {
    const parts = slot.parts.map((p) => `<b class="${p.typed ? 'typed' : ''}">${p.jamo}</b>`).join('');
    const type = slot.role === 'medial' ? 'vowel' : 'consonant';
    return `<li class="${type}"><span class="parts">${parts}</span><small lang="zh-Hant">${ROLE_LABEL[slot.role]}</small></li>`;
  });
  return `
    <div class="tile ${char.status} ${shake}">
      <div class="composed">${char.composed}</div>
      <ol>${slots.join('')}</ol>
    </div>`;
}

function message(s: Screen): string {
  if (s.last?.kind === 'complete') return '完成！';
  const expected = s.expected;
  if (expected === null) return '';
  const hint = expected === SPACE ? '按空白鍵' : `${strokeFor(expected).shift ? '按住 Shift，再按' : '按'} ${expected}`;
  if (s.last?.kind !== 'miss') return hint;
  return `你按了 ${name(s.last.pressed)}，這裡要${hint}`;
}

function keyboard(s: Screen): string {
  const next = s.expected === null ? null : strokeFor(s.expected);
  const wrong = s.last?.kind === 'miss' ? s.lastCode : null;
  const state = (code: string) => `${next?.code === code ? 'next' : ''} ${wrong === code ? 'wrong' : ''}`;
  const key = (k: KeyDef) => {
    const showShifted = Boolean(k.shifted) && (s.shiftHeld || (next?.code === k.code && next.shift));
    const type = LEFT_HAND.has(k.code) ? 'consonant' : 'vowel';
    return `<div class="key ${type} ${state(k.code)}">
      <span lang="ko">${showShifted ? k.shifted : k.base}</span><small>${k.latin}</small></div>`;
  };
  // 用另一隻手按 Shift。
  const shiftSide = next?.shift ? (LEFT_HAND.has(next.code) ? 'right' : 'left') : null;
  const shift = (side: string) =>
    `<div class="key shift ${shiftSide === side ? 'next' : ''} ${s.shiftHeld ? 'held' : ''}">Shift</div>`;
  const rows = ROWS.map((r, i) => {
    const keys = r.map(key).join('');
    return `<div class="row">${i === 2 ? shift('left') + keys + shift('right') : keys}</div>`;
  });
  return `<div class="keyboard" aria-hidden="true">${rows.join('')}
    <div class="row"><div class="key spacebar ${state('Space')}">空格</div></div></div>`;
}

function finishedView(mistakes: number): string {
  return `
    <section class="sign finished">
      <h1>全部打完了</h1>
      <p>${mistakes === 0 ? '一次都沒打錯。' : `一共打錯 ${mistakes} 次。`}</p>
      <button type="button" id="restart">再打一次</button>
      <p class="tip">也可以按 Enter</p>
    </section>`;
}
