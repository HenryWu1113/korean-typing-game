/** 解鎖順序：依場景清單由前往後，過了前一關才開放下一關；場景若有 Boss 戰，排在該場景的關卡之後。 */
export type LevelStatus = 'cleared' | 'open' | 'locked';

interface Stage {
  readonly id: string;
}

type Scenes = readonly { readonly levels: readonly Stage[]; readonly boss?: Stage }[];

const levelIds = (scenes: Scenes) => scenes.flatMap(({ levels, boss }) => [...levels, ...(boss ? [boss] : [])].map(({ id }) => id));

export function levelStatus(scenes: Scenes, cleared: readonly string[], id: string): LevelStatus {
  if (cleared.includes(id)) return 'cleared';
  const ids = levelIds(scenes);
  const index = ids.indexOf(id);
  return index === 0 || cleared.includes(ids[index - 1]!) ? 'open' : 'locked';
}

/** 第一個還沒過的關卡；全部過關時為 null。 */
export const nextLevelId = (scenes: Scenes, cleared: readonly string[]): string | null =>
  levelIds(scenes).find((id) => !cleared.includes(id)) ?? null;
