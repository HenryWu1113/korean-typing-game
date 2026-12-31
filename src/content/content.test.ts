import { describe, expect, it } from 'vitest';
import { strokeFor } from '../hangul/layout';
import { expectedSymbol, press, startTyping } from '../typing/session';
import { CONVENIENCE_STORE } from './convenience-store';

describe.each(CONVENIENCE_STORE)('$korean', (entry) => {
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

it('沒有重複的詞條', () => {
  expect(new Set(CONVENIENCE_STORE.map((e) => e.korean)).size).toBe(CONVENIENCE_STORE.length);
});
