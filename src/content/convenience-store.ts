/**
 * 便利商店四個關卡的詞條與 Boss 戰的對話。要增刪直接改下面的清單；id 用於存檔，發布後不可更改。
 * 單字於 2026-12-31 與 2027-01-01 逐一查過國立國語院「韓國語基礎辭典」（krdict.korean.go.kr）；中文意思為自行撰寫。
 * 句子與對話為自行編寫，尚未經母語者確認。
 */
import type { ContentEntry } from './entry';
import type { SceneContent } from './scenes';
import type { Register } from '../game/level';

const word = (id: string, korean: string, meaning: string, extra: Partial<ContentEntry> = {}): ContentEntry => ({
  id: `convenience-store/${id}`,
  korean,
  meaning,
  register: null,
  scene: '便利商店',
  kind: '單字',
  source: '自行挑選',
  checked: '辭典',
  ...extra,
});

const sentence = (id: string, korean: string, meaning: string, register: Register): ContentEntry =>
  word(id, korean, meaning, { register, kind: '句子', source: '自行編寫', checked: '未確認' });

/** 關卡與 Boss 戰都會用到的句子。 */
const PAY_BY_CARD = sentence('pay-by-card', '카드로 할게요', '我用卡付', '해요體');
const CHOPSTICKS_TOO = sentence('chopsticks-too', '젓가락도 주세요', '也請給我筷子', '해요體');

export const CONVENIENCE_STORE_SCENE: SceneContent = {
  id: 'convenience-store',
  name: '便利商店',
  levels: [
    {
      id: 'convenience-store-1',
      name: '零食架',
      entries: [
        word('water', '물', '水'),
        word('milk', '우유', '牛奶'),
        word('bread', '빵', '麵包'),
        word('snack', '과자', '餅乾、零食'),
        word('gum', '껌', '口香糖'),
        word('cola', '콜라', '可樂'),
        word('candy', '사탕', '糖果'),
        word('gimbap', '김밥', '紫菜飯捲'),
        word('umbrella', '우산', '雨傘'),
      ],
    },
    {
      id: 'convenience-store-2',
      name: '宵夜時間',
      entries: [
        word('beer', '맥주', '啤酒'),
        word('ice', '얼음', '冰塊'),
        word('lunch-box', '도시락', '便當'),
        word('cup-noodles', '컵라면', '杯麵'),
        word('chocolate', '초콜릿', '巧克力'),
        word('tissue', '휴지', '衛生紙'),
        word('straw', '빨대', '吸管'),
        word('iced-americano', '아아', '冰美式', { checked: '口語', note: '아이스 아메리카노的縮寫；辭典只收同形的感嘆詞。' }),
      ],
    },
    {
      id: 'convenience-store-3',
      name: '排隊結帳',
      entries: [
        word('chopsticks', '젓가락', '筷子'),
        word('receipt', '영수증', '收據、發票'),
        word('bag', '봉투', '袋子', { checked: '口語', note: '辭典釋義為信封、紙袋；結帳時指購物袋。' }),
        word('card', '카드', '信用卡、卡片'),
        word('cash', '현금', '現金'),
        word('checkout', '계산', '結帳、計算'),
        sentence('need-a-bag', '봉투 필요하세요?', '需要袋子嗎？', '해요體'),
        PAY_BY_CARD,
        sentence('what-to-eat', '뭐 먹을래?', '你要吃什麼？', '半語'),
      ],
    },
    {
      id: 'convenience-store-4',
      name: '和朋友來一趟',
      entries: [
        word('discount', '할인', '打折'),
        word('sold-out', '품절', '賣完了'),
        word('convenience-store', '편의점', '便利商店'),
        word('triangle-gimbap', '삼각김밥', '三角飯糰', { checked: '口語', note: '辭典未收錄這個複合詞，便利商店的通用品名。' }),
        sentence('heat-this-up', '이거 데워 주세요', '這個請幫我加熱', '해요體'),
        CHOPSTICKS_TOO,
        sentence('my-treat', '내가 살게', '我請客', '半語'),
        sentence('go-to-store', '편의점 갈래?', '要不要去便利商店？', '半語'),
        sentence('really-good', '이거 진짜 맛있어', '這個真的很好吃', '半語'),
      ],
    },
  ],
  boss: {
    id: 'convenience-store-boss',
    opponent: '店員',
    turns: [
      {
        line: { korean: '어서 오세요. 뭐 찾으시는 거 있으세요?', meaning: '歡迎光臨。在找什麼嗎？' },
        reply: sentence('boss-any-triangle-gimbap', '삼각김밥 있어요?', '有三角飯糰嗎？', '해요體'),
      },
      {
        line: { korean: '죄송해요, 지금 품절이에요. 도시락은 어떠세요?', meaning: '抱歉，現在賣完了。便當怎麼樣？' },
        reply: sentence('boss-lunch-box-then', '도시락으로 할게요', '那我要便當', '해요體'),
      },
      {
        line: { korean: '도시락 데워 드릴까요?', meaning: '便當要幫您加熱嗎？' },
        reply: sentence('boss-yes-heat-it', '네, 데워 주세요', '好，請幫我加熱', '해요體'),
      },
      {
        line: { korean: '더 필요하신 건 없으세요?', meaning: '還需要什麼嗎？' },
        reply: CHOPSTICKS_TOO,
      },
      {
        line: { korean: '네, 여기 있습니다. 봉투 필요하세요?', meaning: '好的，在這裡。需要袋子嗎？' },
        reply: sentence('boss-no-thanks', '아니요, 괜찮아요', '不用，沒關係', '해요體'),
      },
      {
        line: { korean: '총 4,500원입니다. 계산은 어떻게 하시겠어요?', meaning: '一共 4,500 韓元。要怎麼付款？' },
        reply: PAY_BY_CARD,
      },
      {
        line: { korean: '영수증 여기 있습니다. 맛있게 드세요!', meaning: '這是您的收據。請慢用！' },
        reply: sentence('boss-goodbye', '수고하세요', '辛苦了（離開時對店員說）', '해요體'),
      },
    ],
    retry: { korean: '네? 다시 한번 말씀해 주시겠어요?', meaning: '嗯？可以請您再說一次嗎？' },
    closing: { korean: '감사합니다. 또 오세요!', meaning: '謝謝，歡迎再來！' },
  },
};
