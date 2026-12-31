import type { StageChange } from '../progress/tracker';
import { resultView as resultPanel, type ResultContext } from '../challenge/view';
import { expectedSymbol, viewChars, viewTyped, type CharView } from '../typing/session';
import { heartIcons, keyboard, pressHint, restartedMark, STAGE_HELP, symbolName, target, tile } from '../ui/parts';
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
    ? `<div class="tiles" lang="ko">${tileGroups(chars, miss !== null)}</div>${restartedMark(miss)}`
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
    ? `<div class="tiles" lang="ko">${tileGroups(viewTyped(item.typing), false)}${unknown}</div>${restartedMark(miss)}`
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

export const stageNote = ({ from, to }: StageChange): string =>
  to > from ? `▲ 升到第 ${to} 階段：${STAGE_HELP[to]}` : `▼ 退回第 ${to} 階段：${to === 1 ? STAGE_HELP[1] : '會顯示韓文'}`;

export function keys(level: Level, hint: PlayHint): string {
  const next = lockedEntry(level) ?? lowestEntry(level);
  return keyboard({
    // 只有第 1 階段提示下一鍵。
    expected: next?.stage === 1 ? expectedSymbol(next.typing) : null,
    wrongCode: hint.wrongCode,
    shiftHeld: hint.shiftHeld,
  });
}

export const resultView = (level: Level, context: ResultContext): string =>
  resultPanel(
    {
      won: level.status === 'won',
      wonTitle: '過關！',
      stats: [
        ['分數', level.score],
        ['打完', `${level.cleared} 個`],
        ...(level.blasted ? [['強化消除', `${level.blasted} 個`] as const] : []),
        ['最高連擊', level.bestCombo],
        ['打錯', `${level.mistakes} 次`],
      ],
      missed: level.landed,
      missedTitle: '漏掉的詞條',
      nextLabel: '玩下一關',
    },
    context,
  );
