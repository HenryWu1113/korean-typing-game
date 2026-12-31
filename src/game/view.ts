import { expectedSymbol, viewChars, type CharView } from '../typing/session';
import { keyboard, pressHint, symbolName, target, tile } from '../ui/parts';
import { soundToggles } from '../ui/sound-toggles';
import { NO_POWER_UPS, POWER_UP_TEXT, type PowerUp } from './power-ups';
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

export function hud(level: Level, difficultyName: string): string {
  const { hearts, config, combo, score, queue, falling, wave, waveCount } = level;
  const icons = '♥'.repeat(hearts) + `<i>${'♥'.repeat(config.hearts - hearts)}</i>`;
  return `
    <span class="hearts" role="img" aria-label="剩 ${hearts} 顆愛心">${icons}</span>
    <span>${difficultyName}</span>
    <span>第 <b>${wave}</b>／${waveCount} 波</span>
    <span>連擊 <b>${combo}</b></span>
    <span>分數 <b>${score}</b></span>
    <span>這波剩 <b>${queue.length + falling.length}</b> 個</span>
    ${owned(level)}
    <button type="button" class="quiet" id="pause">暫停（Enter）</button>`;
}

/** 回血是立即生效，不列入目前擁有的強化。 */
function owned({ powerUps }: Level): string {
  const kinds = (Object.keys(NO_POWER_UPS) as PowerUp[]).filter((kind) => kind !== 'heal' && powerUps[kind] > 0);
  return kinds
    .map((kind) => {
      const { name, icon } = POWER_UP_TEXT[kind];
      const count = powerUps[kind] > 1 ? `×${powerUps[kind]}` : '';
      return `<span class="owned" title="${name}">${icon} ${name}${count}</span>`;
    })
    .join('');
}

export function choiceView({ wave, offers, powerUps }: Level): string {
  const cards = offers.map((kind, i) => {
    const { name, icon, first, again } = POWER_UP_TEXT[kind];
    return `
      <button type="button" class="offer" data-power-up="${kind}">
        <kbd>${i + 1}</kbd>
        <span class="icon" aria-hidden="true">${icon}</span>
        <b>${name}</b>
        <span>${powerUps[kind] > 0 ? again : first}</span>
      </button>`;
  });
  return `
    <section class="sign panel choice">
      <h1>第 ${wave} 波完成！選一個強化</h1>
      <div class="offers">${cards.join('')}</div>
      <p class="tip">按 1、2、3 或用滑鼠選，效果到這一關結束</p>
    </section>`;
}

export function words(level: Level, miss: PlayHint['miss']): string {
  return level.falling.map((item) => word(item, item.id === level.lockedId, miss)).join('');
}

function word(item: FallingEntry, locked: boolean, miss: PlayHint['miss']): string {
  const chars = viewChars(item.typing);
  const { meaning, register } = item.entry;
  const body = locked
    ? `<div class="tiles" lang="ko">${tileGroups(chars, miss !== null)}</div>${miss?.restarted ? '<p class="restarted">打錯了，從頭打</p>' : ''}`
    : '';
  return `
    <article class="word ${locked ? 'locked' : ''} ${register ? 'sentence' : ''}" data-id="${item.id}">
      ${target(chars)}
      <p class="meaning">${meaning}${register ? ` <span class="register">${register}</span>` : ''}</p>
      ${body}
    </article>`;
}

/** 以空格分組，長句換行時不會把一個詞拆開。 */
function tileGroups(chars: CharView[], missed: boolean): string {
  const groups: CharView[][] = [[]];
  for (const char of chars) {
    groups.at(-1)!.push(char);
    if (char.kind === 'space') groups.push([]);
  }
  return groups.map((group) => `<div class="tile-group">${group.map((c) => tile(c, missed)).join('')}</div>`).join('');
}

export function message(level: Level, hint: PlayHint): string {
  const locked = lockedEntry(level);
  const expected = expectedSymbol((locked ?? lowestEntry(level))?.typing ?? NO_TYPING);
  if (hint.miss) {
    const pressed = symbolName(hint.miss.pressed);
    if (hint.miss.restarted && locked && expected) return `你按了 ${pressed}，不是 ${symbolName(hint.miss.expected!)}。從頭打：${pressHint(expected)}`;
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

export const pausedView = (levelName: string) => `
  <section class="sign panel">
    <h1>暫停中</h1>
    <p>${levelName}</p>
    <div class="actions">
      <button type="button" id="resume">繼續</button>
      <button type="button" class="secondary" id="restart">重新開始</button>
      <button type="button" class="secondary" id="exit">回到選關</button>
    </div>
    ${soundToggles()}
    <p class="tip">按 Enter 繼續</p>
  </section>`;

export interface ResultContext {
  levelName: string;
  difficultyName: string;
  notes: string[];
  hasNext: boolean;
}

export function resultView(level: Level, { levelName, difficultyName, notes, hasNext }: ResultContext): string {
  const won = level.status === 'won';
  const toNext = won && hasNext;
  const missed = [...new Map(level.landed.map((e) => [e.korean, e])).values()];
  return `
    <section class="sign panel">
      <h1>${won ? '過關！' : '愛心用完了'}</h1>
      <p>${levelName}</p>
      ${won ? notes.map((note) => `<p class="note">${note}</p>`).join('') : ''}
      <dl>
        <div><dt>難度</dt><dd>${difficultyName}</dd></div>
        <div><dt>分數</dt><dd>${level.score}</dd></div>
        <div><dt>打完</dt><dd>${level.cleared} 個</dd></div>
        ${level.blasted ? `<div><dt>連鎖炸掉</dt><dd>${level.blasted} 個</dd></div>` : ''}
        <div><dt>最高連擊</dt><dd>${level.bestCombo}</dd></div>
        <div><dt>打錯</dt><dd>${level.mistakes} 次</dd></div>
      </dl>
      ${missed.length ? `<p>漏掉的詞條</p><ul class="missed-list">${missed.map((e) => `<li><b lang="ko">${e.korean}</b> ${e.meaning}</li>`).join('')}</ul>` : ''}
      <div class="actions">
        ${toNext ? '<button type="button" id="next">玩下一關</button>' : ''}
        <button type="button" ${toNext ? 'class="secondary"' : ''} id="restart">再玩一次</button>
        <button type="button" class="secondary" id="exit">回到選關</button>
      </div>
      <p class="tip">按 Enter ${toNext ? '玩下一關' : '再玩一次'}</p>
    </section>`;
}
