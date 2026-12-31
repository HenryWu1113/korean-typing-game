import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Scene, Texture } from 'three';
import { expect, it } from 'vitest';
import { removeAndDispose } from './dispose';

it('移除布景時，每一層的幾何、材質與貼圖都會釋放', () => {
  const released: string[] = [];
  const track = <T extends { addEventListener(type: 'dispose', listener: () => void): void }>(name: string, item: T): T => {
    item.addEventListener('dispose', () => released.push(name));
    return item;
  };
  const map = track('貼圖', new Texture());
  const glow = track('發光貼圖', new Texture());
  const front = track('正面', new MeshStandardMaterial({ map, emissiveMap: glow }));
  const side = track('側面', new MeshStandardMaterial());
  const sign = new Mesh(track('幾何', new BoxGeometry()), [front, side]);
  const place = new Group().add(new Group().add(sign));
  const scene = new Scene().add(place);

  removeAndDispose(place);
  expect(scene.children).toEqual([]);
  expect(new Set(released)).toEqual(new Set(['貼圖', '發光貼圖', '正面', '側面', '幾何']));
});
