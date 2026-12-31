import { ROWS, SPACE, strokeFor, type KeyDef } from '../hangul/layout';
import type { Stage } from '../progress/mastery';
import type { CharView, SlotRole } from '../typing/session';

const ROLE_LABEL: Record<SlotRole, string> = { initial: '初聲', medial: '中聲', final: '終聲' };
const LEFT_HAND = new Set([...'QWERTASDFGZXCV'].map((l) => `Key${l}`));

/** 各提示階段給多少協助。 */
export const STAGE_HELP: Record<Stage, string> = { 1: '有按鍵提示', 2: '沒有按鍵提示', 3: '只看中文' };

/** 打錯而從頭重打時的標記。 */
export const restartedMark = (miss: { restarted: boolean } | null): string =>
  miss?.restarted ? '<p class="restarted">打錯了，從頭打</p>' : '';

export interface KeyboardHint {
  expected: string | null;
  wrongCode: string | null;
  shiftHeld: boolean;
}

export const heartIcons = (left: number, total: number) =>
  `<span class="hearts" role="img" aria-label="剩 ${left} 顆愛心">${'♥'.repeat(left)}<i>${'♥'.repeat(total - left)}</i></span>`;

export const symbolName = (symbol: string) => (symbol === SPACE ? '空格' : symbol);

export const target = (chars: CharView[]) =>
  `<p class="target" lang="ko">${chars.map((c) => `<span class="${c.status}">${c.text}</span>`).join('')}</p>`;

export function pressHint(expected: string): string {
  if (expected === SPACE) return '按空白鍵';
  return `${strokeFor(expected).shift ? '按住 Shift，再按' : '按'} ${expected}`;
}

export function tile(char: CharView, missed: boolean): string {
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

export function keyboard(s: KeyboardHint): string {
  const next = s.expected === null ? null : strokeFor(s.expected);
  const wrong = s.wrongCode;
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
