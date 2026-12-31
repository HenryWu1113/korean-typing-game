/** 解鎖順序：依場景清單由前往後，過了前一個挑戰才開放下一個；每個場景的 Boss 戰排在該場景的關卡之後。 */
export type LevelStatus = 'cleared' | 'open' | 'locked';

interface Challenge {
  readonly id: string;
}

type Scenes = readonly { readonly levels: readonly Challenge[]; readonly boss: Challenge }[];

const challengeIds = (scenes: Scenes) => scenes.flatMap(({ levels, boss }) => [...levels, boss].map(({ id }) => id));

/** opened：不論順序都維持開放的關卡，見存檔的 opened。 */
export function levelStatus(scenes: Scenes, cleared: readonly string[], id: string, opened: readonly string[] = []): LevelStatus {
  if (cleared.includes(id)) return 'cleared';
  if (opened.includes(id)) return 'open';
  const ids = challengeIds(scenes);
  const index = ids.indexOf(id);
  return index === 0 || cleared.includes(ids[index - 1]!) ? 'open' : 'locked';
}

/** 建議接著玩的關卡：玩到最遠的那一關之後，都過了才回頭補前面沒過的；全部過關時為 null。 */
export function nextLevelId(scenes: Scenes, cleared: readonly string[]): string | null {
  const ids = challengeIds(scenes);
  const furthest = Math.max(-1, ...cleared.map((id) => ids.indexOf(id)));
  return ids[furthest + 1] ?? ids.find((id) => !cleared.includes(id)) ?? null;
}

/** 還有幾個挑戰沒過關；0 代表全部完成。 */
export const challengesLeft = (scenes: Scenes, cleared: readonly string[]): number =>
  challengeIds(scenes).filter((id) => !cleared.includes(id)).length;
