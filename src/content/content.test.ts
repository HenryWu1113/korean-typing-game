import { describe, expect, it } from 'vitest';
import { strokeFor } from '../hangul/layout';
import { decompose } from '../hangul/syllable';
import { expectedSymbol, press, startTyping } from '../typing/session';
import { seededRandom } from '../game/random';
import { drawEntries, reviewEntries, SCENES } from './scenes';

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

const BOSSES = SCENES.map((scene) => scene.boss);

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
  const ids = [...LEVELS, ...BOSSES].map((challenge) => challenge.id);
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

  it('都是辭典收錄的短單字，沒有句子', () => {
    for (const entry of levels.flatMap((l) => l.entries)) {
      expect(entry).toMatchObject({ kind: '單字', checked: '辭典' });
      expect(entry.korean.length).toBeLessThanOrEqual(3);
    }
  });

  it('Boss 戰的 id 不可更改，只用 3–5 句初學者打得出來的極短句', () => {
    const { boss } = SCENES[0]!;
    expect(boss.id).toBe('snack-stall-boss');
    expect([3, 4, 5]).toContain(boss.turns.length);
    for (const { reply } of boss.turns) expect(startTyping(reply.korean).steps.length).toBeLessThanOrEqual(15);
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
    expect(boss.id).toBe('convenience-store-boss');
    expect([6, 7, 8]).toContain(boss.turns.length);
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
    expect(boss.id).toBe('cafe-boss');
    expect([6, 7, 8]).toContain(boss.turns.length);
  });

  it('句子的半語與해요體都有', () => {
    expect(new Set(sentences.flat().map((s) => s.register))).toEqual(new Set(['半語', '해요體']));
  });
});

it('整個遊戲共 300 個單字；句子含 Boss 戰回應約 80 句，重複用到的只算一次', () => {
  const replies = BOSSES.flatMap((boss) => boss.turns.map((turn) => turn.reply));
  const all = [...new Set([...ENTRIES, ...replies])];
  expect(all.filter((e) => e.kind === '單字')).toHaveLength(300);
  const sentences = all.filter((e) => e.kind === '句子').length;
  expect(sentences).toBeGreaterThanOrEqual(75);
  expect(sentences).toBeLessThanOrEqual(85);
});

it('中文意思沒有重複，只看中文時才分得出要打哪一個', () => {
  const meanings = ENTRIES.map((entry) => entry.meaning);
  expect(meanings.filter((meaning, i) => meanings.indexOf(meaning) !== i)).toEqual([]);
});

describe.each(LEVELS)('$id 的抽題', (level) => {
  const words = level.entries.filter((e) => e.kind === '單字');
  const sentences = level.entries.filter((e) => e.kind === '句子');
  const draw = (met: readonly string[], seed: number) => drawEntries(level, (e) => met.includes(e.id), seededRandom(seed));

  it('單字與句子都至少夠抽兩次不重複', () => {
    expect(words.length).toBeGreaterThanOrEqual(level.draw.words * 2);
    expect(sentences.length).toBeGreaterThanOrEqual(level.draw.sentences * 2);
    expect(level.draw.words + level.draw.sentences).toBeGreaterThanOrEqual(6);
    expect(level.draw.words + level.draw.sentences).toBeLessThanOrEqual(10);
  });

  it('每次抽出固定數量的單字與句子，不重複，而且每次不同', () => {
    const drawn = draw([], 1);
    expect(drawn.filter((e) => e.kind === '單字')).toHaveLength(level.draw.words);
    expect(drawn.filter((e) => e.kind === '句子')).toHaveLength(level.draw.sentences);
    expect(new Set(drawn).size).toBe(drawn.length);
    expect(new Set(draw([], 2))).not.toEqual(new Set(drawn));
  });

  it('沒遇過的優先，因此重玩幾次就會遇到全部', () => {
    const met: string[] = [];
    for (let play = 0; met.length < level.entries.length; play++) {
      expect(play).toBeLessThan(8);
      const drawn = draw(met, play);
      const fresh = drawn.filter((e) => !met.includes(e.id));
      if (play === 1) expect(fresh).toEqual(drawn);
      met.push(...fresh.map((e) => e.id));
    }
  });
});

it('複習的來源是到這一關為止遇過的詞條，沒遇過的與後面關卡的都不會出現', () => {
  const [first, second, third] = LEVELS;
  const met = new Set([first!.entries[0]!, second!.entries[3]!, third!.entries[1]!]);
  expect(reviewEntries(first!.id, (e) => met.has(e))).toEqual([first!.entries[0]]);
  expect(reviewEntries(second!.id, (e) => met.has(e))).toEqual([first!.entries[0], second!.entries[3]]);
  expect(reviewEntries(second!.id, () => false)).toEqual([]);
});
