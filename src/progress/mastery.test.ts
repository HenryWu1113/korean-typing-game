import { describe, expect, it } from 'vitest';
import { completedFlawlessly, landed, localDate, mistyped, NEW_MASTERY, reviewOrder, type Mastery } from './mastery';

const MONDAY = '2027-01-04';
const TUESDAY = '2027-01-05';

describe('升階', () => {
  it('在不同關卡累計 2 次一鍵不錯便升一階，並重新累計', () => {
    const once = completedFlawlessly(NEW_MASTERY, 'a-1', MONDAY);
    expect(once.stage).toBe(1);
    const twice = completedFlawlessly(once, 'a-2', MONDAY);
    expect(twice.stage).toBe(2);
    const third = completedFlawlessly(twice, 'a-3', MONDAY);
    expect(third.stage).toBe(2);
    expect(completedFlawlessly(third, 'a-4', MONDAY).stage).toBe(3);
  });

  it('同一關卡同一天只計一次，隔天可以再計', () => {
    let m = completedFlawlessly(NEW_MASTERY, 'a-1', MONDAY);
    m = completedFlawlessly(m, 'a-1', MONDAY);
    expect(m.stage).toBe(1);
    expect(completedFlawlessly(m, 'a-1', TUESDAY).stage).toBe(2);
  });

  it('中間玩過別的關卡，或升階、退階之後，當天仍不能在同一關再計', () => {
    let m = completedFlawlessly(NEW_MASTERY, 'a-1', MONDAY);
    m = completedFlawlessly(m, 'a-2', MONDAY);
    m = landed(m);
    m = completedFlawlessly(completedFlawlessly(m, 'a-1', MONDAY), 'a-2', MONDAY);
    expect(m).toMatchObject({ stage: 1, progress: 0 });
  });

  it('第 3 階段是最高階', () => {
    const top: Mastery = { ...NEW_MASTERY, stage: 3 };
    const m = completedFlawlessly(completedFlawlessly(top, 'a-1', MONDAY), 'a-2', MONDAY);
    expect(m.stage).toBe(3);
  });
});

describe('退階', () => {
  it('落地退一階並重新累計，最低為第 1 階段', () => {
    const m = landed({ ...NEW_MASTERY, stage: 3, progress: 1 });
    expect(m).toMatchObject({ stage: 2, progress: 0 });
    expect(landed(landed(m)).stage).toBe(1);
  });

  it('打錯不退階，也不影響累計', () => {
    expect(mistyped({ ...NEW_MASTERY, stage: 2, progress: 1 })).toMatchObject({ stage: 2, progress: 1 });
  });
});

describe('當地日期', () => {
  it('以電腦的當地時間換日，不是 UTC', () => {
    expect(localDate(new Date(2027, 0, 4, 0, 0, 1))).toBe('2027-01-04');
    expect(localDate(new Date(2027, 0, 4, 23, 59, 59))).toBe('2027-01-04');
    expect(localDate(new Date(2027, 10, 30, 12))).toBe('2027-11-30');
  });
});

describe('複習安排', () => {
  const order = (records: Record<string, Mastery>, random = () => 0.5) =>
    reviewOrder(['沒錯過', '打錯過', '漏掉過'], (e) => records[e] ?? NEW_MASTERY, random);
  const records = { 打錯過: mistyped(NEW_MASTERY), 漏掉過: landed(NEW_MASTERY) };

  it('漏掉的最優先，其次是打錯的', () => {
    for (const random of [() => 0, () => 0.5, () => 0.99]) {
      expect(order(records, random)).toEqual(['漏掉過', '打錯過', '沒錯過']);
    }
  });

  it('越常錯越優先', () => {
    const often = mistyped(mistyped(mistyped(NEW_MASTERY)));
    expect(order({ ...records, 打錯過: often })[0]).toBe('打錯過');
  });

  it('後來打得好就不再優先，即使當天已計過', () => {
    let m = records.漏掉過;
    for (let i = 0; i < 2; i++) m = completedFlawlessly(m, 'a-1', MONDAY);
    expect(order({ ...records, 漏掉過: m })[0]).toBe('打錯過');
  });

  it('一樣熟的隨機排列', () => {
    expect(order({}, () => 0)).not.toEqual(order({}, () => 0.99));
  });
});
