/**
 * 咖啡廳四個關卡的詞條與 Boss 戰的對話，第一版的最後一個場景。要增刪直接改下面的清單；id 用於存檔，發布後不可更改。
 * 單字於 2027-01-01 逐一查過國立國語院「韓國語基礎辭典」（krdict.korean.go.kr）；中文意思為自行撰寫。
 * 句子與對話為自行編寫，尚未經母語者確認。
 */
import type { ContentEntry } from './entry';
import type { SceneContent } from './scenes';
import type { Register } from '../game/level';

const word = (id: string, korean: string, meaning: string, extra: Partial<ContentEntry> = {}): ContentEntry => ({
  id: `cafe/${id}`,
  korean,
  meaning,
  register: null,
  scene: '咖啡廳',
  kind: '單字',
  source: '自行挑選',
  checked: '辭典',
  ...extra,
});

const sentence = (id: string, korean: string, meaning: string, register: Register, note?: string): ContentEntry =>
  word(id, korean, meaning, { register, kind: '句子', source: '自行編寫', checked: '未確認', ...(note ? { note } : {}) });

/** 關卡與 Boss 戰都會用到的句子。 */
const ONE_ICED_AMERICANO = sentence('one-iced-americano', '아아 한 잔 주세요', '請給我一杯冰美式', '해요體');
const FOR_HERE = sentence('for-here', '먹고 갈게요', '我要內用', '해요體', '直譯是「吃完再走」；喝飲料也這樣說。');
const WHICH_IS_GOOD = sentence('which-is-good', '어떤 게 맛있어요?', '哪個好吃？', '해요體');
const HAVE_WIFI = sentence('have-wifi', '와이파이 돼요?', '有 Wi-Fi 可以用嗎？', '해요體');

export const CAFE_SCENE: SceneContent = {
  id: 'cafe',
  name: '咖啡廳',
  levels: [
    {
      id: 'cafe-1',
      name: '看菜單',
      entries: [
        word('menu', '메뉴', '菜單'),
        word('coffee', '커피', '咖啡'),
        word('latte', '라떼', '拿鐵', { note: '標準寫法是라테，但店裡幾乎都寫라떼；辭典兩者都收。' }),
        word('green-tea', '녹차', '綠茶'),
        word('juice', '주스', '果汁'),
        word('strawberry', '딸기', '草莓'),
        word('cake', '케이크', '蛋糕'),
        word('shaved-ice', '빙수', '刨冰'),
        word('sandwich', '샌드위치', '三明治'),
      ],
    },
    {
      id: 'cafe-2',
      name: '點餐',
      entries: [
        word('order', '주문', '點餐、訂購'),
        word('takeout', '포장', '外帶、打包'),
        word('cup', '컵', '杯子'),
        word('syrup', '시럽', '糖漿'),
        word('sugar', '설탕', '砂糖'),
        word('coupon', '쿠폰', '優惠券、集點卡'),
        word('pager', '진동벨', '取餐呼叫器', { checked: '口語', note: '辭典未收錄；餐點好了會震動的呼叫器，店裡通用的說法。' }),
        ONE_ICED_AMERICANO,
        FOR_HERE,
        WHICH_IS_GOOD,
      ],
    },
    {
      id: 'cafe-3',
      name: '找位子',
      entries: [
        word('seat', '자리', '位子'),
        word('window-side', '창가', '窗邊'),
        word('chair', '의자', '椅子'),
        word('outlet', '콘센트', '插座'),
        word('restroom', '화장실', '洗手間'),
        word('password', '비밀번호', '密碼'),
        sentence('is-this-seat-taken', '여기 자리 있어요?', '這裡有人坐嗎？', '해요體'),
        sentence('save-me-a-seat', '자리 좀 맡아 줘', '幫我占一下位子', '半語'),
        HAVE_WIFI,
      ],
    },
    {
      id: 'cafe-4',
      name: '和朋友聊天',
      entries: [
        word('these-days', '요즘', '最近'),
        word('plans', '약속', '約會、約定'),
        word('weekend', '주말', '週末'),
        word('movie', '영화', '電影'),
        word('photo', '사진', '照片'),
        word('chitchat', '수다', '閒聊'),
        sentence('how-have-you-been', '요즘 어떻게 지내?', '最近過得怎麼樣？', '半語'),
        sentence('try-a-bite', '한 입 먹어 볼래?', '要不要吃一口看看？', '半語'),
        sentence('no-way', '헐, 진짜?', '天啊，真的假的？', '半語', '헐是年輕人驚訝時常用的感嘆詞，辭典未收錄。'),
      ],
    },
  ],
  boss: {
    id: 'cafe-boss',
    opponent: '咖啡師',
    turns: [
      {
        line: { korean: '어서 오세요! 주문하시겠어요?', meaning: '歡迎光臨！要點餐了嗎？' },
        reply: ONE_ICED_AMERICANO,
      },
      {
        line: { korean: '드시고 가세요, 아니면 포장해 드릴까요?', meaning: '內用，還是幫您外帶？' },
        reply: FOR_HERE,
      },
      {
        line: { korean: '케이크도 오늘 구웠는데, 하나 어떠세요?', meaning: '蛋糕也是今天剛烤的，來一塊怎麼樣？' },
        reply: WHICH_IS_GOOD,
      },
      {
        line: { korean: '딸기 케이크가 제일 잘 나가요. 편한 자리에 앉아 계시면 가져다드릴게요.', meaning: '草莓蛋糕賣得最好。您先找喜歡的位子坐，我幫您送過去。' },
        reply: HAVE_WIFI,
      },
      {
        line: { korean: '네, 비밀번호는 영수증에 있어요. 그런데 한국어 진짜 잘하시네요!', meaning: '可以，密碼在收據上。話說，您韓文說得真好！' },
        reply: sentence('boss-still-learning', '아직 배우고 있어요', '我還在學', '해요體'),
      },
      {
        line: { korean: '벌써 문 닫을 시간이네요. 커피랑 케이크는 어떠셨어요?', meaning: '已經要打烊了呢。咖啡和蛋糕還喜歡嗎？' },
        reply: sentence('boss-it-was-delicious', '정말 맛있었어요', '真的很好吃', '해요體'),
      },
      {
        line: { korean: '다행이네요! 밤길 조심히 가세요.', meaning: '那就好！晚上回家路上小心。' },
        reply: sentence('boss-come-again', '또 올게요', '我會再來的', '해요體'),
      },
    ],
    retry: { korean: '죄송해요, 잘 못 들었어요. 뭐라고 하셨어요?', meaning: '不好意思，我沒聽清楚。您說什麼？' },
    closing: { korean: '네, 또 오세요! 한국어 공부도 파이팅!', meaning: '好，歡迎再來！韓文也要加油喔！' },
  },
};
