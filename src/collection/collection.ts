/** 單字圖鑑的內容：由場景清單與熟練度推導，不另外存檔。不依賴畫面。 */
import type { ContentEntry } from '../content/entry';
import type { SceneContent } from '../content/scenes';
import type { Mastery, Stage } from '../progress/mastery';

export interface MetEntry {
  entry: ContentEntry;
  mastery: Mastery;
}

export interface SceneCollection {
  id: string;
  name: string;
  /** 遇過的詞條。沒遇過的只算進 total，內容不往外傳，畫面就不可能洩漏。 */
  met: readonly MetEntry[];
  total: number;
}

export type StatusFilter = 'all' | Stage | 'troubled';

export interface CollectionFilter {
  /** null 代表所有場景。 */
  sceneId: string | null;
  status: StatusFilter;
}

/** 常錯程度到這裡才算常錯：漏掉過一次，或不只一次出現時打錯。 */
const TROUBLED_FROM = 2;

export const isTroubled = ({ trouble }: Mastery): boolean => trouble >= TROUBLED_FROM;

/** 只收關卡的詞條；Boss 戰專用的回應不記錄熟練度，算進來就永遠收集不滿。 */
export const collect = (scenes: readonly SceneContent[], mastery: Readonly<Record<string, Mastery>>): SceneCollection[] =>
  scenes.map(({ id, name, levels }) => {
    const entries = levels.flatMap((level) => level.entries);
    const met = entries
      .filter((entry) => Object.hasOwn(mastery, entry.id))
      .map((entry) => ({ entry, mastery: mastery[entry.id]! }));
    return { id, name, met, total: entries.length };
  });

/** 依提示階段或常錯篩選時，沒有符合詞條的場景不列出。 */
export function filterCollection(scenes: readonly SceneCollection[], { sceneId, status }: CollectionFilter): SceneCollection[] {
  const chosen = scenes.filter((scene) => sceneId === null || scene.id === sceneId);
  if (status === 'all') return chosen;
  return chosen.map((scene) => ({ ...scene, met: matching(scene.met, status) })).filter((scene) => scene.met.length > 0);
}

function matching(met: readonly MetEntry[], status: Stage | 'troubled'): MetEntry[] {
  if (status !== 'troubled') return met.filter(({ mastery }) => mastery.stage === status);
  return met.filter(({ mastery }) => isTroubled(mastery)).sort((a, b) => b.mastery.trouble - a.mastery.trouble);
}
