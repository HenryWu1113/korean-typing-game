import { expect, it } from 'vitest';
import { neighbour, type Box } from './navigation';

// 上排三張窄卡，下排兩張寬卡：
// [0][1][2]
// [ 3 ][ 4 ]
const box = (left: number, top: number, width: number): Box => ({ left, top, width });
const BOXES = [box(0, 0, 100), box(100, 0, 100), box(200, 0, 100), box(0, 80, 150), box(150, 80, 150)];

it('左右鍵依序移動，頭尾不動', () => {
  expect(neighbour(BOXES, 2, 'ArrowRight')).toBe(3);
  expect(neighbour(BOXES, 3, 'ArrowLeft')).toBe(2);
  expect(neighbour(BOXES, 0, 'ArrowLeft')).toBe(0);
  expect(neighbour(BOXES, 4, 'ArrowRight')).toBe(4);
});

it('上下鍵移到相鄰一排中水平最接近的，沒有更上或更下時不動', () => {
  expect(neighbour(BOXES, 2, 'ArrowDown')).toBe(4);
  expect(neighbour(BOXES, 0, 'ArrowDown')).toBe(3);
  expect(neighbour(BOXES, 4, 'ArrowUp')).toBe(2);
  expect(neighbour(BOXES, 1, 'ArrowUp')).toBe(1);
  expect(neighbour(BOXES, 3, 'ArrowDown')).toBe(3);
});

it('Home 與 End 到頭尾，其他鍵不處理', () => {
  expect(neighbour(BOXES, 2, 'Home')).toBe(0);
  expect(neighbour(BOXES, 2, 'End')).toBe(4);
  expect(neighbour(BOXES, 2, 'KeyA')).toBeNull();
});
