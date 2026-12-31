import { describe, expect, it } from 'vitest';
import type { ContentEntry } from '../content/entry';
import { SCENES, type SceneContent } from '../content/scenes';
import { NEW_MASTERY, type Mastery } from '../progress/mastery';
import { collect, filterCollection, type StatusFilter } from './collection';
import { sceneSections } from './view';

const entry = (id: string): ContentEntry => ({
  id,
  korean: `韓-${id}`,
  meaning: `中-${id}`,
  register: null,
  scene: '便利商店',
  kind: '單字',
  source: '自行挑選',
  checked: '辭典',
});
const scene = (id: string, name: string, ...levels: string[][]) =>
  ({ id, name, levels: levels.map((ids, i) => ({ id: `${id}-${i}`, name: '', entries: ids.map(entry) })) }) as unknown as SceneContent;

const STORE = scene('store', '商店', ['water', 'milk'], ['beer']);
const CAFE = scene('cafe', '咖啡廳', ['latte', 'cake']);
const mastery = (changes: Partial<Mastery>): Mastery => ({ ...NEW_MASTERY, ...changes });

describe('依場景收集', () => {
  it('各場景列出遇過的詞條與總數，剛遇過、還沒打對的也算', () => {
    const [store, cafe] = collect([STORE, CAFE], { beer: mastery({ stage: 2 }), water: NEW_MASTERY });
    expect(store).toMatchObject({ id: 'store', name: '商店', total: 3 });
    expect(store!.met.map((m) => [m.entry.id, m.mastery.stage])).toEqual([['water', 1], ['beer', 2]]);
    expect(cafe).toMatchObject({ met: [], total: 2 });
  });

  it('存檔中不認得的詞條不計入', () => {
    expect(collect([CAFE], { removed: NEW_MASTERY })[0]).toMatchObject({ met: [], total: 2 });
    expect(collect([scene('s', '', ['toString'])], {})[0]!.met).toEqual([]);
  });

  it('只在 Boss 戰出現的回應不記錄熟練度，因此不算進總數', () => {
    const everyLevelEntry = SCENES.flatMap((s) => s.levels.flatMap((l) => l.entries.map((e) => [e.id, NEW_MASTERY])));
    for (const { met, total } of collect(SCENES, Object.fromEntries(everyLevelEntry))) expect(met).toHaveLength(total);
  });
});

describe('篩選', () => {
  const all = collect([STORE, CAFE], {
    water: mastery({ stage: 1, trouble: 2 }),
    milk: mastery({ stage: 3, trouble: 1 }),
    beer: mastery({ stage: 2, trouble: 5 }),
    latte: mastery({ stage: 3 }),
  });
  const ids = (sceneId: string | null, status: StatusFilter) =>
    filterCollection(all, { sceneId, status }).map((s) => [s.id, s.met.map((m) => m.entry.id)]);

  it('不篩選時列出所有場景', () => {
    expect(ids(null, 'all')).toEqual([['store', ['water', 'milk', 'beer']], ['cafe', ['latte']]]);
  });

  it('可同時依場景與提示階段篩選，沒有符合的場景不列出', () => {
    expect(ids('cafe', 'all')).toEqual([['cafe', ['latte']]]);
    expect(ids(null, 3)).toEqual([['store', ['milk']], ['cafe', ['latte']]]);
    expect(ids('store', 3)).toEqual([['store', ['milk']]]);
    expect(ids('cafe', 1)).toEqual([]);
  });

  it('常錯的由多到少排列；只打錯過一次的不算', () => {
    expect(ids(null, 'troubled')).toEqual([['store', ['beer', 'water']]]);
  });
});

describe('畫面', () => {
  const html = (status: StatusFilter, met: Record<string, Mastery>) =>
    sceneSections(filterCollection(collect([STORE, CAFE], met), { sceneId: null, status }), status);

  it('沒遇過的詞條只看得出數量，HTML 不含韓文、中文或 id', () => {
    const page = html('all', { water: NEW_MASTERY });
    expect(page).toContain('韓-water');
    expect(page).toContain('1 / 3');
    for (const id of ['milk', 'beer', 'latte', 'cake']) expect(page).not.toContain(id);
  });

  it('辭典未載或未確認的詞條有標示與附註', () => {
    const odd = scene('s', '', []);
    const entries = [
      { ...entry('a'), checked: '口語' as const, note: '附註內容' },
      { ...entry('b'), kind: '句子' as const, register: '半語' as const, checked: '未確認' as const },
      entry('c'),
    ];
    const page = (e: ContentEntry) =>
      sceneSections([{ id: odd.id, name: '', total: 1, met: [{ entry: e, mastery: NEW_MASTERY }] }], 'all');
    expect(page(entries[0]!)).toMatch(/辭典未載[\s\S]*附註內容/);
    expect(page(entries[1]!)).toMatch(/半語[\s\S]*未經母語者確認/);
    expect(page(entries[2]!)).not.toMatch(/辭典未載|未經母語者確認/);
  });
});
