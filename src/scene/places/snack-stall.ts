import {
  CapsuleGeometry, ConeGeometry, CylinderGeometry, Group, IcosahedronGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  PlaneGeometry, PointLight, SphereGeometry, TorusGeometry, type BufferGeometry, type Material, type Object3D,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { createActor } from '../actor';
import type { Models } from '../models';
import { box, matte } from '../parts';
import { paint, sign } from '../signs';
import type { BuildPlace } from './place';

const RED = '#d8321f';
const YELLOW = '#ffd23e';

/** 攤車中心與檯面高度。 */
const STALL = { x: -0.45, width: 3.9, counter: 0.52 };

/** 雨停後的傍晚，校門口的小吃攤。背後是學校而不是樓房，天空比較開闊。 */
export const buildSnackStall: BuildPlace = (models) => ({
  object: new Group().add(stall(models), school(), wall(), trees(), corner(models)),
  actor: createActor(models, {
    at: [STALL.x + 0.02, 0.27, -0.74],
    scale: 1.45,
    faceY: 0.98,
    clearFrom: -0.2,
    dress: dressCook,
  }),
  atmosphere: {
    sky: [[0, '#1d2c57'], [0.45, '#54518c'], [0.66, '#c26f7c'], [0.8, '#ffab6b'], [1, '#ffc98a']],
    fog: 0x7a6484,
    skyLight: 0xd9c4e6,
    rain: false,
  },
});

function put(geometry: BufferGeometry, material: Material | Material[], at: [number, number, number]): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(...at);
  return mesh;
}

/** 老闆：紅圍裙加紅邊的黃頭巾。掛在骨架上，跟著動作一起動。 */
function dressCook(body: Object3D): void {
  const scarf = matte(0xffd23e);
  const cap = put(new RoundedBoxGeometry(0.43, 0.19, 0.49, 4, 0.07), scarf, [0, 0.29, 0]);
  const hem = put(new RoundedBoxGeometry(0.44, 0.045, 0.5, 3, 0.02), matte(0xd8321f), [0, 0.235, 0]);
  const knot = put(new ConeGeometry(0.07, 0.16, 6), scarf, [0, 0.24, -0.28]);
  knot.rotation.x = -0.9;
  body.getObjectByName('head')?.add(cap, hem, knot);
  body.getObjectByName('torso')?.add(box([0.25, 0.17, 0.03], [0, 0.08, 0.13], matte(0xd8321f)));
}

function stall(models: Models): Group {
  const group = new Group();
  const { width, counter } = STALL;
  group.position.x = STALL.x;
  const steel = matte(0xc3ccd0, { metalness: 0.55, roughness: 0.35 });
  const post = matte(0x8d989d, { metalness: 0.5, roughness: 0.4 });

  // 攤車與檯面
  group.add(box([width - 0.2, counter - 0.08, 0.8], [0, (counter - 0.08) / 2 + 0.04, 0.3], matte(0xc7301f)));
  group.add(box([width, 0.05, 0.98], [0, counter, 0.3], steel));
  for (const x of [-1, 1]) for (const [z, height] of [[-0.95, 1.82], [0.72, 1.56]] as const) group.add(box([0.05, height, 0.05], [x * (width / 2 - 0.04), height / 2, z], post));

  // 菜單直接貼在攤車正面
  ['떡볶이', '튀김', '순대', '어묵'].forEach((text, i) => {
    const menu = sign({ text, size: [0.8, 0.27], background: '#fff6df', color: RED, brightness: 0.75 });
    menu.position.set((i - 1.5) * 0.91, 0.27, 0.67);
    group.add(menu);
  });

  group.add(roof(width));
  const main = sign({ text: '학교 앞 분식', size: [2.7, 0.52], background: YELLOW, color: RED, brightness: 0.85 });
  main.position.set(0, 2.03, 0.72);
  group.add(main);
  for (const x of [-1.1, 1.1]) group.add(box([0.05, 0.3, 0.05], [x, 1.78, 0.66], post));

  // 燈泡串
  const bulb = new MeshBasicMaterial({ color: 0xffe3a8 });
  const cord = matte(0x2b2b2b);
  group.add(box([width - 0.1, 0.012, 0.012], [0, 1.34, 0.5], cord));
  for (let i = 0; i < 7; i++) group.add(put(new SphereGeometry(0.045, 10, 8), bulb, [(i - 3) * 0.58, 1.28, 0.5]));
  for (const x of [-1.1, 1.1]) {
    const light = new PointLight(0xffc27a, 3, 4.5, 1.7);
    light.position.set(x, 1.25, 0.25);
    group.add(light);
  }
  const spill = new PointLight(0xffb066, 4, 5, 1.8);
  spill.position.set(0, 1.0, 1.5);
  group.add(spill);

  const food = new Group();
  food.position.set(0, counter + 0.03, 0.34);
  food.add(tteokbokki(steel), friedFood(steel), sundae(steel), fishCakes(steel));
  group.add(food);
  group.add(models.place('soda-bottle', { at: [-0.05, counter + 0.02, -0.05], scale: 0.5 }));
  return group;
}

/** 紅白條紋的帆布棚，前緣垂下波浪邊。 */
function roof(width: number): Group {
  const group = new Group();
  const [span, stripes] = [width + 0.3, 14];
  const stripe = (height: number, wavy: boolean) =>
    paint(span, height, (c, w, h) => {
      const step = w / stripes;
      for (let i = 0; i < stripes; i++) {
        c.fillStyle = i % 2 ? '#fff3dd' : RED;
        c.fillRect(i * step, 0, step + 1, wavy ? h * 0.5 : h);
        if (!wavy) continue;
        c.beginPath();
        c.ellipse((i + 0.5) * step, h * 0.5, step / 2, h * 0.5, 0, 0, Math.PI);
        c.fill();
      }
    });
  const canvas = new MeshStandardMaterial({ map: stripe(1.9, false), roughness: 0.8 });
  const edge = matte(0xb52a1b);
  const top = box([span, 0.05, 1.95], [0, 1.72, -0.1], [edge, edge, canvas, edge, edge, edge]);
  top.rotation.x = 0.16;
  const flap = new MeshStandardMaterial({ map: stripe(0.26, true), transparent: true, alphaTest: 0.5, roughness: 0.8 });
  group.add(top, put(new PlaneGeometry(span, 0.26), flap, [0, 1.46, 0.87]));
  return group;
}

const tray = (steel: Material, x: number, width: number) => box([width, 0.07, 0.6], [x, 0.03, 0], steel);

/** 固定的亂數，讓食物擺得不整齊，但每次都一樣。 */
const jitter = (i: number, spread: number) => ((Math.sin(i * 91.7) * 4375.5) % 1) * spread;

function tteokbokki(steel: Material): Group {
  const group = new Group();
  const x = -1.36;
  group.add(tray(steel, x, 0.92), box([0.84, 0.03, 0.52], [x, 0.06, 0], matte(0xc4200c, { roughness: 0.25 })));
  const cake = new CapsuleGeometry(0.034, 0.13, 3, 8);
  const sauce = matte(0xf0512a, { roughness: 0.3 });
  for (let i = 0; i < 24; i++) {
    const piece = put(cake, sauce, [x + ((i % 6) - 2.5) * 0.13 + jitter(i, 0.03), 0.095, (Math.floor(i / 6) - 1.5) * 0.12]);
    piece.rotation.set(Math.PI / 2, 0, jitter(i + 40, 1.2));
    group.add(piece);
  }
  const leek = matte(0x5fae3c);
  for (let i = 0; i < 8; i++) group.add(box([0.05, 0.015, 0.03], [x + jitter(i, 0.36), 0.135, jitter(i + 9, 0.2)], leek));
  return group;
}

function friedFood(steel: Material): Group {
  const group = new Group();
  const x = -0.44;
  group.add(tray(steel, x, 0.8));
  const batter = [matte(0xe79a35), matte(0xd98324), matte(0xf0b04c)];
  const piece = new CapsuleGeometry(0.05, 0.2, 2, 6);
  for (let i = 0; i < 14; i++) {
    const mesh = put(piece, batter[i % 3]!, [x + ((i % 7) - 3) * 0.1, 0.1 + Math.floor(i / 7) * 0.07, jitter(i, 0.05)]);
    mesh.rotation.set(Math.PI / 2 - 0.25, 0, jitter(i + 5, 0.4));
    group.add(mesh);
  }
  return group;
}

function sundae(steel: Material): Group {
  const group = new Group();
  const x = 0.47;
  group.add(tray(steel, x, 0.8));
  const skin = matte(0x4a2a26, { roughness: 0.35 });
  for (const [radius, y] of [[0.2, 0.1], [0.11, 0.12]] as const) {
    const coil = put(new TorusGeometry(radius, 0.05, 8, 24), skin, [x - 0.1, y, 0]);
    coil.rotation.x = Math.PI / 2;
    group.add(coil);
  }
  const filling = matte(0x9a7466);
  for (let i = 0; i < 4; i++) {
    const slice = put(new CylinderGeometry(0.05, 0.05, 0.035, 12), [skin, filling, skin], [x + 0.26, 0.1, (i - 1.5) * 0.1]);
    slice.rotation.x = 1.1;
    group.add(slice);
  }
  return group;
}

/** 魚板串插在熱湯鍋裡。 */
function fishCakes(steel: Material): Group {
  const group = new Group();
  const x = 1.37;
  group.add(box([0.86, 0.2, 0.6], [x, 0.1, 0], steel), box([0.78, 0.02, 0.52], [x, 0.2, 0], matte(0xc79a55, { roughness: 0.2 })));
  const stick = new CylinderGeometry(0.008, 0.008, 0.42, 5);
  const wood = matte(0xe2c391);
  const cake = matte(0xe9c083);
  for (let i = 0; i < 9; i++) {
    const skewer = new Group();
    skewer.position.set(x + ((i % 5) - 2 + (i > 4 ? 0.5 : 0)) * 0.15, 0.2, i > 4 ? 0.12 : -0.12);
    skewer.rotation.set(-0.12, 0, jitter(i, 0.12));
    skewer.add(put(stick, wood, [0, 0.21, 0]));
    // 折成波浪狀的魚板
    for (let fold = 0; fold < 3; fold++) skewer.add(box([0.1, 0.045, 0.03], [fold % 2 ? 0.012 : -0.012, 0.06 + fold * 0.055, 0], cake));
    group.add(skewer);
  }
  return group;
}

function school(): Group {
  const group = new Group();
  const [width, height, z] = [9, 3.5, -6];
  const facade = (glow: boolean) =>
    paint(width, height, (c, w, h) => {
      c.fillStyle = glow ? '#000' : '#d9b48f';
      c.fillRect(0, 0, w, h);
      const floor = h / 3;
      for (let row = 0; row < 3; row++) {
        if (!glow) {
          c.fillStyle = '#b5674a';
          c.fillRect(0, row * floor + floor * 0.8, w, floor * 0.2);
        }
        for (let i = 0; i < 14; i++) {
          const lit = (i * 5 + row * 3) % 4 !== 0;
          c.fillStyle = glow ? (lit ? '#ffcf87' : '#000') : lit ? '#ffe0aa' : '#50607c';
          c.fillRect(w * (0.018 + i * 0.07), row * floor + floor * 0.2, w * 0.054, floor * 0.48);
          if (glow) continue;
          c.fillStyle = '#f5ead8';
          c.fillRect(w * (0.018 + i * 0.07) + w * 0.025, row * floor + floor * 0.2, w * 0.004, floor * 0.48);
        }
      }
    });
  const front = new MeshStandardMaterial({ map: facade(false), emissiveMap: facade(true), emissive: 0xffffff, emissiveIntensity: 0.4, roughness: 0.9 });
  const side = matte(0xa9805f);
  group.add(box([width, height, 1.6], [0, height / 2, z], [side, side, side, side, front, side]));
  group.add(box([width + 0.2, 0.14, 1.8], [0, height + 0.05, z], matte(0x8a4a38)));

  // 中央樓梯間與大時鐘
  group.add(box([1.7, height + 0.9, 0.3], [0.5, (height + 0.9) / 2, z + 0.9], matte(0xc77e5c)));
  const clock = paint(0.8, 0.8, (c, w) => {
    const r = w / 2;
    c.fillStyle = '#fffaf0';
    c.beginPath();
    c.arc(r, r, r * 0.96, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#3b3030';
    c.lineCap = 'round';
    const line = (turn: number, from: number, to: number, thick: number) => {
      const [dx, dy] = [Math.sin(turn * Math.PI * 2), -Math.cos(turn * Math.PI * 2)];
      c.lineWidth = r * thick;
      c.beginPath();
      c.moveTo(r + dx * r * from, r + dy * r * from);
      c.lineTo(r + dx * r * to, r + dy * r * to);
      c.stroke();
    };
    for (let i = 0; i < 12; i++) line(i / 12, 0.76, 0.86, 0.05);
    line(5.4 / 12, 0, 0.46, 0.1);
    line(0.4, 0, 0.68, 0.07);
  });
  group.add(put(new PlaneGeometry(0.8, 0.8), new MeshBasicMaterial({ map: clock, transparent: true, color: 0xe8e0d0 }), [0.5, height + 0.3, z + 1.07]));
  group.add(box([26, 0.05, 7], [0, -0.03, -6], matte(0xa98a6c)));
  return group;
}

/** 圍牆與校門。校門在攤車右邊，門柱掛著校名。 */
function wall(): Group {
  const group = new Group();
  const brick = matte(0xb0634a);
  const cap = matte(0xe5d8c2);
  const z = -1.9;
  for (const [from, to] of [[-3.3, 2.08], [3.1, 3.5]] as const) {
    group.add(box([to - from, 0.8, 0.16], [(from + to) / 2, 0.4, z], brick), box([to - from, 0.07, 0.24], [(from + to) / 2, 0.83, z], cap));
  }
  for (const x of [2.08, 3.1]) group.add(box([0.34, 1.7, 0.32], [x, 0.85, z], matte(0xd8c3a5)), box([0.44, 0.1, 0.42], [x, 1.73, z], cap));
  const name = sign({ text: '별빛초등학교', size: [0.24, 1], background: '#1f4d3a', color: '#fff6df', vertical: true, brightness: 0.8 });
  name.position.set(2.1, 0.9, z + 0.18);
  group.add(name);
  return group;
}

/** 秋天的銀杏。 */
function trees(): Group {
  const group = new Group();
  const trunk = matte(0x5c4334);
  const leaves = [matte(0xf2b632, { flatShading: true }), matte(0xe39a25, { flatShading: true })];
  for (const [x, z, size] of [[-2.55, -2.6, 1.05], [3.1, -3.4, 1.15], [-0.9, -4, 0.8]] as const) {
    group.add(put(new CylinderGeometry(0.07 * size, 0.1 * size, 1.9 * size, 7), trunk, [x, 0.95 * size, z]));
    const crown: [number, number, number, number][] = [[0, 2.15, 0, 0.62], [-0.42, 1.85, 0.1, 0.45], [0.42, 1.9, 0.05, 0.48], [0.05, 2.65, -0.05, 0.42]];
    crown.forEach(([dx, dy, dz, r], i) =>
      group.add(put(new IcosahedronGeometry(r * size, 1), leaves[i % 2]!, [x + dx * size, dy * size, z + dz])));
  }
  const fallen = new CylinderGeometry(0.035, 0.035, 0.008, 5);
  for (let i = 0; i < 26; i++) group.add(put(fallen, leaves[i % 2]!, [jitter(i, 3), 0.005, 1 + jitter(i + 60, 0.6)]));
  return group;
}

/** 攤車旁的塑膠椅、書包與扭蛋機。 */
function corner(models: Models): Group {
  const group = new Group();
  const seat = new CylinderGeometry(0.17, 0.15, 0.05, 14);
  const base = new CylinderGeometry(0.12, 0.17, 0.27, 10, 1, true);
  for (const [x, z, color] of [[-2.95, 0.75, 0xe0452f], [-2.6, 1.2, 0x2f7fd0], [1.72, 1.2, 0x2f7fd0]] as const) {
    const plastic = matte(color, { roughness: 0.5 });
    group.add(put(seat, plastic, [x, 0.3, z]), put(base, plastic, [x, 0.14, z]));
  }
  // 放在椅子上的書包
  const bag = matte(0x3f9d6b);
  group.add(box([0.24, 0.27, 0.13], [1.72, 0.46, 1.2], bag), box([0.18, 0.12, 0.04], [1.72, 0.41, 1.28], matte(0xf6cf4a)));
  for (const x of [2.3, 2.75]) group.add(models.place('gacha-machine', { at: [x, 0, 0.45], scale: 0.8 }));
  return group;
}
