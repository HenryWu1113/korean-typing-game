/** 各場景共用的街道。x 向右、y 向上、z 朝向鏡頭；馬路從 z = 1.7 開始。中間 x = ±3 之間留給各場景的店面，見 places。 */
import {
  CatmullRomCurve3, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PointLight, SphereGeometry,
  TubeGeometry, Vector3, type Texture,
} from 'three';
import { restyle, type ModelName, type Models } from './models';
import { box, matte } from './parts';
import { paint, sign } from './signs';

export function buildStreet(models: Models): Group {
  const street = new Group();
  street.add(sidewalk(), neighbours(models), skyline(models), utilityPoles());
  return street;
}

function sidewalk(): Group {
  const group = new Group();
  const tiles = paint(4, 1, (c, w, h) => {
    c.fillStyle = '#46545c';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#35424a';
    c.lineWidth = 3;
    for (let x = 0; x <= w; x += w / 12) c.strokeRect(x, 0, w / 12, h / 2), c.strokeRect(x - w / 24, h / 2, w / 12, h / 2);
  });
  tiles.wrapS = tiles.wrapT = 1000;
  tiles.repeat.set(6, 2);
  const top = new MeshStandardMaterial({ map: tiles, roughness: 0.45 });
  const side = matte(0x59666d);
  group.add(box([26, 0.12, 4.2], [0, -0.06, -0.4], [side, side, top, side, side, side]));
  return group;
}

/** Kenney 的建築共用一張色票，藍色是玻璃。把玻璃換成室內燈光色，其餘不發光。 */
function windowGlow(palette: Texture): Texture {
  const source = palette.image as CanvasImageSource & { width: number; height: number };
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [source.width, source.height];
  const c = canvas.getContext('2d')!;
  c.drawImage(source, 0, 0);
  const pixels = c.getImageData(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const [r, , b] = pixels.data.subarray(i, i + 3) as unknown as [number, number, number];
    const glass = b > 150 && b - r > 60;
    pixels.data.set(glass ? [255, 196, 120] : [0, 0, 0], i);
  }
  c.putImageData(pixels, 0, 0);
  const glow = palette.clone();
  glow.image = canvas;
  glow.needsUpdate = true;
  return glow;
}

function neighbours(models: Models): Group {
  const group = new Group();
  let windows: Texture | null = null;
  const night = (tint: number, glow: number) => (m: MeshStandardMaterial) => {
    windows ??= m.map && windowGlow(m.map);
    m.color.setHex(tint);
    m.emissive.setHex(0xffffff);
    m.emissiveMap = windows;
    m.emissiveIntensity = glow;
  };
  const buildings: [ModelName, number, number, number, number, number][] = [
    ['building-h', -4.35, -1.35, 2.75, 0xffffff, 0.6],
    ['building-f', -6.75, -1.5, 2.75, 0xa58f9c, 0.35],
    ['building-d', 4.25, -1.25, 2.75, 0x9a9fb8, 0.5],
    ['building-g', 6.75, -1.4, 2.75, 0x8ea8ab, 0.65],
    ['building-a', 9.4, -1.6, 2.75, 0xa0a0a8, 0.4],
    ['building-a', -9.3, -1.6, 2.75, 0xa0a0a8, 0.4],
  ];
  for (const [name, x, z, scale, tint, glow] of buildings)
    group.add(restyle(models.place(name, { at: [x, 0, z], scale }), night(tint, glow)));

  // 伸出牆面的直式招牌
  const blades = [
    { text: '분식', size: [0.5, 1.05], background: '#ffd23e', color: '#b3261e', x: -3.35, y: 2.35 },
    { text: '미용실', size: [0.46, 1.4], background: '#102a3d', color: '#6fe6ff', neon: true, x: -5.45, y: 2.75 },
    { text: '약국', size: [0.5, 1.05], background: '#ffffff', color: '#0b8a4a', x: 3.35, y: 2.35 },
    { text: '치킨', size: [0.52, 1.15], background: '#3a0d08', color: '#ffb03a', neon: true, x: 5.45, y: 2.9 },
  ] as const;
  for (const { x, y, ...spec } of blades) {
    const mesh = sign({ ...spec, size: [...spec.size], vertical: true, brightness: 'neon' in spec ? 1.3 : 0.45 });
    mesh.position.set(x, y, 0.42);
    group.add(mesh);
    group.add(box([0.04, 0.04, 0.5], [x, y + spec.size[1] / 2 - 0.1, 0.12], matte(0x39464d)));
  }
  const glows: [number, number, number][] = [[-4.6, 0x5fd8ff, 3.5], [4.7, 0xff9a3a, 3.5]];
  for (const [x, color, power] of glows) {
    const light = new PointLight(color, power, 4.5, 1.7);
    light.position.set(x, 1.9, 0.9);
    group.add(light);
  }
  return group;
}

function skyline(models: Models): Group {
  const group = new Group();
  const names: ModelName[] = ['low-detail-building-a', 'low-detail-building-h', 'low-detail-building-c', 'low-detail-building-wide-b', 'low-detail-building-l'];
  for (let i = 0; i < 15; i++) {
    const tower = models.place(names[i % names.length]!, {
      at: [(i - 7) * 2.1 + Math.sin(i * 5) * 0.5, 0, -9 - (i % 3) * 2],
      scale: 3.2 + ((i * 7) % 5) * 0.35,
    });
    group.add(restyle(tower, (m) => { m.color.setHex(0x4c6378); }));
  }
  return group;
}

function utilityPoles(): Group {
  const group = new Group();
  const concrete = matte(0x67737a);
  const wire = new MeshBasicMaterial({ color: 0x05090c });
  const xs = [-10, -4.1, 4.2, 10.4];
  for (const x of xs) {
    const pole = new Mesh(new CylinderGeometry(0.05, 0.08, 5.2, 10), concrete);
    pole.position.set(x, 2.6, 1.35);
    group.add(pole, box([0.9, 0.05, 0.05], [x, 4.75, 1.35], concrete), box([0.7, 0.05, 0.05], [x, 4.45, 1.35], concrete));
  }
  const transformer = new Mesh(new CylinderGeometry(0.13, 0.13, 0.4, 12), matte(0x55636b));
  transformer.position.set(3.98, 4.1, 1.35);
  group.add(transformer);
  for (let i = 0; i < xs.length - 1; i++) {
    for (const [offset, y, sag] of [[-0.38, 4.8, 0.35], [0.38, 4.8, 0.42], [-0.28, 4.5, 0.5], [0.28, 4.5, 0.3]] as const) {
      const a = new Vector3(xs[i]!, y, 1.35 + offset * 0.4);
      const b = new Vector3(xs[i + 1]!, y, 1.35 + offset * 0.4);
      const middle = a.clone().lerp(b, 0.5).setY(y - sag);
      group.add(new Mesh(new TubeGeometry(new CatmullRomCurve3([a, middle, b]), 20, 0.011, 4), wire));
    }
  }
  // 路燈
  const [x, y] = [4.2, 3.3];
  group.add(box([0.7, 0.04, 0.04], [x - 0.35, y, 1.35], concrete));
  const bulb = new Mesh(new SphereGeometry(0.08, 12, 8), new MeshBasicMaterial({ color: 0xffd9a0 }));
  bulb.position.set(x - 0.68, y - 0.06, 1.35);
  const lamp = new PointLight(0xffc98a, 3.5, 6, 1.7);
  lamp.position.copy(bulb.position);
  group.add(bulb, lamp);
  return group;
}
