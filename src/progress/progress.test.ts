import { describe, expect, it } from 'vitest';
import { levelStatus, nextLevelId } from './unlock';
import { openProgress, type ProgressStorage } from './store';

const KEY = 'korean-typing-game.progress';

function memory(initial?: string): ProgressStorage & { data: Map<string, string> } {
  const data = new Map(initial === undefined ? [] : [[KEY, initial]]);
  return { data, getItem: (key) => data.get(key) ?? null, setItem: (key, value) => void data.set(key, value) };
}

describe('存檔', () => {
  it('過關後重新開啟仍在', () => {
    const storage = memory();
    const first = openProgress(() => storage);
    expect(first).toMatchObject({ cleared: [], problem: null });
    first.markCleared('a-1');
    first.markCleared('a-1');
    expect(openProgress(() => storage).cleared).toEqual(['a-1']);
  });

  it('存檔帶有版本', () => {
    const storage = memory();
    openProgress(() => storage).markCleared('a-1');
    expect(JSON.parse(storage.data.get(KEY)!)).toEqual({ version: 1, cleared: ['a-1'] });
  });

  it('保留不認得的欄位與較新的版本，不弄丟其他資料', () => {
    const storage = memory('{"version":3,"cleared":["a-1"],"xp":120}');
    openProgress(() => storage).markCleared('a-2');
    expect(JSON.parse(storage.data.get(KEY)!)).toEqual({ version: 3, cleared: ['a-1', 'a-2'], xp: 120 });
  });

  it.each(['{壞掉', 'null', '[]', '"文字"', '{"version":1}', '{"version":1,"cleared":"a-1"}'])(
    '內容損壞（%s）時從頭開始並告知，之後仍可存檔',
    (broken) => {
      const storage = memory(broken);
      const progress = openProgress(() => storage);
      expect(progress).toMatchObject({ cleared: [], problem: 'corrupt' });
      progress.markCleared('a-1');
      expect(openProgress(() => storage)).toMatchObject({ cleared: ['a-1'], problem: null });
    },
  );

  it('只有部分損壞時保留仍可讀的進度', () => {
    expect(openProgress(() => memory('{"version":1,"cleared":["a-1",5,null]}'))).toMatchObject({
      cleared: ['a-1'],
      problem: 'corrupt',
    });
  });

  it('無法存取時仍記得這次的進度，並告知', () => {
    const progress = openProgress(() => {
      throw new Error('SecurityError');
    });
    expect(progress.problem).toBe('unavailable');
    progress.markCleared('a-1');
    expect(progress.cleared).toEqual(['a-1']);
  });

  it('讀得到但寫不進去時，在存檔失敗後告知', () => {
    const progress = openProgress(() => ({
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    }));
    expect(progress.problem).toBeNull();
    progress.markCleared('a-1');
    expect(progress).toMatchObject({ cleared: ['a-1'], problem: 'unavailable' });
  });
});

describe('解鎖', () => {
  const scenes = [{ levels: [{ id: 'a-1' }, { id: 'a-2' }] }, { levels: [{ id: 'b-1' }] }];
  const statuses = (...cleared: string[]) => ['a-1', 'a-2', 'b-1'].map((id) => levelStatus(scenes, cleared, id));

  it('依序解鎖，打完一個場景後解鎖下一個場景', () => {
    expect(statuses()).toEqual(['open', 'locked', 'locked']);
    expect(statuses('a-1')).toEqual(['cleared', 'open', 'locked']);
    expect(statuses('a-1', 'a-2')).toEqual(['cleared', 'cleared', 'open']);
  });

  it('Boss 戰接在場景的關卡之後，打完才解鎖下一個場景；沒有 Boss 戰的場景以最後一關代替', () => {
    const withBoss = [{ levels: [{ id: 'a-1' }], boss: { id: 'a-boss' } }, { levels: [{ id: 'b-1' }] }, { levels: [{ id: 'c-1' }] }];
    const statusOf = (id: string, ...cleared: string[]) => levelStatus(withBoss, cleared, id);
    expect(statusOf('a-boss')).toBe('locked');
    expect(statusOf('a-boss', 'a-1')).toBe('open');
    expect(statusOf('b-1', 'a-1')).toBe('locked');
    expect(statusOf('b-1', 'a-1', 'a-boss')).toBe('open');
    expect(statusOf('c-1', 'a-1', 'a-boss', 'b-1')).toBe('open');
    expect(nextLevelId(withBoss, ['a-1'])).toBe('a-boss');
  });

  it('已過關的永遠可以重玩，不認得的紀錄不影響', () => {
    expect(statuses('a-2', '已移除的關卡')).toEqual(['open', 'cleared', 'open']);
  });

  it('下一個要挑戰的關卡是第一個還沒過的，全部過關後沒有', () => {
    expect(nextLevelId(scenes, [])).toBe('a-1');
    expect(nextLevelId(scenes, ['a-1'])).toBe('a-2');
    expect(nextLevelId(scenes, ['a-1', 'a-2', 'b-1'])).toBeNull();
  });

  it('前面加了新場景時，原本開放的關卡維持開放，並建議接著玩原本的進度', () => {
    const grown = [{ levels: [{ id: 'new-1' }, { id: 'new-2' }] }, { levels: [{ id: 'a-1' }, { id: 'a-2' }, { id: 'a-3' }] }];
    const cleared = ['a-1', 'a-2'];
    expect(['new-1', 'new-2', 'a-1', 'a-2', 'a-3'].map((id) => levelStatus(grown, cleared, id))).toEqual([
      'open', 'locked', 'cleared', 'cleared', 'open',
    ]);
    expect(nextLevelId(grown, cleared)).toBe('a-3');
    expect(nextLevelId(grown, [...cleared, 'new-1'])).toBe('a-3');
    expect(nextLevelId(grown, [...cleared, 'a-3'])).toBe('new-1');
  });
});
