import { afterEach, expect, it, vi } from 'vitest';
import { configFor, createDifficultyChoice, DIFFICULTIES } from './difficulty';
import { NORMAL } from './level';

const KEY = 'korean-typing-game.difficulty';

function stubStorage(saved?: string) {
  const items = new Map(saved === undefined ? [] : [[KEY, saved]]);
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  });
}
afterEach(() => vi.unstubAllGlobals());

it('依規格設定愛心、速度與打錯代價，普通維持原本的節奏', () => {
  const { easy, normal, hell } = DIFFICULTIES;
  expect([easy, normal, hell].map((d) => d.config.hearts)).toEqual([8, 5, 3]);
  expect([easy, normal, hell].map((d) => d.config.restartOnMiss)).toEqual([false, false, true]);
  expect(easy.config.timeScale).toBeGreaterThan(1);
  expect(hell.config.timeScale).toBeLessThan(1);
  expect(normal.config).toBe(NORMAL);
});

it('場景可以疊加自己的節奏，沒有指定時就是難度原本的設定', () => {
  expect(configFor('normal')).toBe(NORMAL);
  expect(configFor('hell', 2)).toEqual({ ...DIFFICULTIES.hell.config, timeScale: 1.4 });
});

it('預設為普通，並記得上次的選擇', () => {
  stubStorage();
  const choice = createDifficultyChoice();
  expect(choice.current).toBe('normal');
  choice.select('hell');
  expect(choice.current).toBe('hell');
  expect(createDifficultyChoice().current).toBe('hell');
});

it.each(['', 'nightmare', 'toString', '{"a":', 'null'])('儲存內容是 %j 時回到普通', (saved) => {
  stubStorage(saved);
  expect(createDifficultyChoice().current).toBe('normal');
});

it('無法存取儲存空間時仍可選擇，只是不會記住', () => {
  const denied = () => {
    throw new Error('denied');
  };
  vi.stubGlobal('localStorage', { getItem: denied, setItem: denied });
  const choice = createDifficultyChoice();
  expect(choice.current).toBe('normal');
  choice.select('easy');
  expect(choice.current).toBe('easy');
});
