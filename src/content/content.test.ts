import { describe, expect, it } from 'vitest';
import { strokeFor } from '../hangul/layout';
import { expectedSymbol, press, startTyping } from '../typing/session';
import { earlierEntries, SCENES } from './scenes';

const LEVELS = SCENES.flatMap((scene) => scene.levels);
const ENTRIES = LEVELS.flatMap((level) => level.entries);

describe.each(ENTRIES)('$korean', (entry) => {
  it('可以用두벌식按鍵打完', () => {
    let session = startTyping(entry.korean);
    let kind = '';
    for (let next = expectedSymbol(session); next !== null; next = expectedSymbol(session)) {
      const outcome = press(session, strokeFor(next));
      session = outcome.session;
      kind = outcome.result.kind;
    }
    expect(kind).toBe('complete');
  });

  it('必要欄位齊全，未載於辭典的用法有說明', () => {
    expect(entry.meaning.trim()).not.toBe('');
    expect(entry.source.trim()).not.toBe('');
    if (entry.kind === '句子') expect(entry.register).not.toBeNull();
    if (entry.checked === '口語') expect(entry.note).toBeTruthy();
  });
});

it('關卡與詞條的 id、詞條的韓文都沒有重複', () => {
  for (const values of [LEVELS.map((l) => l.id), ENTRIES.map((e) => e.id), ENTRIES.map((e) => e.korean)]) {
    expect(new Set(values).size).toBe(values.length);
  }
});

describe('便利商店', () => {
  const levels = SCENES.find((scene) => scene.id === 'convenience-store')!.levels;
  const sentences = levels.map((level) => level.entries.filter((e) => e.kind === '句子'));

  it('關卡的 id 不可更改，否則玩家會失去進度', () => {
    expect(levels.map((l) => l.id)).toEqual([1, 2, 3, 4].map((n) => `convenience-store-${n}`));
  });

  it('每關約 9 個新詞條，共 27 個單字、8 句句子', () => {
    for (const level of levels) expect([8, 9, 10]).toContain(level.entries.length);
    expect(levels.flatMap((l) => l.entries).filter((e) => e.kind === '單字')).toHaveLength(27);
    expect(sentences.flat()).toHaveLength(8);
  });

  it('句子從後面的關卡開始出現，半語與해요體都有', () => {
    expect(sentences.map((s) => s.length > 0)).toEqual([false, false, true, true]);
    expect(new Set(sentences.flat().map((s) => s.register))).toEqual(new Set(['半語', '해요體']));
  });
});

it('複習的來源是之前關卡的詞條', () => {
  expect(earlierEntries(LEVELS[0]!.id)).toEqual([]);
  expect(earlierEntries(LEVELS[2]!.id)).toEqual([...LEVELS[0]!.entries, ...LEVELS[1]!.entries]);
});
