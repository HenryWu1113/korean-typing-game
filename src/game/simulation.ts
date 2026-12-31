/** 測試用的工具：分配波次，以及模擬以固定速度打字的玩家來檢查節奏。 */
import { strokeFor } from '../hangul/layout';
import { expectedSymbol } from '../typing/session';
import type { Stage } from '../progress/mastery';
import { choosePowerUp, createLevel, isKoreanHidden, lockedEntry, lowestEntry, strike, tick, type Entry, type Level, type LevelConfig } from './level';
import { NO_POWER_UPS } from './power-ups';

/** 依序平均分成幾波。 */
export function splitWaves(entries: readonly Entry[], count: number): Entry[][] {
  const at = (wave: number) => Math.round((entries.length * wave) / count);
  return Array.from({ length: count }, (_, wave) => entries.slice(at(wave), at(wave + 1)));
}

export interface Player {
  secondsPerKey: number;
  /** 這一鍵是否打錯；預設從不打錯。 */
  misses?: () => boolean;
  /** 第 3 提示階段時是否想得起韓文；想不起來就等到顯示韓文才打。預設都想得起來。 */
  recalls?: (entry: Entry) => boolean;
}

/** 不靠強化地玩完一關，總是先打最接近地面的詞條。 */
export function simulate(waves: readonly (readonly Entry[])[], config: LevelConfig, { secondsPerKey, misses = () => false, recalls = () => true }: Player, stage: Stage = 1) {
  const stages = new Map(waves.flat().map((entry) => [entry, stage]));
  let level: Level = createLevel(waves, config, 1, stages);
  let seconds = 0;
  let wait = secondsPerKey;
  /** 同一詞條是否曾同時出現兩個。 */
  let duplicated = false;
  while (level.status === 'playing' || level.status === 'choosing') {
    if (level.status === 'choosing') {
      level = { ...choosePowerUp(level, level.offers[0]!), powerUps: NO_POWER_UPS, hearts: level.hearts };
      continue;
    }
    level = tick(level, 0.1).level;
    seconds += 0.1;
    wait -= 0.1;
    duplicated ||= new Set(level.falling.map((f) => f.entry)).size < level.falling.length;
    const target = lockedEntry(level) ?? lowestEntry(level);
    if (wait > 0 || !target) continue;
    if (isKoreanHidden(target) && !recalls(target.entry)) continue;
    const expected = expectedSymbol(target.typing)!;
    const wrong = expected === 'ㅁ' ? 'ㄴ' : 'ㅁ';
    level = strike(level, strokeFor(misses() ? wrong : expected)).level;
    wait = secondsPerKey;
  }
  return { level, seconds, duplicated };
}
