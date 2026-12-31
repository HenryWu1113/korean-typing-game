/** 經驗值與玩家等級的顯示，關卡、Boss 戰的結果畫面與選關畫面共用。 */
import { POWER_UP_TEXT } from '../game/power-ups';
import type { PlayerLevel, XpGain } from '../progress/player-level';

const bar = ({ earned, needed }: PlayerLevel) =>
  `<span class="xp-bar" aria-hidden="true"><i style="width: ${(earned / needed) * 100}%"></i></span>`;

const toNext = ({ level, earned, needed }: PlayerLevel) => `再 ${needed - earned} 經驗值升到等級 ${level + 1}`;

export const playerLevelLine = (now: PlayerLevel) =>
  `<p class="player-level"><b>玩家等級 ${now.level}</b>${bar(now)}<span>${toNext(now)}</span></p>`;

/** 結果畫面中獲得的經驗值；升級時慶祝並說明解鎖了什麼。 */
export function xpView({ gained, now, leveledUp, unlocked }: XpGain): string {
  const unlocks = unlocked.map((kind) => {
    const { name, icon, first } = POWER_UP_TEXT[kind];
    return `<p><span class="icon" aria-hidden="true">${icon}</span> 解鎖強化「<b>${name}</b>」：${first}。之後的三選一會出現</p>`;
  });
  return `
    <div class="xp">
      ${leveledUp ? `<div class="level-up" role="status"><h2>升級！玩家等級 ${now.level}</h2>${unlocks.join('')}</div>` : ''}
      <p><b class="gained">經驗值 +${gained}</b></p>
      ${playerLevelLine(now)}
    </div>`;
}
