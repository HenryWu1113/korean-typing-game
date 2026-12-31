/** 街景佈置。x 向右、y 向上、z 朝向鏡頭；店面位於 z = 0，馬路從 z = 1.7 開始。 */
import {
  BoxGeometry, CatmullRomCurve3, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  PlaneGeometry, PointLight, SphereGeometry, TubeGeometry, Vector3, type Material, type Texture,
} from 'three';
import { restyle, type ModelName, type Models } from './models';
import { paint, sign } from './signs';

const CREAM = '#fff6e2';
const PERSIMMON = '#d9431e';
const TEAL = '#0a7f88';

const STORE = { width: 5, height: 1.5, depth: 2.4 };

const matte = (color: number, extra = {}) => new MeshStandardMaterial({ color, roughness: 0.85, ...extra });

function box(size: [number, number, number], at: [number, number, number], material: Material | Material[]): Mesh {
  const mesh = new Mesh(new BoxGeometry(...size), material);
  mesh.position.set(...at);
  return mesh;
}

export function buildStreet(models: Models): Group {
  const street = new Group();
  street.add(sidewalk(), store(models), upperFloors(), neighbours(models), skyline(models), outdoorSeats(models), utilityPoles());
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

function store(models: Models): Group {
  const { width, height, depth } = STORE;
  const group = new Group();
  const wall = matte(0xf2efe6);
  const frame = matte(0x2b3a43, { roughness: 0.4, metalness: 0.4 });

  group.add(box([width, 0.04, depth], [0, 0.0, -depth / 2], matte(0xd8dcd8, { roughness: 0.3 })));
  group.add(box([width, height, 0.1], [0, height / 2, -depth], wall));
  for (const side of [-1, 1]) group.add(box([0.12, height, depth], [(side * width) / 2, height / 2, -depth / 2], wall));
  group.add(box([width, 0.06, depth], [0, height, -depth / 2], wall));

  const tube = new MeshBasicMaterial({ color: 0xfff6e4 });
  for (const x of [-1.6, 0, 1.6]) group.add(box([1.1, 0.03, 0.09], [x, height - 0.06, -0.8], tube));
  for (const x of [-1.5, 1.5]) {
    const light = new PointLight(0xfff0d6, 2.1, 5, 1.7);
    light.position.set(x, height - 0.25, -0.7);
    group.add(light);
  }
  const spill = new PointLight(0xffdfae, 4, 5, 1.8);
  spill.position.set(0, 1.1, 0.9);
  group.add(spill);

  // 玻璃門面
  const glass = new MeshStandardMaterial({ color: 0xbfe3ea, transparent: true, opacity: 0.1, roughness: 0.05, metalness: 0.3 });
  group.add(box([width, height, 0.02], [0, height / 2, 0], glass));
  for (const x of [-2.46, -1.6, -0.62, 0.62, 1.6, 2.46]) group.add(box([0.05, height, 0.06], [x, height / 2, 0.02], frame));
  group.add(box([width, 0.06, 0.08], [0, 0.03, 0.02], frame));
  group.add(box([0.03, height, 0.05], [0, height / 2, 0.02], frame));
  for (const x of [-0.08, 0.08]) group.add(box([0.025, 0.4, 0.05], [x, 0.7, 0.06], matte(0xc9d3d6, { metalness: 0.7, roughness: 0.3 })));
  const stripe = new MeshBasicMaterial({ color: PERSIMMON });
  for (const [x, w] of [[-1.54, 1.8], [1.54, 1.8]] as const) group.add(box([w, 0.05, 0.03], [x, 0.36, 0.03], stripe));

  // 主招牌
  const main = sign({ text: '별밤 편의점', size: [width + 0.2, 0.62], background: CREAM, color: PERSIMMON, brightness: 0.8 });
  main.position.set(0, height + 0.34, 0.12);
  group.add(main);
  group.add(box([width + 0.2, 0.09, 0.13], [0, height + 0.02, 0.12], new MeshBasicMaterial({ color: TEAL })));
  const hours = sign({ text: '24시', size: [0.62, 0.34], background: TEAL, color: '#ffffff', brightness: 0.8 });
  hours.position.set(2.15, height + 0.36, 0.16);
  group.add(hours);
  const welcome = sign({ text: '어서오세요', size: [0.95, 0.19], background: PERSIMMON, color: '#ffffff', brightness: 0.8 });
  welcome.position.set(0, height - 0.17, 0.05);
  group.add(welcome);

  const put = (name: ModelName, x: number, y: number, z: number, scale = 1, turn = 0) =>
    group.add(models.place(name, { at: [x, y, z], scale, turn }));
  for (const x of [-1.95, -0.95, 0.05]) put('freezers-standing', x, 0.02, -1.85, 1.15);
  put('shelf-boxes', -1.95, 0.02, -0.75, 1.05, Math.PI / 2);
  put('shelf-bags', -1.1, 0.02, -0.85, 1.05, Math.PI / 2);
  put('display-cans', -0.3, 0.02, -1.15, 0.85);
  put('shelf-end', 2.05, 0.02, -1.9, 1.1);
  put('display-bread', 1.05, 0.02, -1.55, 1.1);
  put('cash-register', 1.55, 0.02, -0.62, 1.05, Math.PI);
  put('shopping-basket', 0.55, 0.02, -0.35, 1);
  // 窗邊檯面：飯糰與飲料
  group.add(box([1.5, 0.05, 0.26], [-1.6, 0.4, -0.17], matte(0xb98254)));
  for (let i = 0; i < 4; i++) put('rice-ball', -2.2 + i * 0.17, 0.43, -0.15, 1.35, Math.PI / 2);
  for (let i = 0; i < 3; i++) put('soda-can', -1.45 + i * 0.17, 0.43, -0.15, 0.55);
  for (let i = 0; i < 2; i++) put('carton-small', -1.06 + i * 0.16, 0.43, -0.15, 0.6);
  return group;
}

/** 便利商店樓上的商辦樓層，每層各有招牌，是韓國街上最常見的樣子。 */
function upperFloors(): Group {
  const group = new Group();
  const [width, height, base] = [5.4, 2.7, 2.1];
  const facade = (glow: boolean) =>
    paint(width, height, (c, w, h) => {
      c.fillStyle = glow ? '#000' : '#7b4a3d';
      c.fillRect(0, 0, w, h);
      if (!glow) {
        c.strokeStyle = '#6a3d32';
        c.lineWidth = 1.5;
        const [bw, bh] = [w / 60, h / 60];
        for (let row = 0; row < 60; row++) for (let col = -1; col < 60; col++) c.strokeRect((col + (row % 2) / 2) * bw, row * bh, bw, bh);
      }
      const lit = ['#ffd79a', '', '#ffe2b0', '#9fd9ff', '', '#ffd79a', '', '#ffcf8a', '#ffe2b0', ''];
      for (let floor = 0; floor < 2; floor++) {
        for (let i = 0; i < 5; i++) {
          const color = lit[floor * 5 + i];
          const [x, y, ww, hh] = [w * (0.045 + i * 0.19), h * (0.06 + floor * 0.5), w * 0.15, h * 0.24];
          if (!glow) { c.fillStyle = '#cfc7b8'; c.fillRect(x - 8, y - 8, ww + 16, hh + 16); }
          c.fillStyle = color || (glow ? '#000' : '#1a2b38');
          c.fillRect(x, y, ww, hh);
          if (!glow) { c.fillStyle = '#cfc7b8'; c.fillRect(x + ww / 2 - 4, y, 8, hh); }
        }
      }
    });
  const front = new MeshStandardMaterial({ map: facade(false), emissiveMap: facade(true), emissive: 0xffffff, emissiveIntensity: 0.42, roughness: 0.9 });
  const side = matte(0x5a382f);
  group.add(box([width, height, 2.6], [0, base + height / 2, -1.35], [side, side, side, side, front, side]));
  group.add(box([width + 0.2, 0.12, 2.8], [0, base + height, -1.35], matte(0x3c4a52)));

  const signs = [
    { spec: { text: '노래방', size: [1.7, 0.42], background: '#1a0f2b', color: '#ff6fb5', neon: true, brightness: 1.35 }, at: [-1.6, base + 0.34] },
    { spec: { text: '당구장', size: [1.6, 0.42], background: '#0b2a22', color: '#7dffc4', neon: true, brightness: 1.3 }, at: [1.7, base + 1.68] },
    { spec: { text: '치과', size: [1.2, 0.38], background: '#f4fbff', color: '#1b63b8', brightness: 0.42 }, at: [1.85, base + 0.34] },
  ] as const;
  for (const { spec, at } of signs) {
    const mesh = sign({ ...spec, size: [...spec.size] });
    mesh.position.set(at[0], at[1], 0.03);
    group.add(mesh);
  }
  const pink = new PointLight(0xff5fa8, 1.6, 4, 1.8);
  pink.position.set(-1.6, base + 0.4, 0.8);
  group.add(pink);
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

function outdoorSeats(models: Models): Group {
  const group = new Group();
  const [x, z] = [-2.35, 1.0];
  group.add(models.place('detail-parasol-a', { at: [x, 0, z], scale: 2.5 }));
  // 桌上的泡麵與飲料
  group.add(models.place('bowl-soup', { at: [x + 0.22, 0.42, z + 0.16], scale: 0.6 }));
  group.add(models.place('soda-bottle', { at: [x - 0.2, 0.42, z + 0.2], scale: 0.5 }));
  group.add(models.place('gacha-machine', { at: [2.62, 0, 0.5], scale: 0.85 }));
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

export function backdrop(): Mesh {
  const sky = paint(2, 2, (c, w, h) => {
    const gradient = c.createLinearGradient(0, 0, 0, h);
    gradient.addColorStop(0, '#0a1420');
    gradient.addColorStop(0.55, '#16293a');
    gradient.addColorStop(0.8, '#35405a');
    gradient.addColorStop(1, '#4a4660');
    c.fillStyle = gradient;
    c.fillRect(0, 0, w, h);
  });
  const mesh = new Mesh(new PlaneGeometry(80, 26), new MeshBasicMaterial({ map: sky, fog: false }));
  mesh.position.set(0, 9, -20);
  return mesh;
}
