/** 關卡與 Boss 戰共用的面板。 */
import type { XpGain } from '../progress/player-level';
import { soundToggles } from '../ui/sound-toggles';
import { xpView } from '../ui/xp';

export const pausedView = (name: string) => `
  <section class="sign panel">
    <h1>暫停中</h1>
    <p>${name}</p>
    <div class="actions">
      <button type="button" id="resume">繼續</button>
      <button type="button" class="secondary" id="restart">重新開始</button>
      <button type="button" class="secondary" id="exit">回到選關</button>
    </div>
    ${soundToggles()}
    <p class="tip">按 Enter 繼續</p>
  </section>`;

/** 結果畫面中與規則無關的部分。 */
export interface ResultContext {
  name: string;
  difficultyName: string;
  notes: string[];
  xp: XpGain | null;
  hasNext: boolean;
}

export interface Result {
  won: boolean;
  /** 過關時的標題。 */
  wonTitle: string;
  /** 難度之後依序列出的數字。 */
  stats: readonly (readonly [label: string, value: string | number])[];
  /** 沒打完的韓文與意思；同一個只列一次。 */
  missed: readonly { korean: string; meaning: string }[];
  missedTitle: string;
  /** 前往下一個挑戰的按鈕文字。 */
  nextLabel: string;
}

export function resultView(result: Result, { name, difficultyName, notes, xp, hasNext }: ResultContext): string {
  const { won, wonTitle, stats, missedTitle, nextLabel } = result;
  const toNext = won && hasNext;
  const missed = [...new Map(result.missed.map((e) => [e.korean, e])).values()];
  return `
    <section class="sign panel">
      <h1>${won ? wonTitle : '愛心用完了'}</h1>
      <p>${name}</p>
      ${won ? notes.map((note) => `<p class="note">${note}</p>`).join('') : ''}
      ${xp ? xpView(xp) : ''}
      <dl>
        ${[['難度', difficultyName], ...stats].map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}
      </dl>
      ${missed.length ? `<p>${missedTitle}</p><ul class="missed-list">${missed.map((e) => `<li><b lang="ko">${e.korean}</b> ${e.meaning}</li>`).join('')}</ul>` : ''}
      <div class="actions">
        ${toNext ? `<button type="button" id="next">${nextLabel}</button>` : ''}
        <button type="button" ${toNext ? 'class="secondary"' : ''} id="restart">再玩一次</button>
        <button type="button" class="secondary" id="exit">回到選關</button>
      </div>
      <p class="tip">按 Enter ${toNext ? nextLabel : '再玩一次'}</p>
    </section>`;
}
