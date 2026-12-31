/** 地圖上的場景，依遊玩順序排列。新增場景時加進 SCENES，並在 src/scene/places 登記布景；選關、解鎖與複習都由這份清單決定。 */
import type { BossLine, BossTurn } from '../boss/battle';
import { CAFE_SCENE } from './cafe';
import { CONVENIENCE_STORE_SCENE } from './convenience-store';
import type { ContentEntry } from './entry';
import { SNACK_STALL_SCENE } from './snack-stall';

/** 場景的 id，也用來挑選 3D 布景。 */
export type SceneId = 'snack-stall' | 'convenience-store' | 'cafe';

export interface LevelContent {
  /** 用於存檔，發布後不可更改。 */
  id: string;
  name: string;
  /** 教學關卡的重點，開始前以一兩句話說明。 */
  focus?: string;
  /** 這一關的新詞條。 */
  entries: readonly ContentEntry[];
}

/** 一場 Boss 戰的對話。對方的台詞為自行編寫，尚未經母語者確認。 */
export interface BossContent {
  /** 用於存檔，發布後不可更改。 */
  id: string;
  /** 對方是誰，例如店員。 */
  opponent: string;
  /** 依序進行的對話。 */
  turns: readonly (BossTurn & { reply: ContentEntry })[];
  /** 玩家超時後，對方說的話。 */
  retry: BossLine;
  /** 玩家過關後，對方說的最後一句話。 */
  closing: BossLine;
}

export interface SceneContent {
  id: SceneId;
  name: string;
  /** 疊加在難度上的時間倍數，越大越慢；沒寫就是難度原本的節奏。 */
  timeScale?: number;
  levels: readonly LevelContent[];
  /** 打完所有關卡後的 Boss 戰；沒有時，打完最後一關就解鎖下一個場景。 */
  boss?: BossContent;
}

export const SCENES: readonly SceneContent[] = [SNACK_STALL_SCENE, CONVENIENCE_STORE_SCENE, CAFE_SCENE];

/** 在這一關之前出現過的所有詞條，供複習使用。 */
export function earlierEntries(levelId: string): ContentEntry[] {
  const levels = SCENES.flatMap((scene) => scene.levels);
  return levels.slice(0, levels.findIndex((level) => level.id === levelId)).flatMap((level) => level.entries);
}

/** 這一關可以複習的詞條：只取已過關的關卡，沒玩過前面場景的人不會遇到沒學過的詞條。 */
export function reviewEntries(levelId: string, cleared: readonly string[]): ContentEntry[] {
  const learned = SCENES.flatMap((scene) => scene.levels).filter((level) => cleared.includes(level.id));
  const known = new Set(learned.flatMap((level) => level.entries));
  return earlierEntries(levelId).filter((entry) => known.has(entry));
}
