import { describe, expect, it } from 'vitest';
import { NEW_MASTERY, type Mastery } from './mastery';
import { levelStatus, nextLevelId, stagesLeft } from './unlock';
import { openProgress, type ProgressStorage } from './store';
import { SCENES } from '../content/scenes';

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
    expect(JSON.parse(storage.data.get(KEY)!)).toEqual({ version: 2, cleared: ['a-1'] });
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

describe('熟練度存檔', () => {
  const WATER: Mastery = { stage: 2, progress: 1, countedOn: '2027-01-04', countedLevels: ['a-1'], trouble: 3 };
  const saved = (mastery: unknown, cleared: unknown = ['a-1']) => memory(JSON.stringify({ version: 1, cleared, mastery }));

  it('重新開啟仍在，並保留過關進度', () => {
    const storage = memory('{"version":1,"cleared":["a-1"]}');
    const first = openProgress(() => storage);
    expect(first).toMatchObject({ mastery: {}, problem: null });
    first.setMastery('water', WATER);
    first.markCleared('a-2');
    expect(openProgress(() => storage)).toMatchObject({ cleared: ['a-1', 'a-2'], mastery: { water: WATER }, problem: null });
  });

  it.each([5, null, [], '文字'])('整份熟練度損壞（%j）時告知，但不弄丟過關進度', (broken) => {
    const storage = saved(broken);
    const progress = openProgress(() => storage);
    expect(progress).toMatchObject({ cleared: ['a-1'], mastery: {}, problem: 'corrupt' });
    progress.setMastery('water', WATER);
    expect(openProgress(() => storage)).toMatchObject({ cleared: ['a-1'], mastery: { water: WATER }, problem: null });
  });

  it.each([
    null,
    {},
    { ...NEW_MASTERY, stage: 4 },
    { ...NEW_MASTERY, stage: '2' },
    { ...NEW_MASTERY, progress: 2 },
    { ...NEW_MASTERY, progress: -1 },
    { ...NEW_MASTERY, countedOn: 5 },
    { ...NEW_MASTERY, countedLevels: 'a-1' },
    { ...NEW_MASTERY, trouble: 1e9 },
  ])('單筆損壞（%j）時只捨棄那一筆', (broken) => {
    const progress = openProgress(() => saved({ water: WATER, bread: broken }));
    expect(progress).toMatchObject({ cleared: ['a-1'], problem: 'corrupt' });
    expect(progress.mastery).toEqual({ water: WATER });
  });

  it('過關進度損壞時不弄丟熟練度', () => {
    expect(openProgress(() => saved({ water: WATER }, '壞掉'))).toMatchObject({
      cleared: [],
      mastery: { water: WATER },
      problem: 'corrupt',
    });
  });

  it('無法存取時仍記得這次的熟練度', () => {
    const progress = openProgress(() => {
      throw new Error('SecurityError');
    });
    progress.setMastery('water', WATER);
    expect(progress.mastery).toEqual({ water: WATER });
  });
});

describe('經驗值存檔', () => {
  const WATER: Mastery = { stage: 2, progress: 1, countedOn: '2027-01-04', countedLevels: ['a-1'], trouble: 3 };

  it('舊存檔從 0 開始；累加後重新開啟仍在，並保留過關進度與熟練度', () => {
    const storage = memory(JSON.stringify({ version: 1, cleared: ['a-1'], mastery: { water: WATER } }));
    const first = openProgress(() => storage);
    expect(first).toMatchObject({ xp: 0, problem: null });
    first.addXp(100);
    first.addXp(65);
    expect(openProgress(() => storage)).toMatchObject({ xp: 165, cleared: ['a-1'], mastery: { water: WATER }, problem: null });
  });

  it.each(['"120"', '-5', '1.5', 'null', '[]', '1e400'])('損壞（%s）時從 0 開始並告知，但不弄丟其他進度', (broken) => {
    const storage = memory(`{"version":1,"cleared":["a-1"],"mastery":{"water":${JSON.stringify(WATER)}},"xp":${broken}}`);
    const progress = openProgress(() => storage);
    expect(progress).toMatchObject({ xp: 0, cleared: ['a-1'], mastery: { water: WATER }, problem: 'corrupt' });
    progress.addXp(20);
    expect(openProgress(() => storage)).toMatchObject({ xp: 20, cleared: ['a-1'], mastery: { water: WATER }, problem: null });
  });

  it('其他進度損壞時不弄丟經驗值', () => {
    expect(openProgress(() => memory('{"version":1,"cleared":5,"mastery":5,"xp":120}'))).toMatchObject({ xp: 120, problem: 'corrupt' });
  });

  it('無法存取時仍記得這次的經驗值', () => {
    const progress = openProgress(() => {
      throw new Error('SecurityError');
    });
    progress.addXp(20);
    expect(progress.xp).toBe(20);
  });
});

describe('兩個分頁同時開著', () => {
  const WATER: Mastery = { ...NEW_MASTERY, stage: 2 };
  const BREAD: Mastery = { ...NEW_MASTERY, trouble: 3 };

  it('各自存檔時，過關、熟練度與經驗值都不互相覆蓋', () => {
    const storage = memory();
    const [a, b] = [openProgress(() => storage), openProgress(() => storage)];
    a.markCleared('a-1');
    a.setMastery('water', WATER);
    a.addXp(100);
    b.markCleared('a-2');
    b.setMastery('bread', BREAD);
    b.addXp(20);
    const all = { cleared: ['a-1', 'a-2'], mastery: { water: WATER, bread: BREAD }, xp: 120 };
    expect(openProgress(() => storage)).toMatchObject(all);
    expect(b).toMatchObject(all);
  });

  it('兩邊過了同一關只記一次；同一詞條以後存的為準', () => {
    const storage = memory();
    const [a, b] = [openProgress(() => storage), openProgress(() => storage)];
    for (const tab of [a, b]) tab.markCleared('a-1');
    a.setMastery('water', WATER);
    b.setMastery('water', BREAD);
    expect(openProgress(() => storage)).toMatchObject({ cleared: ['a-1'], mastery: { water: BREAD } });
  });

  it('玩到一半才讀不到或內容損壞時，以記憶體中的進度為準', () => {
    const storage = memory();
    let blocked = false;
    const progress = openProgress(() => {
      if (blocked) throw new Error('SecurityError');
      return storage;
    });
    progress.addXp(100);
    blocked = true;
    progress.addXp(20);
    expect(progress).toMatchObject({ xp: 120, problem: 'unavailable' });
    blocked = false;
    storage.data.set(KEY, '{壞掉');
    progress.markCleared('a-1');
    expect(openProgress(() => storage)).toMatchObject({ xp: 120, cleared: ['a-1'], problem: null });
  });

  it('之前沒存成功的變更，之後能存時一併補上，也不蓋掉另一個分頁', () => {
    const storage = memory();
    let full = true;
    const progress = openProgress(() => ({
      getItem: storage.getItem,
      setItem: (key, value) => {
        if (full) throw new Error('QuotaExceededError');
        storage.setItem(key, value);
      },
    }));
    progress.markCleared('a-1');
    progress.addXp(20);
    expect(progress).toMatchObject({ cleared: ['a-1'], xp: 20 });
    openProgress(() => storage).addXp(100);
    full = false;
    progress.addXp(5);
    expect(openProgress(() => storage)).toMatchObject({ cleared: ['a-1'], xp: 125 });
  });
});

describe('新手場景加上 Boss 戰之前的存檔', () => {
  const STALL = [1, 2, 3, 4].map((n) => `snack-stall-${n}`);
  const store1 = (storage: ProgressStorage) => {
    const { cleared, opened } = openProgress(() => storage);
    return levelStatus(SCENES, cleared, 'convenience-store-1', opened);
  };

  it('已過新手第 4 關的舊存檔，便利商店第 1 關維持開放，之後再存檔、重開也一樣', () => {
    const storage = memory(JSON.stringify({ version: 1, cleared: STALL }));
    expect(store1(storage)).toBe('open');
    openProgress(() => storage).addXp(5);
    expect(store1(storage)).toBe('open');
  });

  it('新玩家要打完新手 Boss 戰，便利商店才會開放', () => {
    const storage = memory();
    for (const id of STALL) openProgress(() => storage).markCleared(id);
    expect(store1(storage)).toBe('locked');
    openProgress(() => storage).markCleared('snack-stall-boss');
    expect(store1(storage)).toBe('open');
  });

  it('還沒過新手第 4 關的舊存檔，照新規則解鎖', () => {
    const storage = memory(JSON.stringify({ version: 1, cleared: STALL.slice(0, 3) }));
    openProgress(() => storage).markCleared('snack-stall-4');
    expect(store1(storage)).toBe('locked');
  });

  it('開放紀錄損壞時告知，但不弄丟過關進度', () => {
    const progress = openProgress(() => memory(JSON.stringify({ version: 2, cleared: STALL, opened: 5 })));
    expect(progress).toMatchObject({ cleared: STALL, opened: [], problem: 'corrupt' });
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

  it('數得出還有幾個沒過關，跳過的也算，不認得的紀錄不影響', () => {
    expect(stagesLeft(scenes, [])).toBe(3);
    expect(stagesLeft(scenes, ['a-2', 'b-1', '已移除的關卡'])).toBe(1);
    expect(stagesLeft(scenes, ['a-1', 'a-2', 'b-1'])).toBe(0);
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
