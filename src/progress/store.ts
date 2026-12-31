/** 玩家的長期進度，存在瀏覽器。所有進度都集中在這一份存檔。 */
import { parseMastery, type Mastery } from './mastery';

const STORAGE_KEY = 'korean-typing-game.progress';
/** 改變既有欄位的意義時才加一，並在 read 轉換舊資料；只新增欄位不必改。 */
const VERSION = 2;
/** 第 1 版時新手場景還沒有 Boss 戰，打完第 4 關就開放便利商店；當時已開放的不可重新鎖上。 */
const OPENED_IN_V1 = { after: 'snack-stall-4', level: 'convenience-store-1' };

export type ProgressStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** corrupt：存檔內容損壞，讀不到的部分從頭開始。unavailable：瀏覽器無法存取，進度只在這次有效。 */
export type ProgressProblem = 'corrupt' | 'unavailable';

export interface ProgressStore {
  /** 已過關的關卡與 Boss 戰 id。 */
  readonly cleared: readonly string[];
  /** 依舊規則已經開放的關卡，解鎖順序改變後仍維持開放。 */
  readonly opened: readonly string[];
  /** 以詞條 id 記錄的熟練度；沒有紀錄代表還沒遇過。 */
  readonly mastery: Readonly<Record<string, Mastery>>;
  /** 累積的經驗值，見 player-level.ts。 */
  readonly xp: number;
  readonly problem: ProgressProblem | null;
  markCleared(levelId: string): void;
  setMastery(entryId: string, mastery: Mastery): void;
  addXp(amount: number): void;
}

interface Saved {
  version: number;
  cleared: string[];
  opened?: string[];
  mastery?: Record<string, Mastery>;
  xp?: number;
  /** 不認得的欄位原樣留著，較新版本存的資料不會被舊版本弄丟。 */
  [field: string]: unknown;
}

type Change = (base: Saved) => Saved;

export function openProgress(storage: () => ProgressStorage = () => localStorage): ProgressStore {
  let { saved, problem } = read(storage);

  /** 還沒成功存進去的變更。 */
  let unsaved: Change[] = [];

  /** 先讀取最新內容再套用變更，同時開著的其他分頁所存的進度才不會被蓋掉；讀不到時以記憶體中的為準。 */
  function save(change: Change): void {
    unsaved.push(change);
    const latest = read(storage);
    saved = latest.problem === null ? unsaved.reduce((base, apply) => apply(base), latest.saved) : change(saved);
    try {
      storage().setItem(STORAGE_KEY, JSON.stringify(saved));
      unsaved = [];
    } catch {
      problem = 'unavailable';
    }
  }

  return {
    get cleared() {
      return saved.cleared;
    },
    get opened() {
      return saved.opened ?? [];
    },
    get mastery() {
      return saved.mastery ?? {};
    },
    get xp() {
      return saved.xp ?? 0;
    },
    get problem() {
      return problem;
    },
    markCleared(levelId) {
      save((base) => (base.cleared.includes(levelId) ? base : { ...base, cleared: [...base.cleared, levelId] }));
    },
    setMastery(entryId, mastery) {
      save((base) => ({ ...base, mastery: { ...base.mastery, [entryId]: mastery } }));
    },
    addXp(amount) {
      save((base) => ({ ...base, xp: (base.xp ?? 0) + amount }));
    },
  };
}

function read(storage: () => ProgressStorage): { saved: Saved; problem: ProgressProblem | null } {
  const empty: Saved = { version: VERSION, cleared: [] };
  let text: string | null;
  try {
    text = storage().getItem(STORAGE_KEY);
  } catch {
    return { saved: empty, problem: 'unavailable' };
  }
  if (text === null) return { saved: empty, problem: null };

  const data = parseObject(text);
  if (!data) return { saved: empty, problem: 'corrupt' };
  const { ids: cleared, intact: clearedIntact } = readIds(data.cleared);
  const savedVersion = typeof data.version === 'number' ? data.version : 1;
  const version = Math.max(savedVersion, VERSION);
  // 這個欄位是後來才加的，沒有不算損壞。
  const { ids: kept, intact: openedIntact } = data.opened === undefined ? { ids: undefined, intact: true } : readIds(data.opened);
  const opened = savedVersion < 2 && cleared.includes(OPENED_IN_V1.after) ? [...(kept ?? []), OPENED_IN_V1.level] : kept;
  const { mastery, intact: masteryIntact } = readMastery(data.mastery);
  const xp = Number.isSafeInteger(data.xp) && (data.xp as number) >= 0 ? (data.xp as number) : undefined;
  // 這個欄位是後來才加的，沒有不算損壞。
  const xpIntact = data.xp === undefined || xp !== undefined;
  const intact = clearedIntact && openedIntact && masteryIntact && xpIntact;
  return { saved: { ...data, version, cleared, opened, mastery, xp }, problem: intact ? null : 'corrupt' };
}

function readIds(value: unknown): { ids: string[]; intact: boolean } {
  if (!Array.isArray(value)) return { ids: [], intact: false };
  const ids = value.filter((id): id is string => typeof id === 'string');
  return { ids, intact: ids.length === value.length };
}

/** 逐筆讀取，損壞的只捨棄那一筆。這個欄位是後來才加的，沒有不算損壞。 */
function readMastery(value: unknown): { mastery?: Record<string, Mastery>; intact: boolean } {
  if (value === undefined) return { intact: true };
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return { intact: false };
  const records = Object.entries(value).map(([id, record]) => [id, parseMastery(record)] as const);
  const valid = records.filter((entry): entry is [string, Mastery] => entry[1] !== null);
  return { mastery: Object.fromEntries(valid), intact: valid.length === records.length };
}

function parseObject(text: string): Record<string, unknown> | null {
  try {
    const data: unknown = JSON.parse(text);
    return typeof data === 'object' && data !== null && !Array.isArray(data) ? { ...data } : null;
  } catch {
    return null;
  }
}
