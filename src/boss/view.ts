import { tileGroups } from '../game/view';
import { expectedSymbol, viewChars } from '../typing/session';
import { heartIcons, keyboard, pressHint, symbolName, target } from '../ui/parts';
import { xpView } from '../ui/xp';
import type { XpGain } from '../progress/player-level';
import { currentTurn, type BossBattle, type BossEvent, type BossLine } from './battle';

export interface BossHint {
  miss: Extract<BossEvent, { kind: 'miss' }> | null;
  wrongCode: string | null;
  shiftHeld: boolean;
}

/** 剩下幾秒開始警告。 */
export const WARNING_SECONDS = 5;

export const bossShell = (opponent: string) => `
  <div class="play boss">
    <header class="hud"></header>
    <section class="stamina">
      <b>${opponent}</b>
      <div class="stamina-bar" role="img"><i class="drain"></i><i class="left"></i></div>
      <span class="stamina-count"></span>
    </section>
    <section class="field">
      <div class="bubble" role="status"></div>
      <div class="opponent" aria-hidden="true"></div>
    </section>
    <section class="reply sign" aria-label="你的回應">
      <div class="clock"><div class="clock-bar"><i></i></div><span></span></div>
      <div class="answer"></div>
    </section>
    <p class="message" role="status"></p>
    <div class="keys"></div>
    <div class="overlay" hidden></div>
  </div>`;

export function hud({ hearts, config, turn, turns, combo, score }: BossBattle, difficultyName: string): string {
  return `
    ${heartIcons(hearts, config.hearts)}
    <span>${difficultyName}</span>
    <span>第 <b>${turn + 1}</b>／${turns.length} 句</span>
    <span>連擊 <b>${combo}</b></span>
    <span>分數 <b>${score}</b></span>
    <button type="button" class="quiet" id="pause">暫停（Enter）</button>`;
}

export const bubble = ({ korean, meaning }: BossLine) => `<p lang="ko">${korean}</p><p>${meaning}</p>`;

export const isMissed = ({ phase }: BossBattle) => phase === 'timedOut' || phase === 'lost';

export function answer(battle: BossBattle, miss: BossHint['miss']): string {
  const { meaning, register } = currentTurn(battle).reply;
  const chars = viewChars(battle.typing);
  return `
    <p class="meaning"><small>${isMissed(battle) ? '你漏了紅色的部分' : '你要說'}</small> ${meaning}${register ? ` <span class="register">${register}</span>` : ''}</p>
    ${target(chars)}
    <div class="tiles" lang="ko">${tileGroups(chars, miss !== null)}</div>
    ${miss?.restarted ? '<p class="restarted">打錯了，從頭打</p>' : ''}`;
}

export function clockText({ phase, timeLeft }: BossBattle, opponent: string): string {
  if (phase === 'speaking') return `${opponent}說話中，可以先打`;
  if (phase === 'answering') return `剩 ${Math.ceil(timeLeft)} 秒`;
  return phase === 'replied' || phase === 'won' ? '回應成功！' : '時間到！';
}

export function message(battle: BossBattle, { miss }: BossHint): string {
  if (isMissed(battle)) {
    const left = battle.typing.steps.length - battle.typing.done;
    return `還差 ${left} 鍵，失去一顆愛心。${battle.phase === 'lost' ? '' : '等一下重試同一句'}`;
  }
  const expected = expectedNow(battle);
  if (expected === null) return '';
  if (!miss) return pressHint(expected);
  const pressed = symbolName(miss.pressed);
  return miss.restarted
    ? `你按了 ${pressed}，不是 ${symbolName(miss.expected)}。從頭打：${pressHint(expected)}`
    : `你按了 ${pressed}，這裡要${pressHint(miss.expected)}`;
}

/** 現在該按的字母；不能打字的時候為 null。 */
const expectedNow = ({ phase, typing }: BossBattle) =>
  phase === 'speaking' || phase === 'answering' ? expectedSymbol(typing) : null;

export const keys = (battle: BossBattle, { wrongCode, shiftHeld }: BossHint) =>
  keyboard({ expected: expectedNow(battle), wrongCode, shiftHeld });

export interface BossResult {
  name: string;
  difficultyName: string;
  notes: string[];
  xp: XpGain | null;
  hasNext: boolean;
}

export function resultView(battle: BossBattle, { name, difficultyName, notes, xp, hasNext }: BossResult): string {
  const won = battle.phase === 'won';
  const toNext = won && hasNext;
  const missed = [...new Set(battle.missed)];
  return `
    <section class="sign panel">
      <h1>${won ? '對話成功，過關！' : '愛心用完了'}</h1>
      <p>${name}</p>
      ${won ? notes.map((note) => `<p class="note">${note}</p>`).join('') : ''}
      ${xp ? xpView(xp) : ''}
      <dl>
        <div><dt>難度</dt><dd>${difficultyName}</dd></div>
        <div><dt>分數</dt><dd>${battle.score}</dd></div>
        <div><dt>剩下愛心</dt><dd>${battle.hearts} 顆</dd></div>
        <div><dt>最高連擊</dt><dd>${battle.bestCombo}</dd></div>
        <div><dt>打錯</dt><dd>${battle.mistakes} 次</dd></div>
      </dl>
      ${missed.length ? `<p>超時的回應</p><ul class="missed-list">${missed.map((e) => `<li><b lang="ko">${e.korean}</b> ${e.meaning}</li>`).join('')}</ul>` : ''}
      <div class="actions">
        ${toNext ? '<button type="button" id="next">前往下一個場景</button>' : ''}
        <button type="button" ${toNext ? 'class="secondary"' : ''} id="restart">再玩一次</button>
        <button type="button" class="secondary" id="exit">回到選關</button>
      </div>
      <p class="tip">按 Enter ${toNext ? '前往下一個場景' : '再玩一次'}</p>
    </section>`;
}
