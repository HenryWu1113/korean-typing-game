/** 地圖上的場景，依遊玩順序排列。新增場景時加進 SCENES 即可，選關、解鎖與複習都由這份清單決定。 */
import { CONVENIENCE_STORE_SCENE } from './convenience-store';
import type { ContentEntry } from './entry';

export interface LevelContent {
  /** 用於存檔，發布後不可更改。 */
  id: string;
  name: string;
  /** 這一關的新詞條。 */
  entries: readonly ContentEntry[];
}

export interface SceneContent {
  id: string;
  name: string;
  levels: readonly LevelContent[];
}

export const SCENES: readonly SceneContent[] = [CONVENIENCE_STORE_SCENE];

/** 在這一關之前出現過的所有詞條，供複習使用。 */
export function earlierEntries(levelId: string): ContentEntry[] {
  const levels = SCENES.flatMap((scene) => scene.levels);
  return levels.slice(0, levels.findIndex((level) => level.id === levelId)).flatMap((level) => level.entries);
}
