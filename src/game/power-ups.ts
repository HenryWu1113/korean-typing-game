/** 波次結束後三選一的強化。效果只到該關卡結束，由 level.ts 套用。 */
import { random } from './random';

export type PowerUp = 'slow' | 'chain' | 'shield' | 'heal' | 'comboBonus' | 'freeze' | 'autoFinal' | 'crit';

/** 各強化取得的次數；護盾則是還剩幾次可以抵擋。 */
export type PowerUps = Readonly<Record<PowerUp, number>>;

export const NO_POWER_UPS: PowerUps = { slow: 0, chain: 0, shield: 0, heal: 0, comboBonus: 0, freeze: 0, autoFinal: 0, crit: 0 };

/** 一開始就能取得的；其餘隨玩家等級解鎖，見 player-level.ts。 */
export const STARTER_POWER_UPS: readonly PowerUp[] = ['slow', 'chain', 'shield', 'heal', 'comboBonus'];
const OFFER_COUNT = 3;

/** 每取得一次慢動作，落地所需時間增加的比例。 */
const SLOW_RATIO = 0.3;
/** 按鍵數達到這個數字就算長單字，例如 도시락。 */
export const LONG_ENTRY_STROKES = 7;
const COMBO_BONUS = 2;
/** 每累積幾連擊觸發一次冰凍。 */
const FREEZE_EVERY = 15;
const FREEZE_SECONDS = 2;
/** 冰凍每多取得一次，多停住的秒數。 */
const EXTRA_FREEZE_SECONDS = 1;

export const fallTimeScale = (owned: PowerUps) => 1 + SLOW_RATIO * owned.slow;
export const comboBonus = (owned: PowerUps, combo: number) => COMBO_BONUS * owned.comboBonus * combo;

/** 這個連擊數觸發的冰凍要停住幾秒；沒有觸發時為 0。 */
export const freezeSeconds = ({ freeze }: PowerUps, combo: number) =>
  freeze > 0 && combo > 0 && combo % FREEZE_EVERY === 0 ? FREEZE_SECONDS + EXTRA_FREEZE_SECONDS * (freeze - 1) : 0;

/** 從目前可取得的強化中抽三個不重複的。available 至少要有三種。 */
export function drawOffers(seed: number, available: readonly PowerUp[]): { offers: PowerUp[]; seed: number } {
  const pool = [...available];
  const offers: PowerUp[] = [];
  let state = seed;
  while (offers.length < OFFER_COUNT) {
    const roll = random(state);
    state = roll.seed;
    offers.push(...pool.splice(Math.floor(roll.value * pool.length), 1));
  }
  return { offers, seed: state };
}

/** 玩家看到的名稱與說明；已經有的強化說明再拿一次的效果，沒有 again 的只能取得一次。 */
export const POWER_UP_TEXT: Record<PowerUp, { name: string; icon: string; first: string; again?: string }> = {
  slow: { name: '慢動作', icon: '🐢', first: '詞條落得比較慢', again: '詞條落得更慢' },
  chain: { name: '連鎖爆炸', icon: '💥', first: '打完長單字，炸掉旁邊一個詞條', again: '每次多炸掉一個詞條' },
  shield: { name: '護盾', icon: '🛡️', first: '抵擋一次落地，不扣愛心', again: '再多抵擋一次落地' },
  heal: { name: '回血', icon: '💗', first: '馬上恢復一顆愛心', again: '馬上再恢復一顆愛心' },
  comboBonus: { name: '連擊加分', icon: '🔥', first: '連擊越高，打完詞條的分數越多', again: '連擊加的分數再提高' },
  freeze: { name: '冰凍', icon: '❄️', first: `每 ${FREEZE_EVERY} 連擊，全場停住 ${FREEZE_SECONDS} 秒`, again: `每次多停住 ${EXTRA_FREEZE_SECONDS} 秒` },
  autoFinal: { name: '自動終聲', icon: '✨', first: '自動填入終聲；靠它打完的詞條不計入熟練度' },
  crit: { name: '暴擊', icon: '⚡', first: '打完只看中文的詞條時，清除全場' },
};
