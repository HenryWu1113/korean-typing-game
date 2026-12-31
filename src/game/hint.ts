/** 打錯提示何時出現與清除。不依賴畫面。 */
import type { Outcome } from './level';
import type { PlayHint } from './view';

export const NO_HINT = { miss: null, wrongCode: null };

/** 打錯時留下提示，直到打對、或被打錯的詞條不在畫面上；沒有歸咎詞條的提示在打對時清除。換波時一律清除。 */
export function hintAfter(hint: PlayHint, { level, events }: Outcome, code: string | null): PlayHint {
  let next = hint;
  for (const event of events) {
    if (event.kind === 'miss') next = { ...next, miss: event, wrongCode: code };
    if (event.kind === 'hit' || event.kind === 'cleared') next = { ...next, ...NO_HINT };
  }
  if (level.status === 'choosing') return { ...next, ...NO_HINT };
  const blamed = next.miss?.item;
  return blamed && !level.falling.some((f) => f.id === blamed.id) ? { ...next, ...NO_HINT } : next;
}
