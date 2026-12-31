/** 自製幾何常用的小零件。 */
import { BoxGeometry, Mesh, MeshStandardMaterial, type BufferGeometry, type Material } from 'three';

export const matte = (color: number, extra = {}) => new MeshStandardMaterial({ color, roughness: 0.85, ...extra });

export function box(size: [number, number, number], at: [number, number, number], material: Material | Material[]): Mesh {
  const mesh = new Mesh(new BoxGeometry(...size), material);
  mesh.position.set(...at);
  return mesh;
}

export function put(geometry: BufferGeometry, material: Material | Material[], at: [number, number, number]): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(...at);
  return mesh;
}
