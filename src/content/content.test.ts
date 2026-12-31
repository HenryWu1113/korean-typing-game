import { describe, expect, it } from 'vitest';
import { strokeFor } from '../hangul/layout';
import { decompose } from '../hangul/syllable';
import { expectedSymbol, press, startTyping } from '../typing/session';
import { earlierEntries, reviewEntries, SCENES } from './scenes';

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

const BOSSES = SCENES.flatMap((scene) => scene.boss ?? []);

describe.each(BOSSES)('Boss 戰 $id', ({ turns, retry, closing }) => {
  it('每句回應都能打完，且標示口吻、來源與核對狀態', () => {
    for (const { reply } of turns) {
      expect(startTyping(reply.korean).steps.length).toBeGreaterThan(0);
      expect(reply.kind).toBe('句子');
      expect(reply.register).not.toBeNull();
      expect(reply.source.trim()).not.toBe('');
      expect(reply.checked).toBe('未確認');
    }
  });

  it('對方的每句話都附中文', () => {
    for (const { korean, meaning } of [...turns.map((t) => t.line), retry, closing]) {
      expect(korean).toMatch(/[가-힣]/);
      expect(meaning.trim()).not.toBe('');
    }
  });
});

it('關卡與所有 Boss 戰中，同一個 id 或同一句韓文都是同一個詞條', () => {
  const all = [...ENTRIES, ...BOSSES.flatMap((boss) => boss.turns.map((t) => t.reply))];
  const unique = new Set(all).size;
  expect(new Set(all.map((e) => e.id)).size).toBe(unique);
  expect(new Set(all.map((e) => e.korean)).size).toBe(unique);
});

it('Boss 戰與關卡的 id 沒有重複', () => {
  const ids = [...LEVELS, ...BOSSES].map((stage) => stage.id);
  expect(new Set(ids).size).toBe(ids.length);
});

it('關卡與詞條的 id、詞條的韓文都沒有重複', () => {
  for (const values of [LEVELS.map((l) => l.id), ENTRIES.map((e) => e.id), ENTRIES.map((e) => e.korean)]) {
    expect(new Set(values).size).toBe(values.length);
  }
});

describe('校門口小吃攤（新手場景）', () => {
  const levels = SCENES[0]!.levels;
  const syllables = (korean: string) => [...korean].map((char) => decompose(char)!);
  const isDouble = (korean: string) => syllables(korean).some((s) => 'ㄲㄸㅃㅆㅉ'.includes(s.initial));
  const isCompoundVowel = (korean: string) => syllables(korean).some((s) => 'ㅘㅙㅚㅝㅞㅟㅢ'.includes(s.medial));
  const hasFinal = (korean: string) => syllables(korean).some((s) => s.final !== '');
  const usesShift = (korean: string) => startTyping(korean).steps.some((step) => strokeFor(step.symbol).shift);
  const words = levels.map((level) => level.entries.map((entry) => entry.korean));

  it('是第一個場景，之後才是便利商店；id 不可更改，否則玩家會失去進度', () => {
    expect(SCENES.slice(0, 2).map((scene) => scene.id)).toEqual(['snack-stall', 'convenience-store']);
    expect(levels.map((l) => l.id)).toEqual([1, 2, 3, 4].map((n) => `snack-stall-${n}`));
  });

  it('共 25 個辭典收錄的短單字，沒有句子', () => {
    expect(words.flat()).toHaveLength(25);
    for (const entry of levels.flatMap((l) => l.entries)) {
      expect(entry).toMatchObject({ kind: '單字', checked: '辭典' });
      expect(entry.korean.length).toBeLessThanOrEqual(3);
    }
  });

  it('Boss 戰的 id 不可更改，只用 3–5 句初學者打得出來的極短句', () => {
    const { boss } = SCENES[0]!;
    expect(boss!.id).toBe('snack-stall-boss');
    expect([3, 4, 5]).toContain(boss!.turns.length);
    for (const { reply } of boss!.turns) expect(startTyping(reply.korean).steps.length).toBeLessThanOrEqual(15);
  });

  it('每關開始前都有重點說明', () => {
    for (const level of levels) expect(level.focus).toBeTruthy();
  });

  it.each(words[0]!)('第 1 關只有單純的子音＋母音：%s', (korean) => {
    expect([hasFinal(korean), isDouble(korean), isCompoundVowel(korean), usesShift(korean)]).toEqual([false, false, false, false]);
  });

  it.each(words[1]!)('第 2 關都有終聲，但還沒有雙子音與複合母音：%s', (korean) => {
    expect([hasFinal(korean), isDouble(korean), isCompoundVowel(korean), usesShift(korean)]).toEqual([true, false, false, false]);
    // 複合終聲要連按兩鍵，新手場景不教。
    for (const { final } of syllables(korean)) expect('ㄳㄵㄶㄺㄻㄼㄽㄾㄿㅀㅄ'.includes(final) && final !== '').toBe(false);
  });

  it.each(words[2]!)('第 3 關都有雙子音或複合母音：%s', (korean) => {
    expect(isDouble(korean) || isCompoundVowel(korean)).toBe(true);
  });

  it('第 3 關兩種都練得到，第 4 關混合前三關的重點', () => {
    expect(words[2]!.filter(isDouble).length).toBeGreaterThanOrEqual(3);
    expect(words[2]!.filter(isCompoundVowel).length).toBeGreaterThanOrEqual(3);
    const mixed = words[3]!;
    for (const lesson of [hasFinal, isDouble, isCompoundVowel]) expect(mixed.some(lesson)).toBe(true);
    expect(mixed.some((korean) => !hasFinal(korean) && !isDouble(korean) && !isCompoundVowel(korean))).toBe(true);
  });
});

describe('便利商店', () => {
  const levels = SCENES.find((scene) => scene.id === 'convenience-store')!.levels;
  const sentences = levels.map((level) => level.entries.filter((e) => e.kind === '句子'));

  it('關卡的 id 不可更改，否則玩家會失去進度', () => {
    expect(levels.map((l) => l.id)).toEqual([1, 2, 3, 4].map((n) => `convenience-store-${n}`));
  });

  it('Boss 戰的 id 不可更改，對話共 6–8 句', () => {
    const { boss } = SCENES.find((scene) => scene.id === 'convenience-store')!;
    expect(boss!.id).toBe('convenience-store-boss');
    expect([6, 7, 8]).toContain(boss!.turns.length);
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

describe('咖啡廳', () => {
  const { levels, boss } = SCENES.find((scene) => scene.id === 'cafe')!;
  const sentences = levels.map((level) => level.entries.filter((e) => e.kind === '句子'));

  it('是最後一個場景；關卡與 Boss 戰的 id 不可更改，否則玩家會失去進度', () => {
    expect(SCENES.at(-1)!.id).toBe('cafe');
    expect(levels.map((l) => l.id)).toEqual([1, 2, 3, 4].map((n) => `cafe-${n}`));
    expect(boss!.id).toBe('cafe-boss');
    expect([6, 7, 8]).toContain(boss!.turns.length);
  });

  it('每關約 9 個新詞條，共 28 個單字、9 句句子，半語與해요體都有', () => {
    for (const level of levels) expect([8, 9, 10]).toContain(level.entries.length);
    expect(levels.flatMap((l) => l.entries).filter((e) => e.kind === '單字')).toHaveLength(28);
    expect(sentences.flat()).toHaveLength(9);
    expect(new Set(sentences.flat().map((s) => s.register))).toEqual(new Set(['半語', '해요體']));
  });
});

it('整個遊戲共 80 個單字；句子含 Boss 戰回應約 25 到 30 句，重複用到的只算一次', () => {
  const replies = BOSSES.flatMap((boss) => boss.turns.map((turn) => turn.reply));
  const all = [...new Set([...ENTRIES, ...replies])];
  expect(all.filter((e) => e.kind === '單字')).toHaveLength(80);
  const sentences = all.filter((e) => e.kind === '句子').length;
  expect(sentences).toBeGreaterThanOrEqual(25);
  expect(sentences).toBeLessThanOrEqual(30);
});

it('複習的來源是之前關卡的詞條', () => {
  expect(earlierEntries(LEVELS[0]!.id)).toEqual([]);
  expect(earlierEntries(LEVELS[2]!.id)).toEqual([...LEVELS[0]!.entries, ...LEVELS[1]!.entries]);
});

it('只複習過關的關卡，直接從便利商店玩起的人不會遇到沒學過的單字', () => {
  const [stall, store] = SCENES;
  expect(reviewEntries(store!.levels[1]!.id, [store!.levels[0]!.id])).toEqual(store!.levels[0]!.entries);
  const all = LEVELS.map((level) => level.id);
  expect(reviewEntries(stall!.levels[1]!.id, all)).toEqual(stall!.levels[0]!.entries);
});
