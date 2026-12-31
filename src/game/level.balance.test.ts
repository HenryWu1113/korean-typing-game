import { expect, it } from 'vitest';
import { DIFFICULTIES, type Difficulty } from './difficulty';
import { NORMAL, type Level } from './level';
import { simulate, splitWaves } from './simulation';

/** 使用者試玩後認可節奏時的詞條。固定不變，之後增減內容也能確認節奏沒有改變。 */
const APPROVED = (
  '물 우유 빵 과자 껌 콜라 맥주 얼음 도시락 컵라면 김밥 초콜릿 휴지 우산 젓가락 영수증 할인 품절 삼각김밥 봉투 아아'
).split(' ').map((korean) => ({ korean, meaning: korean }));

/** missEvery 代表每幾鍵打錯一次。 */
function play(secondsPerKey: number, offset: number, config = NORMAL, missEvery = Infinity): Level {
  const entries = [...APPROVED.slice(offset), ...APPROVED.slice(0, offset)];
  let presses = 0;
  return simulate(splitWaves(entries, 3), config, { secondsPerKey, misses: () => ++presses % missEvery === 0 }).level;
}
const hearts = (secondsPerKey: number) => APPROVED.map((_, offset) => play(secondsPerKey, offset).hearts);

it('普通難度下，每鍵 1.8 秒能過關，放著太慢則會失敗', () => {
  expect(Math.min(...hearts(1.8))).toBeGreaterThan(0);
  expect(Math.max(...hearts(3.5))).toBe(0);
});

/** 每 20 鍵打錯一次時，各種詞條順序中過關的比例。 */
const winRate = (difficulty: Difficulty, secondsPerKey: number) => {
  const { config } = DIFFICULTIES[difficulty];
  const wins = APPROVED.filter((_, offset) => play(secondsPerKey, offset, config, 20).status === 'won');
  return wins.length / APPROVED.length;
};

it('悠閒難度下，偶爾打錯且每鍵 2.8 秒仍能過關，同樣速度在普通會失敗', () => {
  expect(winRate('easy', 2.8)).toBeGreaterThan(0.9);
  expect(winRate('normal', 2.8)).toBe(0);
});

it('地獄難度下，偶爾打錯且每鍵 0.8 秒能過關，適合普通的速度則會失敗', () => {
  expect(winRate('hell', 0.8)).toBeGreaterThan(0.9);
  expect(winRate('hell', 1.8)).toBe(0);
});
