/** 一個關卡的規則：落下、鎖定、消除、連擊、愛心。不依賴畫面，時間由外部推進。 */
import type { Stroke } from '../hangul/layout';
import { symbolFor } from '../hangul/layout';
import { expectedSymbol, press, startTyping, type TypingSession } from '../typing/session';

export interface Entry {
  korean: string;
  meaning: string;
}

export interface LevelConfig {
  hearts: number;
  lanes: number;
  /** 到下一個詞條出現的秒數 = spawnBase + 這個詞條的按鍵數 × spawnPerStroke。畫面清空時會立刻補上。 */
  spawnBase: number;
  spawnPerStroke: number;
  /** 落地所需秒數 = fallBase + 按鍵數 × fallPerStroke，長詞條落得較慢。 */
  fallBase: number;
  fallPerStroke: number;
}

/** 以每鍵約 1.8 秒的入門者能穩定過關為準；間隔隨長度調整，換單字也不會改變難度。打得快時會提早補上下一個，不必空等。 */
export const NORMAL: LevelConfig = {
  hearts: 5,
  lanes: 4,
  spawnBase: 0.5,
  spawnPerStroke: 1.75,
  fallBase: 15,
  fallPerStroke: 1,
};

export interface FallingEntry {
  id: number;
  entry: Entry;
  typing: TypingSession;
  lane: number;
  /** 0 是頂端，1 是地面。 */
  y: number;
}

export interface Level {
  readonly config: LevelConfig;
  readonly status: 'playing' | 'won' | 'lost';
  readonly queue: readonly Entry[];
  readonly falling: readonly FallingEntry[];
  readonly lockedId: number | null;
  readonly hearts: number;
  readonly combo: number;
  readonly bestCombo: number;
  readonly score: number;
  readonly cleared: number;
  readonly mistakes: number;
  readonly landed: readonly Entry[];
  readonly untilSpawn: number;
  readonly nextId: number;
  readonly lastLane: number;
}

export type LevelEvent =
  | { kind: 'spawned'; item: FallingEntry }
  | { kind: 'landed'; item: FallingEntry }
  | { kind: 'hit'; item: FallingEntry }
  | { kind: 'cleared'; item: FallingEntry; points: number }
  /** expected 為 null 代表沒有任何詞條以這個字母開頭。 */
  | { kind: 'miss'; pressed: string; expected: string | null };

export interface Outcome {
  level: Level;
  events: LevelEvent[];
}

export function createLevel(entries: readonly Entry[], config: LevelConfig = NORMAL): Level {
  return {
    config,
    status: 'playing',
    queue: entries,
    falling: [],
    lockedId: null,
    hearts: config.hearts,
    combo: 0,
    bestCombo: 0,
    score: 0,
    cleared: 0,
    mistakes: 0,
    landed: [],
    untilSpawn: 0,
    nextId: 1,
    lastLane: -1,
  };
}

export const lockedEntry = (level: Level): FallingEntry | null =>
  level.falling.find((f) => f.id === level.lockedId) ?? null;

/** 最接近地面的詞條，也就是沒有鎖定時最該先打的。 */
export const lowestEntry = (level: Level): FallingEntry | null => lowest(level.falling);

function lowest(items: readonly FallingEntry[]): FallingEntry | null {
  return items.reduce<FallingEntry | null>((low, f) => (low === null || f.y > low.y ? f : low), null);
}

export function tick(level: Level, seconds: number): Outcome {
  if (level.status !== 'playing') return { level, events: [] };
  const events: LevelEvent[] = [];
  const { fallBase, fallPerStroke } = level.config;

  const moved = level.falling.map((f) => ({
    ...f,
    y: f.y + seconds / (fallBase + fallPerStroke * f.typing.steps.length),
  }));
  const landed = moved.filter((f) => f.y >= 1);
  const falling = moved.filter((f) => f.y < 1);
  for (const item of landed) events.push({ kind: 'landed', item });

  let next: Level = {
    ...level,
    falling,
    landed: [...level.landed, ...landed.map((f) => f.entry)],
    lockedId: falling.some((f) => f.id === level.lockedId) ? level.lockedId : null,
    hearts: Math.max(0, level.hearts - landed.length),
    untilSpawn: level.untilSpawn - seconds,
  };
  if (next.hearts === 0) return { level: { ...next, status: 'lost' }, events };

  if (next.queue.length > 0 && (next.untilSpawn <= 0 || next.falling.length === 0)) {
    next = spawn(next);
    events.push({ kind: 'spawned', item: next.falling.at(-1)! });
  }
  return { level: settle(next), events };
}

export function strike(level: Level, stroke: Stroke): Outcome {
  const pressed = symbolFor(stroke);
  if (level.status !== 'playing' || pressed === null) return { level, events: [] };

  const target =
    lockedEntry(level) ?? lowest(level.falling.filter((f) => expectedSymbol(f.typing) === pressed));
  if (!target) return miss(level, pressed, null);

  const { session, result } = press(target.typing, stroke);
  if (result.kind === 'miss') return miss(level, pressed, result.expected);

  const item = { ...target, typing: session };
  const combo = level.combo + 1;
  const hit: Level = {
    ...level,
    combo,
    bestCombo: Math.max(level.bestCombo, combo),
    lockedId: item.id,
    falling: level.falling.map((f) => (f.id === item.id ? item : f)),
  };
  if (result.kind !== 'complete') return { level: hit, events: [{ kind: 'hit', item }] };

  const points = session.steps.length * 10 + combo;
  return {
    level: settle({
      ...hit,
      lockedId: null,
      falling: hit.falling.filter((f) => f.id !== item.id),
      cleared: hit.cleared + 1,
      score: hit.score + points,
    }),
    events: [{ kind: 'cleared', item, points }],
  };
}

/** 放棄鎖定，該詞條的輸入進度歸零。 */
export function releaseLock(level: Level): Level {
  return {
    ...level,
    lockedId: null,
    falling: level.falling.map((f) =>
      f.id === level.lockedId ? { ...f, typing: startTyping(f.entry.korean) } : f,
    ),
  };
}

function miss(level: Level, pressed: string, expected: string | null): Outcome {
  return {
    level: { ...level, combo: 0, mistakes: level.mistakes + 1 },
    events: [{ kind: 'miss', pressed, expected }],
  };
}

function settle(level: Level): Level {
  return level.queue.length === 0 && level.falling.length === 0 ? { ...level, status: 'won' } : level;
}

function spawn(level: Level): Level {
  // 優先挑開頭與畫面上都不同的詞條；真的沒有才照順序出。
  const used = new Set(level.falling.map((f) => firstSymbol(f.entry)));
  const index = Math.max(0, level.queue.findIndex((e) => !used.has(firstSymbol(e))));
  const entry = level.queue[index]!;
  const typing = startTyping(entry.korean);
  const lane = pickLane(level);
  return {
    ...level,
    queue: level.queue.filter((_, i) => i !== index),
    falling: [...level.falling, { id: level.nextId, entry, typing, lane, y: 0 }],
    untilSpawn: level.config.spawnBase + level.config.spawnPerStroke * typing.steps.length,
    nextId: level.nextId + 1,
    lastLane: lane,
  };
}

const firstSymbol = (entry: Entry) => expectedSymbol(startTyping(entry.korean));

/** 選頂端空間最大的一道；一樣空時選離上一個最遠的，避免疊在一起。 */
function pickLane({ config, falling, lastLane }: Level): number {
  const room = (lane: number) => Math.min(2, ...falling.filter((f) => f.lane === lane).map((f) => f.y));
  const distance = (lane: number) => (lastLane < 0 ? 0 : Math.abs(lane - lastLane));
  return Array.from({ length: config.lanes }, (_, lane) => lane).sort(
    (a, b) => room(b) - room(a) || distance(b) - distance(a),
  )[0]!;
}
