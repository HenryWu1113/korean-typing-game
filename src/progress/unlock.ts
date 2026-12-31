/** 關卡的解鎖順序：依場景清單由前往後，過了前一關才開放下一關。 */
export type LevelStatus = 'cleared' | 'open' | 'locked';

type Scenes = readonly { readonly levels: readonly { readonly id: string }[] }[];

const levelIds = (scenes: Scenes) => scenes.flatMap((scene) => scene.levels.map((level) => level.id));

export function levelStatus(scenes: Scenes, cleared: readonly string[], id: string): LevelStatus {
  if (cleared.includes(id)) return 'cleared';
  const ids = levelIds(scenes);
  const index = ids.indexOf(id);
  return index === 0 || cleared.includes(ids[index - 1]!) ? 'open' : 'locked';
}

/** 第一個還沒過的關卡；全部過關時為 null。 */
export const nextLevelId = (scenes: Scenes, cleared: readonly string[]): string | null =>
  levelIds(scenes).find((id) => !cleared.includes(id)) ?? null;
