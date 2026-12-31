import type { CharView, PressResult } from '../typing/session';
import { keyboard, pressHint, symbolName, target, tile } from '../ui/parts';
import type { PracticeEntry } from './entries';

export interface Screen {
  entry: PracticeEntry;
  position: number;
  total: number;
  chars: CharView[];
  expected: string | null;
  last: PressResult | null;
  lastCode: string | null;
  shiftHeld: boolean;
}

export function typingView(s: Screen): string {
  const missed = s.last?.kind === 'miss';
  return `
    <header>
      <span>${s.position} / ${s.total}</span>
      <span>${s.entry.focus}</span>
      <button type="button" class="quiet" id="exit">離開練習</button>
    </header>
    <section class="sign">
      <p class="meaning">${s.entry.meaning}</p>
      ${target(s.chars)}
      <div class="tiles" lang="ko">${s.chars.map((c) => tile(c, missed)).join('')}</div>
    </section>
    <p class="message ${s.last?.kind ?? ''}" role="status">${message(s)}</p>
    ${keyboard({ expected: s.expected, wrongCode: missed ? s.lastCode : null, shiftHeld: s.shiftHeld })}`;
}

function message({ last, expected }: Screen): string {
  if (last?.kind === 'complete') return '完成！';
  if (expected === null) return '';
  const hint = pressHint(expected);
  return last?.kind === 'miss' ? `你按了 ${symbolName(last.pressed)}，這裡要${hint}` : hint;
}

export function finishedView(mistakes: number): string {
  return `
    <section class="sign panel">
      <h1>全部打完了</h1>
      <p>${mistakes === 0 ? '一次都沒打錯。' : `一共打錯 ${mistakes} 次。`}</p>
      <div class="actions">
        <button type="button" id="restart">再打一次</button>
        <button type="button" class="secondary" id="exit">回到首頁</button>
      </div>
      <p class="tip">按 Enter 再打一次</p>
    </section>`;
}
