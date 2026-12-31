/** 玩家自行選擇的挑戰程度，以及記住上次的選擇。 */
import { NORMAL, type LevelConfig } from './level';

export type Difficulty = 'easy' | 'normal' | 'hell';

/** 適合的打字速度見 level.balance.test.ts。 */
export const DIFFICULTIES: Record<Difficulty, { name: string; speed: string; config: LevelConfig }> = {
  easy: { name: '悠閒', speed: '落得慢', config: { ...NORMAL, hearts: 8, timeScale: 1.35 } },
  normal: { name: '普通', speed: '速度適中', config: NORMAL },
  hell: { name: '地獄', speed: '落得快', config: { ...NORMAL, hearts: 3, timeScale: 0.7, restartOnMiss: true } },
};

/** 場景的節奏以時間倍數疊加在難度上，不影響其他場景。 */
export function configFor(difficulty: Difficulty, timeScale = 1): LevelConfig {
  const { config } = DIFFICULTIES[difficulty];
  return timeScale === 1 ? config : { ...config, timeScale: config.timeScale * timeScale };
}

export interface DifficultyChoice {
  readonly current: Difficulty;
  select(difficulty: Difficulty): void;
}

const STORAGE_KEY = 'korean-typing-game.difficulty';

export function createDifficultyChoice(): DifficultyChoice {
  let current = load();
  return {
    get current() {
      return current;
    },
    select(difficulty) {
      current = difficulty;
      save(difficulty);
    },
  };
}

// 無痕模式等情況可能無法存取，選擇就只在這次有效。
function load(): Difficulty {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved !== null && Object.hasOwn(DIFFICULTIES, saved) ? (saved as Difficulty) : 'normal';
  } catch {
    return 'normal';
  }
}

function save(difficulty: Difficulty): void {
  try {
    localStorage.setItem(STORAGE_KEY, difficulty);
  } catch {
    /* 見 load */
  }
}
