/** 安排一個關卡裡每個詞條出現幾次、在哪一波。不依賴畫面，隨機來源由外部指定。 */
import { startTyping } from '../typing/session';
import type { Entry } from './level';
import { shuffle } from './random';

/** 複習占全部出現次數的比例。 */
const REVIEW_SHARE = 0.3;
/** 一關大約要按幾鍵；每鍵約 1.5 秒時，一關約 3 分鐘。長句多的關卡就少重複幾次。 */
const TARGET_STROKES = 115;

export interface LevelPlan<T extends Entry> {
  /** 本關的新詞條。 */
  fresh: readonly T[];
  /** 可複習的詞條，排在前面的優先。 */
  review: readonly T[];
  waves: number;
  random: () => number;
}

/** 新詞條各出現一到兩次；可複習的不足時才會再多出現。同一詞條一定分在不同波，因此不會同時在畫面上。 */
export function planLevel<T extends Entry>({ fresh, review, waves, random }: LevelPlan<T>): T[][] {
  const order = shuffle(fresh, random);
  const candidates = review.filter((entry) => !fresh.includes(entry));

  let repeated: T[] = [];
  let counts = appearances(order, repeated, candidates);
  for (const entry of order) {
    const more = appearances(order, [...repeated, entry], candidates);
    if (totalStrokes(more) > TARGET_STROKES) continue;
    repeated = [...repeated, entry];
    counts = more;
  }
  return spread(counts, waves).map((wave) => shuffle(wave, random));
}

function appearances<T extends Entry>(fresh: readonly T[], repeated: readonly T[], review: readonly T[]): Map<T, number> {
  const base = fresh.length + repeated.length;
  const wanted = Math.round((base * REVIEW_SHARE) / (1 - REVIEW_SHARE));
  const reviewed = review.slice(0, wanted);
  // 複習不足時以新詞條補上，先補只出現一次的。
  const once = fresh.filter((entry) => !repeated.includes(entry));
  const fillers = [...once, ...repeated, ...once].slice(0, wanted - reviewed.length);
  const counts = new Map<T, number>();
  for (const entry of [...fresh, ...repeated, ...reviewed, ...fillers]) counts.set(entry, (counts.get(entry) ?? 0) + 1);
  return counts;
}

/** 把詞條分到各波，讓每波要按的鍵數相近，同一詞條不在同一波重複。 */
function spread<T extends Entry>(counts: ReadonlyMap<T, number>, waveCount: number): T[][] {
  const waves = Array.from({ length: waveCount }, () => ({ entries: [] as T[], strokes: 0 }));
  const hardestFirst = [...counts].sort(([a, m], [b, n]) => n - m || strokes(b) - strokes(a));
  for (const [entry, count] of hardestFirst) {
    const lightest = [...waves].sort((a, b) => a.strokes - b.strokes).slice(0, count);
    for (const wave of lightest) {
      wave.entries.push(entry);
      wave.strokes += strokes(entry);
    }
  }
  return waves.map((wave) => wave.entries);
}

const strokes = (entry: Entry) => startTyping(entry.korean).steps.length;
const totalStrokes = (counts: ReadonlyMap<Entry, number>) =>
  [...counts].reduce((sum, [entry, count]) => sum + strokes(entry) * count, 0);
