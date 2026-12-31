/** 可重現的隨機來源。 */

/** mulberry32：同一個種子永遠得到同樣的結果，方便測試重現。 */
export function random(seed: number): { value: number; seed: number } {
  const next = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(next ^ (next >>> 15), 1 | next);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return { value: ((t ^ (t >>> 14)) >>> 0) / 2 ** 32, seed: next };
}

/** 用法與 Math.random 相同，但由種子決定結果。 */
export function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    const roll = random(state);
    state = roll.seed;
    return roll.value;
  };
}

export function shuffle<T>(items: readonly T[], next: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}
