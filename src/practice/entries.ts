/** 組字練習的詞條，由簡到難各示範一種組合。 */
export interface PracticeEntry {
  korean: string;
  meaning: string;
  focus: string;
}

export const PRACTICE_ENTRIES: PracticeEntry[] = [
  { korean: '우유', meaning: '牛奶', focus: '子音＋母音' },
  { korean: '물', meaning: '水', focus: '加上終聲' },
  { korean: '빵', meaning: '麵包', focus: '雙子音，要按住 Shift' },
  { korean: '과자', meaning: '餅乾、零食', focus: '複合母音，ㅘ 要按兩鍵' },
  { korean: '닭', meaning: '雞', focus: '複合終聲，ㄺ 要按兩鍵' },
  { korean: '이거 얼마예요?', meaning: '這個多少錢？', focus: '句子，空格要打，問號自動補上' },
];
