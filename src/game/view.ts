import type { StageChange } from '../progress/tracker';
import { expectedSymbol, viewChars, viewTyped, type CharView } from '../typing/session';
import { heartIcons, keyboard, pressHint, symbolName, target, tile } from '../ui/parts';
import { soundToggles } from '../ui/sound-toggles';
import { xpView } from '../ui/xp';
import type { XpGain } from '../progress/player-level';
import { NO_POWER_UPS, POWER_UP_TEXT, type PowerUp } from './power-ups';
import { isKoreanHidden, lockedEntry, lowestEntry, type FallingEntry, type Level, type LevelEvent } from './level';

export interface PlayHint {
  miss: Extract<LevelEvent, { kind: 'miss' }> | null;
  wrongCode: string | null;
  shiftHeld: boolean;
}

export const playShell = () => `
  <div class="play">
    <header class="hud"></header>
    <section class="field" aria-label="落下的詞條"><div class="words"></div><div class="frost">❄️ 冰凍中<span><i></i></span></div></section>
    <p class="message" role="status"></p>
    <div class="keys"></div>
    <div class="overlay" hidden></div>
  </div>`;

export function hud(level: Level, difficultyName: string): string {
  const { hearts, config, combo, score, queue, falling, wave, waveCount } = level;
  return `
    ${heartIcons(hearts, config.hearts)}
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
        <span>${(powerUps[kind] > 0 && again) || first}</span>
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
  if (isKoreanHidden(item)) return hiddenWord(item, locked, miss);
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

/** 只顯示中文。未打到的部分一律是同一個「？」，不透露還有幾個字、有沒有終聲。 */
function hiddenWord(item: FallingEntry, locked: boolean, miss: PlayHint['miss']): string {
  const { meaning, register } = item.entry;
  const unknown = `<div class="tile current unknown ${miss ? 'missed' : ''}"><div class="composed">？</div></div>`;
  const body = locked
    ? `<div class="tiles" lang="ko">${tileGroups(viewTyped(item.typing), false)}${unknown}</div>${miss?.restarted ? '<p class="restarted">打錯了，從頭打</p>' : ''}`
    : '';
  return `
    <article class="word hidden-korean ${locked ? 'locked' : ''} ${register ? 'sentence' : ''}" data-id="${item.id}">
      <p class="meaning">${meaning}</p>
      <p class="recall">${register ? `<span class="register">${register}</span> ` : ''}想出韓文，得分 ×2</p>
      ${body}
    </article>`;
}

/** 以空格分組，長句換行時不會把一個詞拆開。 */
export function tileGroups(chars: CharView[], missed: boolean): string {
  const groups: CharView[][] = [[]];
  for (const char of chars) {
    groups.at(-1)!.push(char);
    if (char.kind === 'space') groups.push([]);
  }
  return groups.map((group) => `<div class="tile-group">${group.map((c) => tile(c, missed)).join('')}</div>`).join('');
}

export function message(level: Level, hint: PlayHint): string {
  const locked = lockedEntry(level);
  if (hint.miss) return missMessage(hint.miss, locked);
  const next = locked ?? lowestEntry(level);
  if (!next) return '';
  if (isKoreanHidden(next)) return locked ? '繼續打（Esc 換一個）' : `想想「${next.entry.meaning}」的韓文，直接開始打`;
  if (next.stage > 1) return locked ? '看著韓文打（Esc 換一個）' : `開始打 ${next.entry.korean}`;
  const press = pressHint(expectedSymbol(next.typing)!);
  return locked ? `${press}（Esc 換一個）` : `${press}，開始打 ${next.entry.korean}`;
}

/** 依被打錯的詞條當時的提示階段，決定可以透露多少。 */
function missMessage(miss: NonNullable<PlayHint['miss']>, locked: FallingEntry | null): string {
  const pressed = symbolName(miss.pressed);
  if (!miss.item || miss.expected === null) return `沒有 ${pressed} 開頭的詞條`;
  if (isKoreanHidden(miss.item)) return `你按了 ${pressed}，不對${miss.restarted ? '。從頭打' : ''}`;
  if (miss.item.stage > 1) return `你按了 ${pressed}，這裡是 ${symbolName(miss.expected)}${miss.restarted ? '。從頭打' : ''}`;
  if (miss.restarted && locked) return `你按了 ${pressed}，不是 ${symbolName(miss.expected)}。從頭打：${pressHint(expectedSymbol(locked.typing)!)}`;
  return `你按了 ${pressed}，這裡要${pressHint(miss.expected)}`;
}

export const clearedNote = ({ points, bonus, item }: Extract<LevelEvent, { kind: 'cleared' }>): string => {
  const reasons = [isKoreanHidden(item) ? '只看中文 ×2' : '', bonus > 0 ? `連擊加分 ${bonus}` : '', item.typing.autoFilled ? '自動終聲' : ''].filter(Boolean);
  return `+${points}${reasons.length ? `（${reasons.join('、')}）` : ''}`;
};

const STAGE_TEXT = { 1: '有按鍵提示', 2: '不再提示按鍵', 3: '只看中文' };

export const stageNote = ({ from, to }: StageChange): string =>
  to > from ? `▲ 升到第 ${to} 階段：${STAGE_TEXT[to]}` : `▼ 退回第 ${to} 階段：${to === 1 ? STAGE_TEXT[1] : '會顯示韓文'}`;

export function keys(level: Level, hint: PlayHint): string {
  const next = lockedEntry(level) ?? lowestEntry(level);
  return keyboard({
    // 只有第 1 階段提示下一鍵。
    expected: next?.stage === 1 ? expectedSymbol(next.typing) : null,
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
  xp: XpGain | null;
  hasNext: boolean;
}

export function resultView(level: Level, { levelName, difficultyName, notes, xp, hasNext }: ResultContext): string {
  const won = level.status === 'won';
  const toNext = won && hasNext;
  const missed = [...new Map(level.landed.map((e) => [e.korean, e])).values()];
  return `
    <section class="sign panel">
      <h1>${won ? '過關！' : '愛心用完了'}</h1>
      <p>${levelName}</p>
      ${won ? notes.map((note) => `<p class="note">${note}</p>`).join('') : ''}
      ${xp ? xpView(xp) : ''}
      <dl>
        <div><dt>難度</dt><dd>${difficultyName}</dd></div>
        <div><dt>分數</dt><dd>${level.score}</dd></div>
        <div><dt>打完</dt><dd>${level.cleared} 個</dd></div>
        ${level.blasted ? `<div><dt>強化消除</dt><dd>${level.blasted} 個</dd></div>` : ''}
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
