import { expectedSymbol, viewChars } from '../typing/session';
import { keyboard, pressHint, symbolName, target, tile } from '../ui/parts';
import { soundToggles } from '../ui/sound-toggles';
import { lockedEntry, lowestEntry, type FallingEntry, type Level, type LevelEvent } from './level';

export interface PlayHint {
  miss: Extract<LevelEvent, { kind: 'miss' }> | null;
  wrongCode: string | null;
  shiftHeld: boolean;
}

export const playShell = () => `
  <div class="play">
    <header class="hud"></header>
    <section class="field" aria-label="落下的詞條"><div class="words"></div></section>
    <p class="message" role="status"></p>
    <div class="keys"></div>
    <div class="overlay" hidden></div>
  </div>`;

export function hud(level: Level): string {
  const { hearts, config, combo, score, queue, falling } = level;
  const icons = '♥'.repeat(hearts) + `<i>${'♥'.repeat(config.hearts - hearts)}</i>`;
  return `
    <span class="hearts" role="img" aria-label="剩 ${hearts} 顆愛心">${icons}</span>
    <span>連擊 <b>${combo}</b></span>
    <span>分數 <b>${score}</b></span>
    <span>剩 <b>${queue.length + falling.length}</b> 個</span>
    <button type="button" class="quiet" id="pause">暫停（Enter）</button>`;
}

export function words(level: Level, missed: boolean): string {
  return level.falling.map((item) => word(item, item.id === level.lockedId, missed)).join('');
}

function word(item: FallingEntry, locked: boolean, missed: boolean): string {
  const chars = viewChars(item.typing);
  const body = locked
    ? `<div class="tiles" lang="ko">${chars.map((c) => tile(c, missed)).join('')}</div>`
    : '';
  return `
    <article class="word ${locked ? 'locked' : ''}" data-id="${item.id}">
      ${target(chars)}
      <p class="meaning">${item.entry.meaning}</p>
      ${body}
    </article>`;
}

export function message(level: Level, hint: PlayHint): string {
  const locked = lockedEntry(level);
  const expected = expectedSymbol((locked ?? lowestEntry(level))?.typing ?? NO_TYPING);
  if (hint.miss) {
    const pressed = symbolName(hint.miss.pressed);
    return hint.miss.expected
      ? `你按了 ${pressed}，這裡要${pressHint(hint.miss.expected)}`
      : `沒有 ${pressed} 開頭的詞條`;
  }
  if (expected === null) return '';
  return locked ? `${pressHint(expected)}（Esc 換一個）` : `${pressHint(expected)}，開始打 ${lowestEntry(level)!.entry.korean}`;
}

const NO_TYPING = { chars: [], steps: [], done: 0, mistakes: 0 };

export function keys(level: Level, hint: PlayHint): string {
  const next = lockedEntry(level) ?? lowestEntry(level);
  return keyboard({
    expected: next ? expectedSymbol(next.typing) : null,
    wrongCode: hint.wrongCode,
    shiftHeld: hint.shiftHeld,
  });
}

export const pausedView = () => `
  <section class="sign panel">
    <h1>暫停中</h1>
    <div class="actions">
      <button type="button" id="resume">繼續</button>
      <button type="button" class="secondary" id="restart">重新開始</button>
      <button type="button" class="secondary" id="exit">回到首頁</button>
    </div>
    ${soundToggles()}
    <p class="tip">按 Enter 繼續</p>
  </section>`;

export function resultView(level: Level): string {
  const missed = [...new Map(level.landed.map((e) => [e.korean, e])).values()];
  return `
    <section class="sign panel">
      <h1>${level.status === 'won' ? '過關！' : '愛心用完了'}</h1>
      <dl>
        <div><dt>分數</dt><dd>${level.score}</dd></div>
        <div><dt>打完</dt><dd>${level.cleared} 個</dd></div>
        <div><dt>最高連擊</dt><dd>${level.bestCombo}</dd></div>
        <div><dt>打錯</dt><dd>${level.mistakes} 次</dd></div>
      </dl>
      ${missed.length ? `<p>漏掉的詞條</p><ul class="missed-list">${missed.map((e) => `<li><b lang="ko">${e.korean}</b> ${e.meaning}</li>`).join('')}</ul>` : ''}
      <div class="actions">
        <button type="button" id="restart">再玩一次</button>
        <button type="button" class="secondary" id="exit">回到首頁</button>
      </div>
      <p class="tip">按 Enter 再玩一次</p>
    </section>`;
}
