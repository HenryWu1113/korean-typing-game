/** 波次結束後三選一的強化。效果只到該關卡結束，由 level.ts 套用。 */
export type PowerUp = 'slow' | 'chain' | 'shield' | 'heal' | 'comboBonus';

/** 各強化取得的次數；護盾則是還剩幾次可以抵擋。 */
export type PowerUps = Readonly<Record<PowerUp, number>>;

export const NO_POWER_UPS: PowerUps = { slow: 0, chain: 0, shield: 0, heal: 0, comboBonus: 0 };

const ALL = Object.keys(NO_POWER_UPS) as PowerUp[];
const OFFER_COUNT = 3;

/** 每取得一次慢動作，落地所需時間增加的比例。 */
const SLOW_RATIO = 0.3;
/** 按鍵數達到這個數字就算長單字，例如 도시락。 */
export const LONG_ENTRY_STROKES = 7;
const COMBO_BONUS = 2;

export const fallTimeScale = (owned: PowerUps) => 1 + SLOW_RATIO * owned.slow;
export const comboBonus = (owned: PowerUps, combo: number) => COMBO_BONUS * owned.comboBonus * combo;

/** 從還有用的強化中抽三個不重複的。愛心全滿時不會出現回血。 */
export function drawOffers(seed: number, heartsFull: boolean): { offers: PowerUp[]; seed: number } {
  const pool = ALL.filter((kind) => kind !== 'heal' || !heartsFull);
  const offers: PowerUp[] = [];
  let state = seed;
  while (offers.length < OFFER_COUNT) {
    const roll = random(state);
    state = roll.seed;
    offers.push(...pool.splice(Math.floor(roll.value * pool.length), 1));
  }
  return { offers, seed: state };
}

/** mulberry32：同一個種子永遠得到同樣的結果，方便測試重現。 */
function random(seed: number): { value: number; seed: number } {
  const next = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(next ^ (next >>> 15), 1 | next);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return { value: ((t ^ (t >>> 14)) >>> 0) / 2 ** 32, seed: next };
}

/** 玩家看到的名稱與說明；已經有的強化說明再拿一次的效果。 */
export const POWER_UP_TEXT: Record<PowerUp, { name: string; icon: string; first: string; again: string }> = {
  slow: { name: '慢動作', icon: '🐢', first: '詞條落得比較慢', again: '詞條落得更慢' },
  chain: { name: '連鎖爆炸', icon: '💥', first: '打完長單字，炸掉旁邊一個詞條', again: '每次多炸掉一個詞條' },
  shield: { name: '護盾', icon: '🛡️', first: '抵擋一次落地，不扣愛心', again: '再多抵擋一次落地' },
  heal: { name: '回血', icon: '💗', first: '馬上恢復一顆愛心', again: '馬上再恢復一顆愛心' },
  comboBonus: { name: '連擊加分', icon: '🔥', first: '連擊越高，打完詞條的分數越多', again: '連擊加的分數再提高' },
};
