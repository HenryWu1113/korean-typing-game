/** 玩家的長期進度，存在瀏覽器。所有進度都集中在這一份存檔。 */
const STORAGE_KEY = 'korean-typing-game.progress';
/** 改變既有欄位的意義時才加一，並在 read 轉換舊資料；只新增欄位不必改。 */
const VERSION = 1;

export type ProgressStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** corrupt：存檔內容損壞，讀不到的部分從頭開始。unavailable：瀏覽器無法存取，進度只在這次有效。 */
export type ProgressProblem = 'corrupt' | 'unavailable';

export interface ProgressStore {
  /** 已過關的關卡與 Boss 戰 id。 */
  readonly cleared: readonly string[];
  readonly problem: ProgressProblem | null;
  markCleared(levelId: string): void;
}

interface Saved {
  version: number;
  cleared: string[];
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
    get problem() {
      return problem;
    },
    markCleared(levelId) {
      if (!saved.cleared.includes(levelId)) save({ cleared: [...saved.cleared, levelId] });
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
  const intact = Array.isArray(data.cleared) && cleared.length === list.length;
  return { saved: { ...data, version, cleared }, problem: intact ? null : 'corrupt' };
}

function parseObject(text: string): Record<string, unknown> | null {
  try {
    const data: unknown = JSON.parse(text);
    return typeof data === 'object' && data !== null && !Array.isArray(data) ? { ...data } : null;
  } catch {
    return null;
  }
}
