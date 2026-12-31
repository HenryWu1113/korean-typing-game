/** 玩家等級的規則：每玩一關得到多少經驗值、升級門檻與解鎖的強化。不依賴畫面。 */
import { STARTER_POWER_UPS, type PowerUp } from '../game/power-ups';
import type { ProgressStore } from './store';

/** 一關或一場 Boss 戰的結果。 */
export interface Played {
  /** 消除的詞條或打完的回應總共幾鍵。 */
  strokes: number;
  won: boolean;
}

export interface PlayerLevel {
  level: number;
  /** 在目前等級已累積多少。 */
  earned: number;
  /** 從目前等級升到下一級總共需要多少。 */
  needed: number;
}

export interface XpGain {
  gained: number;
  now: PlayerLevel;
  leveledUp: boolean;
  /** 這次解鎖的強化。 */
  unlocked: PowerUp[];
}

/** 一關約 70 到 150 鍵，因此過關約得 120 到 200，失敗則看打了多少。 */
const PLAYED_XP = 20;
const WON_XP = 30;

/** 從等級 1 起，每升一級所需的經驗值；之後每級都和 LATER 一樣。 */
const NEEDED = [220, 430, 650];
const LATER = 800;

const UNLOCKS: readonly { level: number; kind: PowerUp }[] = [
  { level: 2, kind: 'freeze' },
  { level: 3, kind: 'autoFinal' },
  { level: 4, kind: 'crit' },
];

export const xpFor = ({ strokes, won }: Played): number => PLAYED_XP + strokes + (won ? WON_XP : 0);

export function playerLevel(xp: number): PlayerLevel {
  let earned = xp;
  for (const [index, needed] of NEEDED.entries()) {
    if (earned < needed) return { level: index + 1, earned, needed };
    earned -= needed;
  }
  return { level: NEEDED.length + 1 + Math.floor(earned / LATER), earned: earned % LATER, needed: LATER };
}

/** 這個玩家等級可以取得的所有強化。 */
export const powerUpsAt = (level: number): PowerUp[] => [
  ...STARTER_POWER_UPS,
  ...UNLOCKS.filter((unlock) => unlock.level <= level).map(({ kind }) => kind),
];

/** 一關結束時呼叫一次，當下就存檔。 */
export function earnXp(progress: ProgressStore, played: Played): XpGain {
  const gained = xpFor(played);
  progress.addXp(gained);
  // 存檔時會一併讀入其他分頁得到的經驗值，因此存完才往回推。
  const before = playerLevel(progress.xp - gained).level;
  const now = playerLevel(progress.xp);
  return {
    gained,
    now,
    leveledUp: now.level > before,
    unlocked: powerUpsAt(now.level).filter((kind) => !powerUpsAt(before).includes(kind)),
  };
}
