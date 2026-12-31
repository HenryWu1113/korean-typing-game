/** 熟練度的規則：升階、退階、每日計次與複習的優先順序。不依賴畫面，日期由外部傳入。 */
import { shuffle } from '../game/random';

/** 提示階段。1：韓文、中文與下一鍵提示；2：韓文與中文；3：只顯示中文。 */
export type Stage = 1 | 2 | 3;

/** 玩家對一個詞條的熟練度。有這份紀錄就代表遇過該詞條。 */
export interface Mastery {
  readonly stage: Stage;
  /** 在目前階段已累計幾次一鍵不錯。 */
  readonly progress: number;
  /** 最近一次計次的日期，以及當天已計過的關卡。 */
  readonly countedOn: string | null;
  readonly countedLevels: readonly string[];
  /** 常錯程度，0 到 MAX_TROUBLE；打錯與漏掉會增加，一鍵不錯會減少。 */
  readonly trouble: number;
}

export const NEW_MASTERY: Mastery = { stage: 1, progress: 0, countedOn: null, countedLevels: [], trouble: 0 };

export const FLAWLESS_PER_STAGE = 2;
/** 設上限，常錯的詞條練熟後才不會一直霸占複習。 */
export const MAX_TROUBLE = 6;
const TROUBLE_WHEN_LANDED = 2;

/** 一鍵不錯地完成。date 為玩家當地的日期，見 localDate。 */
export function completedFlawlessly(mastery: Mastery, levelId: string, date: string): Mastery {
  const eased = { ...mastery, trouble: Math.max(0, mastery.trouble - 1) };
  const today = mastery.countedOn === date ? mastery.countedLevels : [];
  if (mastery.stage === 3 || today.includes(levelId)) return eased;
  const counted = { ...eased, countedOn: date, countedLevels: [...today, levelId] };
  return mastery.progress + 1 < FLAWLESS_PER_STAGE
    ? { ...counted, progress: mastery.progress + 1 }
    : { ...counted, stage: mastery.stage === 1 ? 2 : 3, progress: 0 };
}

export function landed(mastery: Mastery): Mastery {
  const troubled = { ...mastery, trouble: Math.min(MAX_TROUBLE, mastery.trouble + TROUBLE_WHEN_LANDED) };
  return mastery.stage === 1 ? troubled : { ...troubled, stage: mastery.stage === 3 ? 2 : 1, progress: 0 };
}

/** 同一次出現不論打錯幾鍵，只呼叫一次。 */
export const mistyped = (mastery: Mastery): Mastery => ({
  ...mastery,
  trouble: Math.min(MAX_TROUBLE, mastery.trouble + 1),
});

/** 玩家電腦的當地日期，例如 2027-01-04。 */
export function localDate(now: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** 常錯或漏掉的排在前面，其餘隨機。 */
export const reviewOrder = <T>(entries: readonly T[], masteryOf: (entry: T) => Mastery, random: () => number): T[] =>
  shuffle(entries, random).sort((a, b) => masteryOf(b).trouble - masteryOf(a).trouble);

/** 讀取存檔中的一筆紀錄；內容不合理時回傳 null。不認得的欄位原樣留著。 */
export function parseMastery(value: unknown): Mastery | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const { stage, progress, countedOn, countedLevels, trouble } = value as Record<string, unknown>;
  const within = (n: unknown, max: number) => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= max;
  const valid =
    (stage === 1 || stage === 2 || stage === 3) &&
    within(progress, FLAWLESS_PER_STAGE - 1) &&
    (countedOn === null || typeof countedOn === 'string') &&
    Array.isArray(countedLevels) &&
    countedLevels.every((id) => typeof id === 'string') &&
    within(trouble, MAX_TROUBLE);
  return valid ? (value as Mastery) : null;
}
