/** 一個關卡的規則：波次、落下、鎖定、消除、連擊、愛心與強化。不依賴畫面，時間由外部推進。 */
import type { Stroke } from '../hangul/layout';
import { symbolFor } from '../hangul/layout';
import type { Stage } from '../progress/mastery';
import { expectedSymbol, fillFinal, press, startTyping, type TypingSession } from '../typing/session';
import {
  comboBonus,
  drawOffers,
  fallTimeScale,
  freezeSeconds,
  LONG_ENTRY_STROKES,
  NO_POWER_UPS,
  STARTER_POWER_UPS,
  type PowerUp,
  type PowerUps,
} from './power-ups';

export type Register = '半語' | '해요體';

export interface Entry {
  /** 用來記錄熟練度；沒有 id 的詞條不記錄。 */
  id?: string;
  korean: string;
  meaning: string;
  register?: Register | null;
}

export interface WavePace {
  /** 畫面上少於幾個詞條就提早補上，讓打得快的人也有東西可選。 */
  minFalling: number;
  /** 落地所需時間的倍數，補償多出來的詞條要排隊等待的時間。 */
  fallScale: number;
}

const CALM: WavePace = { minFalling: 1, fallScale: 1 };

export interface LevelConfig {
  hearts: number;
  lanes: number;
  /** 到下一個詞條出現的秒數 = spawnBase + 這個詞條的按鍵數 × spawnPerStroke。畫面清空時會立刻補上。 */
  spawnBase: number;
  spawnPerStroke: number;
  /** 落地所需秒數 = fallBase + 按鍵數 × fallPerStroke，長詞條落得較慢。 */
  fallBase: number;
  fallPerStroke: number;
  /** 各波次的熱鬧程度；沒寫到的波次視為 CALM。 */
  waves: readonly WavePace[];
  /** 整體時間的倍數，同時影響落下與出現的間隔；越大越慢。 */
  timeScale: number;
  /** 打錯時，該詞條是否要從頭重打。 */
  restartOnMiss: boolean;
}

/** 以每鍵約 1.8 秒的入門者能穩定過關為準；間隔隨長度調整，換單字也不會改變難度。打得快時會提早補上下一個，不必空等。 */
export const NORMAL: LevelConfig = {
  hearts: 5,
  lanes: 4,
  spawnBase: 0.5,
  spawnPerStroke: 1.75,
  fallBase: 15,
  fallPerStroke: 1,
  waves: [CALM, { minFalling: 2, fallScale: 1.4 }, { minFalling: 3, fallScale: 1.8 }],
  timeScale: 1,
  restartOnMiss: false,
};

/** 按鍵數超過這個數字就算長句。所有單字都在此以內，因此以下兩項只影響句子的節奏。 */
const LONG_SENTENCE_STROKES = 12;
/** 長句超出的每一鍵，落地所需時間再多幾秒。 */
const FALL_PER_EXTRA_STROKE = 1.5;

/** 第 3 提示階段停頓幾秒後顯示韓文。各難度相同，熟練度才不受難度影響。 */
export const REVEAL_SECONDS = 5;

/** 提早補上時，與上一個詞條至少相隔的秒數，避免同時冒出來。 */
const MIN_SPAWN_GAP = 1.5;

/** 剛靠自動終聲打完詞條後，這麼多秒內補打的終聲不會鎖定別的詞條。 */
const ECHO_GUARD_SECONDS = 0.6;

export interface FallingEntry {
  id: number;
  entry: Entry;
  typing: TypingSession;
  lane: number;
  /** 0 是頂端，1 是地面。 */
  y: number;
  /** 出現當下的提示階段，之後不變。 */
  stage: Stage;
  /** 第 3 階段停頓太久，已經顯示韓文。 */
  revealed: boolean;
  /** 輪到這個詞條後，多少秒沒有打對字母。 */
  idle: number;
  /** 曾經鎖定後又放棄。 */
  released: boolean;
}

/** 只顯示中文，玩家還看不到韓文。 */
export const isKoreanHidden = (item: FallingEntry) => item.stage === 3 && !item.revealed;

/** 這次出現到目前為止，是否一鍵不錯且沒有靠重打、顯示韓文或自動終聲。 */
export const isFlawless = (item: FallingEntry) => item.typing.mistakes === 0 && !item.typing.autoFilled && !item.released && !item.revealed;

export interface Level {
  readonly config: LevelConfig;
  /** choosing：波次結束，等玩家選強化。 */
  readonly status: 'playing' | 'choosing' | 'won' | 'lost';
  /** 目前是第幾波，從 1 開始。 */
  readonly wave: number;
  readonly waveCount: number;
  /** 這一波還沒出現的詞條。 */
  readonly queue: readonly Entry[];
  readonly laterWaves: readonly (readonly Entry[])[];
  /** 已解鎖、可能出現在三選一的強化。 */
  readonly available: readonly PowerUp[];
  readonly offers: readonly PowerUp[];
  readonly powerUps: PowerUps;
  readonly seed: number;
  /** 之後出現時要用的提示階段；沒寫到的視為第 1 階段。 */
  readonly stages: ReadonlyMap<Entry, Stage>;
  readonly falling: readonly FallingEntry[];
  readonly lockedId: number | null;
  readonly hearts: number;
  readonly combo: number;
  readonly bestCombo: number;
  readonly score: number;
  /** 玩家親手打完的數量，不含強化消除的。 */
  readonly cleared: number;
  readonly blasted: number;
  /** 消除的詞條總共幾鍵，包含強化消除的；用來計算經驗值。 */
  readonly strokes: number;
  readonly mistakes: number;
  readonly landed: readonly Entry[];
  /** 冰凍還剩幾秒。 */
  readonly frozen: number;
  /** 剛自動填入、玩家可能習慣性地再打一次的終聲字母。 */
  readonly echo: readonly string[];
  /** 還有幾秒會優先把 echo 當作補打，而不是下一個詞條的開頭。 */
  readonly echoGuard: number;
  readonly untilSpawn: number;
  readonly sinceSpawn: number;
  readonly nextId: number;
  readonly lastLane: number;
}

export type LevelEvent =
  | { kind: 'spawned'; item: FallingEntry }
  | { kind: 'landed'; item: FallingEntry; blocked: boolean }
  | { kind: 'hit'; item: FallingEntry }
  /** 第 3 階段停頓太久而顯示韓文。 */
  | { kind: 'revealed'; item: FallingEntry }
  /** bonus 是連擊加分多給的部分，已含在 points 內。 */
  | { kind: 'cleared'; item: FallingEntry; points: number; bonus: number }
  /** 由強化消除，不是玩家打完的。 */
  | { kind: 'blasted'; item: FallingEntry; points: number; by: 'chain' | 'crit' }
  /** 觸發冰凍；item 是觸發時正在打的詞條。 */
  | { kind: 'frozen'; item: FallingEntry; seconds: number }
  /** expected 與 item 為 null 代表沒有任何詞條以這個字母開頭，不歸咎於任何詞條。restarted 代表該詞條已輸入的部分歸零。 */
  | { kind: 'miss'; pressed: string; expected: string | null; restarted: boolean; item: FallingEntry | null };

export interface Outcome {
  level: Level;
  events: LevelEvent[];
}

export function createLevel(
  waves: readonly (readonly Entry[])[],
  config: LevelConfig = NORMAL,
  seed = 1,
  stages: ReadonlyMap<Entry, Stage> = new Map(),
  available: readonly PowerUp[] = STARTER_POWER_UPS,
): Level {
  const [queue = [], ...laterWaves] = waves;
  return {
    config,
    status: 'playing',
    wave: 1,
    waveCount: waves.length,
    queue,
    laterWaves,
    available,
    offers: [],
    powerUps: NO_POWER_UPS,
    seed,
    stages,
    falling: [],
    lockedId: null,
    hearts: config.hearts,
    combo: 0,
    bestCombo: 0,
    score: 0,
    cleared: 0,
    blasted: 0,
    strokes: 0,
    mistakes: 0,
    landed: [],
    frozen: 0,
    echo: [],
    echoGuard: 0,
    untilSpawn: 0,
    sinceSpawn: 0,
    nextId: 1,
    lastLane: -1,
  };
}

/** 改變詞條之後出現時的提示階段；已經在畫面上的不受影響。正要選強化時重新抽選，暴擊是否有用可能已經改變。 */
export function setStage(level: Level, entry: Entry, stage: Stage): Level {
  const next = { ...level, stages: new Map(level.stages).set(entry, stage) };
  return next.status === 'choosing' ? { ...next, ...drawOffers(next.seed, offerable(next)) } : next;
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
  // 冰凍時落下、出現與停頓都不計時，用完後剩下的時間照常推進。
  const moving = Math.max(0, seconds - level.frozen);
  const slowdown = pace(level.config, level.wave).fallScale * fallTimeScale(level.powerUps);

  const moved = level.falling.map((f) => ({
    ...f,
    y: f.y + moving / ((fallSeconds(level.config, f) * level.config.timeScale + recallSeconds(f.stage)) * slowdown),
  }));
  const landed = moved.filter((f) => f.y >= 1);
  const falling = waitForTarget(moved.filter((f) => f.y < 1), level.lockedId, moving);
  const blocked = Math.min(level.powerUps.shield, landed.length);
  landed.forEach((item, i) => events.push({ kind: 'landed', item, blocked: i < blocked }));
  for (const item of falling) {
    if (item.revealed && !level.falling.some((f) => f.id === item.id && f.revealed)) events.push({ kind: 'revealed', item });
  }

  let next: Level = {
    ...level,
    falling,
    landed: [...level.landed, ...landed.map((f) => f.entry)],
    lockedId: falling.some((f) => f.id === level.lockedId) ? level.lockedId : null,
    hearts: Math.max(0, level.hearts - (landed.length - blocked)),
    powerUps: { ...level.powerUps, shield: level.powerUps.shield - blocked },
    frozen: Math.max(0, level.frozen - seconds),
    echoGuard: Math.max(0, level.echoGuard - seconds),
    untilSpawn: level.untilSpawn - moving,
    sinceSpawn: level.sinceSpawn + moving,
  };
  if (next.hearts === 0) return { level: { ...next, status: 'lost' }, events };

  if (next.queue.length > 0 && shouldSpawn(next)) {
    next = spawn(next);
    events.push({ kind: 'spawned', item: next.falling.at(-1)! });
  }
  return { level: settle(next), events };
}

/** 只有目前該打的詞條會累計停頓，其他的還沒輪到，不算停頓。 */
function waitForTarget(items: readonly FallingEntry[], lockedId: number | null, seconds: number): FallingEntry[] {
  const target = items.find((f) => f.id === lockedId) ?? lowest(items);
  return items.map((f) => {
    const idle = f === target ? f.idle + seconds : 0;
    return { ...f, idle, revealed: f.revealed || (f.stage === 3 && idle >= REVEAL_SECONDS) };
  });
}

export function strike(level: Level, stroke: Stroke): Outcome {
  const pressed = symbolFor(stroke);
  if (level.status !== 'playing' || pressed === null) return { level, events: [] };

  const locked = lockedEntry(level);
  if (!locked && level.echoGuard > 0 && pressed === level.echo[0]) return swallowEcho(level);

  const target =
    locked ?? lowest(level.falling.filter((f) => expectedSymbol(f.typing) === pressed));
  if (!target && pressed === level.echo[0]) return swallowEcho(level);
  if (!target) return miss(level, { kind: 'miss', pressed, expected: null, restarted: false, item: null });

  if (expectedSymbol(target.typing) !== pressed && pressed === level.echo[0]) return swallowEcho(level);

  const { session: typed, result } = press(target.typing, stroke, level.config.restartOnMiss);
  const session = result.kind === 'hit' && level.powerUps.autoFinal > 0 ? fillFinal(typed) : typed;
  const item = { ...target, typing: session, idle: result.kind === 'miss' ? target.idle : 0 };
  const falling = level.falling.map((f) => (f.id === item.id ? item : f));
  const filled = session.steps.slice(typed.done, session.done).map((step) => step.symbol);
  if (result.kind === 'miss') return miss({ ...level, falling }, { ...result, item });

  const combo = level.combo + 1;
  const hit: Level = {
    ...level,
    combo,
    bestCombo: Math.max(level.bestCombo, combo),
    lockedId: item.id,
    falling,
    echo: nextEcho(level.echo, pressed, filled),
  };
  if (session.done < session.steps.length) return freeze(hit, item, [{ kind: 'hit', item }]);

  const times = isKoreanHidden(item) ? 2 : 1;
  const bonus = comboBonus(level.powerUps, combo) * times;
  const points = (basePoints(item) + combo) * times + bonus;
  const others = hit.falling.filter((f) => f.id !== item.id);
  const by = level.powerUps.crit > 0 && item.stage === 3 ? 'crit' : 'chain';
  const chained = session.steps.length >= LONG_ENTRY_STROKES ? level.powerUps.chain : 0;
  const blasted = by === 'crit' ? others : nearest(others, item, chained);
  const blasts = blasted.map((f): LevelEvent => ({ kind: 'blasted', item: f, points: basePoints(f), by }));
  const next = settle({
    ...hit,
    lockedId: null,
    echoGuard: filled.length > 0 ? ECHO_GUARD_SECONDS : 0,
    falling: others.filter((f) => !blasted.includes(f)),
    cleared: hit.cleared + 1,
    blasted: hit.blasted + blasted.length,
    strokes: hit.strokes + [item, ...blasted].reduce((sum, f) => sum + f.typing.steps.length, 0),
    score: hit.score + points + blasted.reduce((sum, f) => sum + basePoints(f), 0),
  });
  return freeze(next, item, [{ kind: 'cleared', item, points, bonus }, ...blasts]);
}

/** 打對一鍵後，連擊數剛好到了就停住全場；波次已經結束則不觸發。 */
function freeze(level: Level, item: FallingEntry, events: LevelEvent[]): Outcome {
  const seconds = level.status === 'playing' ? freezeSeconds(level.powerUps, level.combo) : 0;
  if (seconds === 0) return { level, events };
  return { level: { ...level, frozen: seconds }, events: [...events, { kind: 'frozen', item, seconds }] };
}

/** 玩家自己又打了一次已自動填入的終聲：當作沒按，不算打錯。 */
const swallowEcho = (level: Level): Outcome => ({ level: { ...level, echo: level.echo.slice(1) }, events: [] });

/** 打對的字母剛好和已填入的終聲相同時，看不出玩家是不是在補打終聲，因此先留著。 */
const nextEcho = (echo: readonly string[], pressed: string, filled: readonly string[]) =>
  filled.length > 0 ? filled : echo[0] === pressed ? echo : [];

const basePoints = (item: FallingEntry) => item.typing.steps.length * 10;

/** 離指定詞條最近的幾個：先比相隔幾道，再比高度。 */
function nearest(items: readonly FallingEntry[], from: FallingEntry, count: number): FallingEntry[] {
  return [...items]
    .sort(
      (a, b) =>
        Math.abs(a.lane - from.lane) - Math.abs(b.lane - from.lane) || Math.abs(a.y - from.y) - Math.abs(b.y - from.y),
    )
    .slice(0, count);
}

/** 選定強化並開始下一波。不在選項內的會被忽略。 */
export function choosePowerUp(level: Level, kind: PowerUp): Level {
  const [queue, ...laterWaves] = level.laterWaves;
  if (level.status !== 'choosing' || !queue || !level.offers.includes(kind)) return level;
  return {
    ...level,
    status: 'playing',
    wave: level.wave + 1,
    queue,
    laterWaves,
    offers: [],
    frozen: 0,
    echo: [],
    powerUps: { ...level.powerUps, [kind]: level.powerUps[kind] + 1 },
    hearts: kind === 'heal' ? Math.min(level.config.hearts, level.hearts + 1) : level.hearts,
    untilSpawn: 0,
  };
}

/** 放棄鎖定，該詞條的輸入進度歸零，但打錯的次數仍留著。 */
export function releaseLock(level: Level): Level {
  return {
    ...level,
    lockedId: null,
    echo: [],
    falling: level.falling.map((f) =>
      f.id === level.lockedId ? { ...f, typing: { ...f.typing, done: 0 }, released: true } : f,
    ),
  };
}

function miss(level: Level, event: Extract<LevelEvent, { kind: 'miss' }>): Outcome {
  return { level: { ...level, combo: 0, echo: [], mistakes: level.mistakes + 1 }, events: [event] };
}

function settle(level: Level): Level {
  if (level.queue.length > 0 || level.falling.length > 0) return level;
  if (level.laterWaves.length === 0) return { ...level, status: 'won' };
  return { ...level, status: 'choosing', ...drawOffers(level.seed, offerable(level)) };
}

/** 目前選了會有用的強化。慢動作、連鎖爆炸、護盾與連擊加分永遠有用，因此至少有三種。 */
function offerable({ available, powerUps, hearts, config, laterWaves, stages }: Level): PowerUp[] {
  const useful: Partial<Record<PowerUp, boolean>> = {
    heal: hearts < config.hearts,
    autoFinal: powerUps.autoFinal === 0,
    crit: powerUps.crit === 0 && laterWaves.flat().some((entry) => stages.get(entry) === 3),
  };
  return available.filter((kind) => useful[kind] ?? true);
}

const pace = (config: LevelConfig, wave: number) => config.waves[wave - 1] ?? CALM;

function fallSeconds({ fallBase, fallPerStroke }: LevelConfig, { typing }: FallingEntry): number {
  const strokes = typing.steps.length;
  return fallBase + fallPerStroke * strokes + FALL_PER_EXTRA_STROKE * Math.max(0, strokes - LONG_SENTENCE_STROKES);
}

/** 第 3 階段要先回想，落下與下一個出現的時間都多給這麼久；停頓的秒數各難度相同，因此不乘時間倍數。 */
const recallSeconds = (stage: Stage) => (stage === 3 ? REVEAL_SECONDS : 0);

const isLongSentence = ({ typing }: FallingEntry) => typing.steps.length > LONG_SENTENCE_STROKES;

function shouldSpawn({ config, falling, wave, untilSpawn, sinceSpawn }: Level): boolean {
  if (untilSpawn <= 0 || falling.length === 0) return true;
  // 打一句長句要很久，這時提早補上的詞條會來不及打。
  if (falling.some(isLongSentence)) return false;
  return falling.length < pace(config, wave).minFalling && sinceSpawn >= MIN_SPAWN_GAP;
}

function spawn(level: Level): Level {
  // 優先挑開頭與畫面上都不同的詞條；真的沒有才照順序出。
  const used = new Set(level.falling.map((f) => firstSymbol(f.entry)));
  const index = Math.max(0, level.queue.findIndex((e) => !used.has(firstSymbol(e))));
  const entry = level.queue[index]!;
  const typing = startTyping(entry.korean);
  const stage = level.stages.get(entry) ?? 1;
  const lane = pickLane(level);
  // 提早補上只是讓詞條早點出現，省下的時間還給下一個，整體不會變趕。
  const early = level.falling.length > 0 ? Math.max(0, level.untilSpawn) : 0;
  const { spawnBase, spawnPerStroke, timeScale } = level.config;
  return {
    ...level,
    queue: level.queue.filter((_, i) => i !== index),
    falling: [
      ...level.falling,
      { id: level.nextId, entry, typing, lane, y: 0, stage, revealed: false, idle: 0, released: false },
    ],
    untilSpawn: early + (spawnBase + spawnPerStroke * typing.steps.length) * timeScale + recallSeconds(stage),
    sinceSpawn: 0,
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
