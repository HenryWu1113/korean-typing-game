/** Boss 戰的規則：對方說話、倒數、回應、耐力與愛心。不依賴畫面，時間由外部推進。 */
import type { Stroke } from '../hangul/layout';
import type { Entry, LevelConfig } from '../game/level';
import { press, startTyping, type PressResult, type TypingSession } from '../typing/session';

/** 場景人物說的話，不是玩家要打的詞條。 */
export interface BossLine {
  korean: string;
  meaning: string;
}

export interface BossTurn {
  line: BossLine;
  reply: Entry;
}

/** 愛心、時間倍數與打錯的代價與一般關卡共用。 */
export type BossConfig = Pick<LevelConfig, 'hearts' | 'timeScale' | 'restartOnMiss'>;

/** 時限 =（LIMIT_BASE + 按鍵數 × LIMIT_PER_STROKE）× 時間倍數。以每鍵約 1.8 秒的入門者能過關為準。 */
const LIMIT_BASE = 5;
const LIMIT_PER_STROKE = 2;

/** 說一句話約需的秒數，讓語音唸完再進行下一步。 */
const SPEECH_BASE = 1;
const SPEECH_PER_CHAR = 0.17;
/** 超時後停下來看漏了什麼的秒數。 */
const REVIEW_SECONDS = 4;

/**
 * speaking：對方說話，還不倒數，但可以先打。answering：倒數中。
 * replied：回應打完，稍停。timedOut：超時，typing 仍停在漏掉的地方。
 */
export type BossPhase = 'speaking' | 'answering' | 'replied' | 'timedOut' | 'won' | 'lost';

export interface BossBattle {
  readonly config: BossConfig;
  readonly turns: readonly BossTurn[];
  /** 目前是第幾句，從 0 開始。 */
  readonly turn: number;
  readonly phase: BossPhase;
  /** speaking、replied、timedOut 還剩幾秒。 */
  readonly pause: number;
  readonly timeLimit: number;
  readonly timeLeft: number;
  readonly typing: TypingSession;
  readonly hearts: number;
  /** 等於還沒打完的回應總共幾鍵，因此長句的威力較大，打完最後一句剛好歸零。 */
  readonly stamina: number;
  readonly maxStamina: number;
  readonly combo: number;
  readonly bestCombo: number;
  readonly score: number;
  readonly mistakes: number;
  readonly missed: readonly Entry[];
}

export type BossEvent =
  /** 對方開始說目前這一句，包括超時後再說一次。 */
  | { kind: 'spoke' }
  | { kind: 'hit' }
  | { kind: 'replied'; reply: Entry; damage: number; points: number }
  | { kind: 'timedOut' }
  | Extract<PressResult, { kind: 'miss' }>;

export interface BossOutcome {
  battle: BossBattle;
  events: BossEvent[];
}

export function createBattle(turns: readonly BossTurn[], config: BossConfig): BossBattle {
  const maxStamina = turns.reduce((sum, { reply }) => sum + startTyping(reply.korean).steps.length, 0);
  return {
    config,
    turns,
    ...openTurn(turns, 0, config),
    hearts: config.hearts,
    stamina: maxStamina,
    maxStamina,
    combo: 0,
    bestCombo: 0,
    score: 0,
    mistakes: 0,
    missed: [],
  };
}

export const currentTurn = (battle: BossBattle): BossTurn => battle.turns[battle.turn]!;

export const isOver = ({ phase }: BossBattle): boolean => phase === 'won' || phase === 'lost';

export function tick(battle: BossBattle, seconds: number): BossOutcome {
  if (isOver(battle)) return { battle, events: [] };
  if (battle.phase === 'answering') {
    const timeLeft = Math.max(0, battle.timeLeft - seconds);
    return timeLeft > 0 ? { battle: { ...battle, timeLeft }, events: [] } : timeOut(battle);
  }
  const pause = battle.pause - seconds;
  if (pause > 0) return { battle: { ...battle, pause }, events: [] };
  if (battle.phase === 'speaking') return { battle: { ...battle, pause: 0, phase: 'answering' }, events: [] };
  const turn = battle.phase === 'replied' ? battle.turn + 1 : battle.turn;
  return { battle: { ...battle, ...openTurn(battle.turns, turn, battle.config) }, events: [{ kind: 'spoke' }] };
}

export function strike(battle: BossBattle, stroke: Stroke): BossOutcome {
  if (battle.phase !== 'speaking' && battle.phase !== 'answering') return { battle, events: [] };
  const { session: typing, result } = press(battle.typing, stroke, battle.config.restartOnMiss);
  if (result.kind === 'ignored') return { battle, events: [] };
  if (result.kind === 'miss') {
    return { battle: { ...battle, typing, combo: 0, mistakes: battle.mistakes + 1 }, events: [result] };
  }

  const combo = battle.combo + 1;
  const hit = { ...battle, typing, combo, bestCombo: Math.max(battle.bestCombo, combo) };
  if (result.kind === 'hit') return { battle: hit, events: [{ kind: 'hit' }] };

  const { reply } = currentTurn(battle);
  const damage = typing.steps.length;
  const points = damage * 10 + combo;
  const stamina = battle.stamina - damage;
  return {
    battle: {
      ...hit,
      stamina,
      score: battle.score + points,
      phase: stamina > 0 ? 'replied' : 'won',
      pause: speechSeconds(reply.korean),
    },
    events: [{ kind: 'replied', reply, damage, points }],
  };
}

function timeOut(battle: BossBattle): BossOutcome {
  const hearts = battle.hearts - 1;
  return {
    battle: {
      ...battle,
      timeLeft: 0,
      hearts,
      phase: hearts > 0 ? 'timedOut' : 'lost',
      pause: REVIEW_SECONDS,
      missed: [...battle.missed, currentTurn(battle).reply],
    },
    events: [{ kind: 'timedOut' }],
  };
}

function openTurn(turns: readonly BossTurn[], turn: number, { timeScale }: BossConfig) {
  const { line, reply } = turns[turn]!;
  const typing = startTyping(reply.korean);
  const timeLimit = (LIMIT_BASE + LIMIT_PER_STROKE * typing.steps.length) * timeScale;
  return { turn, typing, timeLimit, timeLeft: timeLimit, phase: 'speaking' as const, pause: speechSeconds(line.korean) };
}

const speechSeconds = (korean: string) => SPEECH_BASE + SPEECH_PER_CHAR * korean.length;
