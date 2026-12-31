import { expect, it } from 'vitest';
import { strokeFor } from '../hangul/layout';
import { expectedSymbol } from '../typing/session';
import { choosePowerUp, createLevel, lockedEntry, lowestEntry, splitWaves, strike, tick, type Level } from './level';
import { NO_POWER_UPS } from './power-ups';
import { CONVENIENCE_STORE } from '../content/convenience-store';

/** 以固定速度、不打錯、不靠強化地玩完一關，總是先打最接近地面的詞條。 */
function play(secondsPerKey: number, offset: number): Level {
  const entries = [...CONVENIENCE_STORE.slice(offset), ...CONVENIENCE_STORE.slice(0, offset)];
  let level = createLevel(splitWaves(entries, 3));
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
    level = strike(level, strokeFor(expectedSymbol(target.typing)!)).level;
    wait = secondsPerKey;
  }
  return level;
}
const hearts = (secondsPerKey: number) => CONVENIENCE_STORE.map((_, offset) => play(secondsPerKey, offset).hearts);

it('普通難度下，每鍵 1.8 秒能過關，放著太慢則會失敗', () => {
  expect(Math.min(...hearts(1.8))).toBeGreaterThan(0);
  expect(Math.max(...hearts(3.5))).toBe(0);
});
