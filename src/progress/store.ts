/** 玩家的長期進度，存在瀏覽器。所有進度都集中在這一份存檔。 */
import { parseMastery, type Mastery } from './mastery';

const STORAGE_KEY = 'korean-typing-game.progress';
/** 改變既有欄位的意義時才加一，並在 read 轉換舊資料；只新增欄位不必改。 */
const VERSION = 1;

export type ProgressStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** corrupt：存檔內容損壞，讀不到的部分從頭開始。unavailable：瀏覽器無法存取，進度只在這次有效。 */
export type ProgressProblem = 'corrupt' | 'unavailable';

export interface ProgressStore {
  /** 已過關的關卡與 Boss 戰 id。 */
  readonly cleared: readonly string[];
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
  mastery?: Record<string, Mastery>;
  xp?: number;
  /** 不認得的欄位原樣留著，較新版本存的資料不會被舊版本弄丟。 */
  [field: string]: unknown;
}

export function openProgress(storage: () => ProgressStorage = () => localStorage): ProgressStore {
  let { saved, problem } = read(storage);

  function save(changes: Partial<Saved>): void {
    saved = { ...saved, ...changes };
    try {
      storage().setItem(STORAGE_KEY, JSON.stringify(saved));
    } catch {
      problem = 'unavailable';
    }
  }

  return {
    get cleared() {
      return saved.cleared;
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
      if (!saved.cleared.includes(levelId)) save({ cleared: [...saved.cleared, levelId] });
    },
    setMastery(entryId, mastery) {
      save({ mastery: { ...saved.mastery, [entryId]: mastery } });
    },
    addXp(amount) {
      save({ xp: (saved.xp ?? 0) + amount });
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
  const list: unknown[] = Array.isArray(data.cleared) ? data.cleared : [];
  const cleared = list.filter((id): id is string => typeof id === 'string');
  const version = typeof data.version === 'number' ? Math.max(data.version, VERSION) : VERSION;
  const { mastery, intact: masteryIntact } = readMastery(data.mastery);
  const xp = Number.isSafeInteger(data.xp) && (data.xp as number) >= 0 ? (data.xp as number) : undefined;
  // 這個欄位是後來才加的，沒有不算損壞。
  const xpIntact = data.xp === undefined || xp !== undefined;
  const intact = Array.isArray(data.cleared) && cleared.length === list.length && masteryIntact && xpIntact;
  return { saved: { ...data, version, cleared, mastery, xp }, problem: intact ? null : 'corrupt' };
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
