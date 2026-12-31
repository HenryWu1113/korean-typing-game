import { expect, it } from 'vitest';
import { strokeFor } from '../hangul/layout';
import { expectedSymbol } from '../typing/session';
import { choosePowerUp, createLevel, lockedEntry, lowestEntry, NORMAL, splitWaves, strike, tick, type Level } from './level';
import { DIFFICULTIES, type Difficulty } from './difficulty';
import { NO_POWER_UPS } from './power-ups';
import { CONVENIENCE_STORE } from '../content/convenience-store';

/** 以固定速度、不靠強化地玩完一關，總是先打最接近地面的詞條。missEvery 代表每幾鍵打錯一次。 */
function play(secondsPerKey: number, offset: number, config = NORMAL, missEvery = Infinity): Level {
  const entries = [...CONVENIENCE_STORE.slice(offset), ...CONVENIENCE_STORE.slice(0, offset)];
  let level = createLevel(splitWaves(entries, 3), config);
  let presses = 0;
  let wait = secondsPerKey;
  while (level.status === 'playing' || level.status === 'choosing') {
    if (level.status === 'choosing') {
      level = { ...choosePowerUp(level, level.offers[0]!), powerUps: NO_POWER_UPS, hearts: level.hearts };
      continue;
    }
    level = tick(level, 0.1).level;
    wait -= 0.1;
    const target = lockedEntry(level) ?? lowestEntry(level);
    if (wait > 0 || !target) continue;
    const expected = expectedSymbol(target.typing)!;
    presses += 1;
    const wrong = expected === 'ㅁ' ? 'ㄴ' : 'ㅁ';
    level = strike(level, strokeFor(presses % missEvery === 0 ? wrong : expected)).level;
    wait = secondsPerKey;
  }
  return level;
}
const hearts = (secondsPerKey: number) => CONVENIENCE_STORE.map((_, offset) => play(secondsPerKey, offset).hearts);

it('普通難度下，每鍵 1.8 秒能過關，放著太慢則會失敗', () => {
  expect(Math.min(...hearts(1.8))).toBeGreaterThan(0);
  expect(Math.max(...hearts(3.5))).toBe(0);
});

/** 每 20 鍵打錯一次時，各種詞條順序中過關的比例。 */
const winRate = (difficulty: Difficulty, secondsPerKey: number) => {
  const { config } = DIFFICULTIES[difficulty];
  const wins = CONVENIENCE_STORE.filter((_, offset) => play(secondsPerKey, offset, config, 20).status === 'won');
  return wins.length / CONVENIENCE_STORE.length;
};

it('悠閒難度下，偶爾打錯且每鍵 2.8 秒仍能過關，同樣速度在普通會失敗', () => {
  expect(winRate('easy', 2.8)).toBeGreaterThan(0.9);
  expect(winRate('normal', 2.8)).toBe(0);
});

it('地獄難度下，偶爾打錯且每鍵 0.8 秒能過關，適合普通的速度則會失敗', () => {
  expect(winRate('hell', 0.8)).toBeGreaterThan(0.9);
  expect(winRate('hell', 1.8)).toBe(0);
});
