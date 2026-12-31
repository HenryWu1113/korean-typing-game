import type { Entry, Register } from '../game/level';

export interface ContentEntry extends Entry {
  /** 不隨韓文或中文修改而變，供存檔辨識。 */
  id: string;
  /** 半語、해요體；單字沒有口吻之分時為 null。 */
  register: Register | null;
  scene: '校門口小吃攤' | '便利商店' | '咖啡廳';
  kind: '單字' | '句子';
  /** 這個詞條是怎麼選進來的。 */
  source: string;
  /** 辭典：韓國語基礎辭典收錄且意思相符。口語：辭典未載此用法，但日常通用，尚未經母語者確認。未確認：自行編寫的句子，尚未經母語者確認。 */
  checked: '辭典' | '口語' | '未確認';
  note?: string;
}
