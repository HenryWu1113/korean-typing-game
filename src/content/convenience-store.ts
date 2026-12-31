/**
 * 便利商店的單字。要增刪直接改下面的清單。
 * 2026-12-31 逐一查過國立國語院「韓國語基礎辭典」（krdict.korean.go.kr）；中文意思為自行撰寫。
 */
import type { ContentEntry } from './entry';

const word = (korean: string, meaning: string, extra: Partial<ContentEntry> = {}): ContentEntry => ({
  korean,
  meaning,
  register: null,
  scene: '便利商店',
  kind: '單字',
  source: '自行挑選',
  checked: '辭典',
  ...extra,
});

export const CONVENIENCE_STORE: ContentEntry[] = [
  word('물', '水'),
  word('우유', '牛奶'),
  word('빵', '麵包'),
  word('과자', '餅乾、零食'),
  word('껌', '口香糖'),
  word('콜라', '可樂'),
  word('맥주', '啤酒'),
  word('얼음', '冰塊'),
  word('도시락', '便當'),
  word('컵라면', '杯麵'),
  word('김밥', '紫菜飯捲'),
  word('초콜릿', '巧克力'),
  word('휴지', '衛生紙'),
  word('우산', '雨傘'),
  word('젓가락', '筷子'),
  word('영수증', '收據、發票'),
  word('할인', '打折'),
  word('품절', '賣完了'),
  word('삼각김밥', '三角飯糰', { checked: '口語', note: '辭典未收錄這個複合詞，便利商店的通用品名。' }),
  word('봉투', '袋子', { checked: '口語', note: '辭典釋義為信封、紙袋；結帳時指購物袋。' }),
  word('아아', '冰美式', { checked: '口語', note: '아이스 아메리카노的縮寫；辭典只收同形的感嘆詞。' }),
];
