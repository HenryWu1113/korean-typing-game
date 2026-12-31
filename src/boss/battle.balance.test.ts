import { describe, expect, it } from 'vitest';
import { SCENES } from '../content/scenes';
import { configFor, DIFFICULTIES, type Difficulty } from '../game/difficulty';
import { seededRandom } from '../game/random';
import { strokeFor } from '../hangul/layout';
import { expectedSymbol } from '../typing/session';
import { createBattle, isOver, strike, tick, type BossTurn } from './battle';

const GAMES = 200;

/** 以固定速度打一場，開始倒數後才動手。missRate 是每一鍵打錯的機率。 */
function simulate(turns: readonly BossTurn[], difficulty: Difficulty, secondsPerKey: number, missRate: number, seed: number, timeScale?: number) {
  const random = seededRandom(seed);
  let battle = createBattle(turns, configFor(difficulty, timeScale));
  let seconds = 0;
  let wait = secondsPerKey;
  while (!isOver(battle)) {
    battle = tick(battle, 0.1).battle;
    seconds += 0.1;
    if (battle.phase !== 'answering') {
      wait = secondsPerKey;
      continue;
    }
    wait -= 0.1;
    if (wait > 0) continue;
    const expected = expectedSymbol(battle.typing)!;
    const wrong = expected === 'ㅁ' ? 'ㄴ' : 'ㅁ';
    battle = strike(battle, strokeFor(random() < missRate ? wrong : expected)).battle;
    wait += secondsPerKey;
  }
  return { battle, seconds };
}

function games(turns: readonly BossTurn[], difficulty: Difficulty, secondsPerKey: number, missRate = 0, timeScale?: number) {
  const results = Array.from({ length: GAMES }, (_, seed) => simulate(turns, difficulty, secondsPerKey, missRate, seed, timeScale));
  return {
    winRate: results.filter((r) => r.battle.phase === 'won').length / GAMES,
    minutes: results.reduce((sum, r) => sum + r.seconds, 0) / GAMES / 60,
    fewestHearts: Math.min(...results.map((r) => r.battle.hearts)),
  };
}

describe.each(SCENES.flatMap((scene) => scene.boss ?? []))('$id', ({ turns }) => {
  it('普通難度下，每鍵 1.8 秒不會超時，放著太慢則會失敗', () => {
    expect(games(turns, 'normal', 1.8).fewestHearts).toBe(DIFFICULTIES.normal.config.hearts);
    expect(games(turns, 'normal', 3.5).winRate).toBe(0);
  });

  it('偶爾打錯時，悠閒適合很慢的玩家，普通仍可過關，地獄對打得快的玩家不是幾乎過不了', () => {
    expect(games(turns, 'easy', 2.8, 0.05).winRate).toBeGreaterThan(0.9);
    expect(games(turns, 'normal', 1.8, 0.05).winRate).toBeGreaterThan(0.9);
    expect(games(turns, 'hell', 0.8, 0.05).winRate).toBeGreaterThan(0.6);
  });

  it('一場不會拖太久', () => {
    expect(games(turns, 'normal', 1.5).minutes).toBeLessThan(4);
  });
});

describe('新手場景的 Boss 戰', () => {
  const { boss, timeScale } = SCENES[0]!;
  const beginner = (difficulty: Difficulty, secondsPerKey: number, missRate?: number) =>
    games(boss!.turns, difficulty, secondsPerKey, missRate, timeScale);

  it('套用場景較寬鬆的節奏：普通難度下，每鍵 2.6 秒且偶爾打錯仍能過關', () => {
    expect(beginner('normal', 2.6).fewestHearts).toBe(DIFFICULTIES.normal.config.hearts);
    expect(beginner('normal', 2.6, 0.05).winRate).toBeGreaterThan(0.95);
    expect(beginner('easy', 3.5, 0.05).winRate).toBeGreaterThan(0.9);
  });

  it('句子短，一場不到 3 分鐘', () => {
    expect(beginner('normal', 2.3).minutes).toBeLessThan(3);
  });
});
