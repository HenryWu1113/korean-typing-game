import type { Entry, Register } from '../game/level';

export interface ContentEntry extends Entry {
  /** 不隨韓文或中文修改而變，供存檔辨識。 */
  id: string;
  /** 半語、해요體；單字沒有口吻之分時為 null。 */
  register: Register | null;
  /** 所屬場景的名稱，由 entriesFor 填入。 */
  scene: string;
  kind: '單字' | '句子';
  /** 這個詞條是怎麼選進來的。 */
  source: string;
  /** 辭典：韓國語基礎辭典收錄且意思相符。口語：辭典未載此用法，但日常通用，尚未經母語者確認。未確認：自行編寫的句子，尚未經母語者確認。 */
  checked: '辭典' | '口語' | '未確認';
  note?: string;
}

/** 建立某個場景的詞條；id 會加上場景的 id。 */
export function entriesFor(scene: { id: string; name: string }) {
  const word = (id: string, korean: string, meaning: string, extra: Partial<ContentEntry> = {}): ContentEntry => ({
    id: `${scene.id}/${id}`,
    korean,
    meaning,
    register: null,
    scene: scene.name,
    kind: '單字',
    source: '自行挑選',
    checked: '辭典',
    ...extra,
  });
  const sentence = (id: string, korean: string, meaning: string, register: Register, note?: string): ContentEntry =>
    word(id, korean, meaning, { register, kind: '句子', source: '自行編寫', checked: '未確認', ...(note ? { note } : {}) });
  return { word, sentence };
}
