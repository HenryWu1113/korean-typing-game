/**
 * 新手場景「校門口小吃攤」四個關卡的詞條，每關教一種組合，content.test.ts 會檢查詞條符合該關重點。
 * id 用於存檔，發布後不可更改。單字於 2027-01-01 逐一查過國立國語院「韓國語基礎辭典」（krdict.korean.go.kr）；中文意思為自行撰寫。
 */
import type { ContentEntry } from './entry';
import type { SceneContent } from './scenes';

const word = (id: string, korean: string, meaning: string): ContentEntry => ({
  id: `snack-stall/${id}`,
  korean,
  meaning,
  register: null,
  scene: '校門口小吃攤',
  kind: '單字',
  source: '自行挑選',
  checked: '辭典',
});

export const SNACK_STALL_SCENE: SceneContent = {
  id: 'snack-stall',
  name: '校門口小吃攤',
  timeScale: 1.25,
  levels: [
    {
      id: 'snack-stall-1',
      name: '子音＋母音',
      focus: '左手按子音，右手按母音，一個子音加一個母音就是一個音節。ㄴ 加 ㅗ 就是 노。',
      entries: [
        word('hat', '모자', '帽子'),
        word('bus', '버스', '公車'),
        word('store', '가게', '店、店鋪'),
        word('child', '아이', '小孩'),
        word('song', '노래', '歌、歌曲'),
        word('tofu', '두부', '豆腐'),
        word('cheese', '치즈', '起司'),
      ],
    },
    {
      id: 'snack-stall-2',
      name: '加上終聲',
      focus: '有些音節底下還有一個子音，叫做終聲，最後才按。바 再加上 ㅂ 就是 밥。',
      entries: [
        word('rice', '밥', '飯'),
        word('home', '집', '家、房子'),
        word('school-bag', '가방', '包包、書包'),
        word('friend', '친구', '朋友'),
        word('sundae', '순대', '韓式血腸'),
        word('fish-cake', '어묵', '魚板'),
      ],
    },
    {
      id: 'snack-stall-3',
      name: '雙子音與複合母音',
      focus: 'ㄲ、ㄸ 這類雙子音要按住 Shift 再按。ㅘ 這類複合母音則連按兩個母音：ㅗ 再 ㅏ。',
      entries: [
        word('rice-cake', '떡', '年糕'),
        word('rabbit', '토끼', '兔子'),
        word('flower', '꽃', '花'),
        word('apple', '사과', '蘋果'),
        word('phone', '전화', '電話'),
        word('pig', '돼지', '豬'),
      ],
    },
    {
      id: 'snack-stall-4',
      name: '短單字混合',
      focus: '前三關學的都會出現。不用急，看著亮起來的鍵，一個音節一個音節打。',
      entries: [
        word('tteokbokki', '떡볶이', '辣炒年糕'),
        word('fried-food', '튀김', '炸物'),
        word('ramyeon', '라면', '泡麵、拉麵'),
        word('school', '학교', '學校'),
        word('eraser', '지우개', '橡皮擦'),
        word('kimchi', '김치', '泡菜'),
      ],
    },
  ],
};
