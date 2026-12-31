import {
  BufferAttribute, BufferGeometry, ConeGeometry, CylinderGeometry, DoubleSide, Group, IcosahedronGeometry,
  type Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, PointLight, SphereGeometry, TorusGeometry, TubeGeometry,
  CatmullRomCurve3, Vector3, type Material, type Object3D,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { createActor } from '../actor';
import { box, matte, put } from '../parts';
import { paint, sign } from '../signs';
import type { BuildPlace } from './place';

const TIMBER = 0x7a4a2b;
const CREAM = '#fff3dc';
const PINE = '#1f4a3c';

/** 店面寬度、地板高度、柱高與深度。 */
const CAFE = { width: 5.3, floor: 0.12, beam: 1.62, depth: 2.4 };
/** 吧台中心與檯面高度。 */
const COUNTER = { x: 1.12, z: -0.72, width: 2.5, top: 0.6 };

/** 月光下的韓屋咖啡廳：瓦片屋頂、木柱與暖黃的吊燈，和旁邊的樓房形成對比。 */
export const buildCafe: BuildPlace = (models) => ({
  object: new Group().add(house(), roof(), bar(), seats(), terrace(), moon()),
  actor: createActor(models, {
    at: [1.28, 0.18, -1.3],
    scale: 1.45,
    faceY: 0.89,
    clearFrom: -0.36,
    dress: dressBarista,
  }),
  atmosphere: {
    sky: [[0, '#101a3a'], [0.5, '#27376b'], [0.78, '#5a5590'], [1, '#a4728c']],
    fog: 0x3f4470,
    skyLight: 0xb7b5e2,
    rain: false,
  },
});

/** 咖啡師：貝雷帽、圓眼鏡與墨綠圍裙。掛在骨架上，跟著動作一起動。 */
function dressBarista(body: Object3D): void {
  const felt = matte(0x8c3b2e);
  const beret = put(new SphereGeometry(0.255, 20, 10), felt, [0.03, 0.35, -0.02]);
  beret.scale.set(1, 0.42, 1.02);
  beret.rotation.z = -0.16;
  const band = put(new RoundedBoxGeometry(0.43, 0.06, 0.48, 3, 0.025), matte(0x6f2c22), [0, 0.29, 0]);
  const tip = put(new CylinderGeometry(0.012, 0.018, 0.05, 6), felt, [0.05, 0.48, -0.02]);
  body.getObjectByName('head')?.add(beret, band, tip);
  const apron = matte(0x1f4a3c);
  body.getObjectByName('torso')?.add(
    box([0.25, 0.18, 0.03], [0, 0.08, 0.13], apron),
    box([0.1, 0.05, 0.012], [0.05, 0.1, 0.148], matte(0xfff3dc)),
  );
}

function house(): Group {
  const group = new Group();
  const { width, floor, beam, depth } = CAFE;
  const timber = matte(TIMBER);
  const stone = matte(0x9b968f);
  group.add(box([width + 0.3, floor, depth + 0.5], [0, floor / 2 - 0.02, -depth / 2 + 0.1], stone));
  group.add(box([width, 0.02, depth], [0, floor, -depth / 2], matte(0xb27a49, { roughness: 0.5 })));

  group.add(put(new PlaneGeometry(width, beam), backWall(width, beam), [0, floor + beam / 2, -depth]));
  const plaster = matte(0xf0dfc2);
  for (const side of [-1, 1]) group.add(box([0.1, beam, depth], [(side * width) / 2, floor + beam / 2, -depth / 2], plaster));

  // 木柱與橫梁；中間兩柱之間是敞開的入口。
  const columns = [-2.6, -0.62, 0.02, 2.6];
  for (const x of columns) group.add(box([0.13, beam, 0.13], [x, floor + beam / 2, 0], timber));
  group.add(box([width + 0.12, 0.13, 0.15], [0, floor + beam - 0.02, 0], timber));
  group.add(box([width, 0.05, 0.08], [0, floor + 1.24, 0], timber));
  // 橫梁下的格子窗
  const paper = new MeshBasicMaterial({ color: 0xffdca0 });
  for (const [from, to] of [[-2.6, -0.62], [0.02, 2.6]] as const) {
    group.add(box([to - from, 0.24, 0.02], [(from + to) / 2, floor + 1.38, -0.03], paper));
    const count = Math.round((to - from) / 0.16);
    for (let i = 1; i < count; i++) group.add(box([0.018, 0.24, 0.03], [from + (i * (to - from)) / count, floor + 1.38, 0], timber));
    group.add(box([to - from, 0.018, 0.03], [(from + to) / 2, floor + 1.38, 0], timber));
  }
  const glass = new MeshStandardMaterial({ color: 0xffe9c4, transparent: true, opacity: 0.07, roughness: 0.05, metalness: 0.3 });
  group.add(box([1.98, 1.24, 0.02], [-1.61, floor + 0.62, 0], glass));

  const lamps = [[-2.0, -0.95], [-1.15, -0.95], [0.45, -0.62], [1.95, -0.62]] as const;
  for (const [x, z] of lamps) group.add(pendant(x, z));
  for (const [x, z, power] of [[-1.55, -0.7, 4.2], [0.45, -0.35, 3.6], [1.9, -0.35, 3.6]] as const) {
    const light = new PointLight(0xffb566, power, 5, 1.7);
    light.position.set(x, 1.15, z);
    group.add(light);
  }
  const spill = new PointLight(0xffa552, 4.5, 5.5, 1.8);
  spill.position.set(-0.3, 1.0, 1.2);
  group.add(spill);
  return group;
}

/** 後牆：灰泥、木架與黑板菜單。 */
function backWall(width: number, height: number): Material {
  const texture = paint(width, height, (c, w, h) => {
    const at = (x: number) => ((x + width / 2) / width) * w;
    const unit = w / width;
    c.fillStyle = '#ecd5ae';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#7a4a2b';
    for (const x of [-2.6, -0.62, 0.02, 2.6]) c.fillRect(at(x) - unit * 0.05, 0, unit * 0.1, h);
    c.fillRect(0, h * 0.74, w, unit * 0.06);
    // 左側的圓窗
    c.fillStyle = '#ffe2a8';
    c.beginPath();
    c.arc(at(-1.6), h * 0.4, unit * 0.4, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#7a4a2b';
    c.lineWidth = unit * 0.06;
    c.stroke();
    c.lineWidth = unit * 0.018;
    c.save();
    c.clip();
    for (let i = -3; i <= 3; i++) {
      c.beginPath();
      c.moveTo(at(-1.6 + i * 0.13), 0);
      c.lineTo(at(-1.6 + i * 0.13), h);
      c.moveTo(at(-2.1), h * 0.4 + i * 0.13 * unit);
      c.lineTo(at(-1.1), h * 0.4 + i * 0.13 * unit);
      c.stroke();
    }
    c.restore();
  });
  return new MeshStandardMaterial({ map: texture, roughness: 0.9 });
}

function pendant(x: number, z: number): Group {
  const group = new Group();
  const y = 1.3;
  group.add(put(new CylinderGeometry(0.006, 0.006, 0.4, 4), matte(0x2b2320), [x, y + 0.28, z]));
  group.add(put(new ConeGeometry(0.15, 0.13, 20, 1, true), matte(0xd99a3d, { side: DoubleSide, roughness: 0.4 }), [x, y + 0.05, z]));
  group.add(put(new SphereGeometry(0.055, 12, 8), new MeshBasicMaterial({ color: 0xffe9bd }), [x, y - 0.02, z]));
  return group;
}

/** 屋簷到屋脊的瓦面。u 是左右 -1 到 1，v 是 0（屋簷）到 1（屋脊）；中間微凹，兩端翹起。 */
function roofPoint(u: number, v: number, lift = 0): Vector3 {
  const eave = 1.98 + 0.3 * Math.abs(u) ** 3;
  const ridge = 2.86 + 0.1 * u * u;
  const height = eave + (ridge - eave) * (0.62 * v + 0.38 * v * v);
  return new Vector3(u * (3.0 - 0.32 * v), height + lift, 0.72 - 1.92 * v);
}

/** 韓屋的瓦片屋頂。 */
function roof(): Group {
  const group = new Group();
  const tile = matte(0x39424f, { roughness: 0.6, side: DoubleSide });
  const rib = matte(0x4c5766, { roughness: 0.55 });
  const pale = matte(0xc9c6bd);
  const [columns, rows] = [24, 8];
  const positions: number[] = [];
  const index: number[] = [];
  for (let row = 0; row <= rows; row++) {
    for (let i = 0; i <= columns; i++) positions.push(...roofPoint((i / columns) * 2 - 1, row / rows).toArray());
  }
  for (let row = 0; row < rows; row++) {
    for (let i = 0; i < columns; i++) {
      const a = row * (columns + 1) + i;
      const b = a + columns + 1;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const surface = new BufferGeometry();
  surface.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  surface.setIndex(index);
  surface.computeVertexNormals();
  group.add(put(surface, tile, [0, 0, 0]));

  // 一條條凸起的瓦與屋簷的圓瓦當
  const cap = new CylinderGeometry(0.052, 0.052, 0.03, 12);
  for (let i = 0; i <= 30; i++) {
    const u = (i / 30) * 2 - 1;
    const line = new CatmullRomCurve3([0, 0.25, 0.5, 0.75, 1].map((v) => roofPoint(u, v, 0.02)));
    group.add(put(new TubeGeometry(line, 8, 0.04, 6), rib, [0, 0, 0]));
    const end = put(cap, pale, roofPoint(u, 0, 0.02).toArray());
    end.rotation.x = Math.PI / 2;
    group.add(end);
  }
  const along = (v: number, lift: number) => new CatmullRomCurve3([-1, -0.75, -0.4, 0, 0.4, 0.75, 1].map((u) => roofPoint(u, v, lift)));
  group.add(put(new TubeGeometry(along(1, 0.05), 24, 0.1, 8), rib, [0, 0, 0]));
  group.add(put(new TubeGeometry(along(1, 0.16), 24, 0.045, 6), pale, [0, 0, 0]));
  group.add(put(new TubeGeometry(along(0, -0.06), 24, 0.045, 6), matte(TIMBER), [0, 0, 0]));

  // 屋簷下的圓椽
  const rafter = new CylinderGeometry(0.035, 0.035, 0.7, 8);
  const [wood, face] = [matte(0x8a5631), matte(0xe8c78e)];
  for (let i = 0; i < 21; i++) {
    const u = (i / 20) * 1.86 - 0.93;
    const { x, y } = roofPoint(u, 0, -0.13);
    const beam = put(rafter, [wood, face, face], [x, y, 0.3]);
    beam.rotation.x = Math.PI / 2;
    group.add(beam);
  }

  const name = sign({ text: '달빛 카페', size: [1.7, 0.36], background: PINE, color: '#ffdf9e', brightness: 0.95 });
  name.position.set(0, 1.86, 0.78);
  group.add(name, box([1.8, 0.46, 0.07], [0, 1.86, 0.77], matte(TIMBER)));
  return group;
}

function bar(): Group {
  const group = new Group();
  const { x, z, width, top } = COUNTER;
  const { floor } = CAFE;
  const wood = matte(0xa5673a);
  group.add(box([width, top - floor, 0.46], [x, (top + floor) / 2, z], matte(0x1f4a3c)));
  for (let i = 0; i < 17; i++) group.add(box([0.05, top - floor - 0.08, 0.03], [x - width / 2 + 0.09 + i * 0.145, (top + floor) / 2, z + 0.24], matte(0x2b6350)));
  group.add(box([width + 0.1, 0.05, 0.56], [x, top, z], matte(0xe9d2ab, { roughness: 0.35 })));

  group.add(espressoMachine(2.0, top + 0.02, z - 0.02), dessertCase(0.42, top + 0.02, z + 0.02));

  // 黑板菜單掛在入口正對面；後牆的層架放杯子
  const menu = paint(0.5, 0.72, (c, w, h) => {
    c.fillStyle = '#22332d';
    c.fillRect(0, 0, w, h);
    c.fillStyle = CREAM;
    c.textBaseline = 'middle';
    c.font = `700 ${h * 0.13}px 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', sans-serif`;
    [['커피', '4.0'], ['라떼', '4.5'], ['녹차', '4.5'], ['케이크', '6.0']].forEach(([item, price], i) => {
      const y = h * (0.17 + i * 0.22);
      c.textAlign = 'left';
      c.fillText(item!, w * 0.08, y);
      c.textAlign = 'right';
      c.fillStyle = '#ffd27a';
      c.fillText(price!, w * 0.92, y);
      c.fillStyle = CREAM;
    });
  });
  const board = new MeshBasicMaterial({ map: menu, color: 0xd8d8d8 });
  group.add(box([0.56, 0.8, 0.04], [-0.3, 1.0, -2.36], matte(TIMBER)), put(new PlaneGeometry(0.5, 0.72), board, [-0.3, 1.0, -2.33]));
  const cup = new CylinderGeometry(0.05, 0.038, 0.09, 12);
  const glazes = [matte(0xfff3dc), matte(0xd98d6a), matte(0x7fa694)];
  for (const [row, y] of [0.92, 1.18].entries()) {
    group.add(box([2.2, 0.035, 0.2], [1.36, y, -2.28], wood));
    for (let i = 0; i < 14; i++) group.add(put(cup, glazes[(i + row) % 3]!, [0.36 + i * 0.154, y + 0.06, -2.26]));
  }
  return group;
}

function espressoMachine(x: number, y: number, z: number): Group {
  const group = new Group();
  group.position.set(x, y, z);
  const steel = matte(0xd5dbdc, { metalness: 0.65, roughness: 0.25 });
  const dark = matte(0x2a2523, { roughness: 0.4 });
  const red = matte(0xb5402c, { roughness: 0.3 });
  group.add(box([0.62, 0.05, 0.36], [0, 0.03, 0], dark), box([0.62, 0.17, 0.2], [0, 0.14, -0.08], steel));
  group.add(put(new RoundedBoxGeometry(0.66, 0.15, 0.36, 3, 0.03), red, [0, 0.29, 0]));
  group.add(box([0.5, 0.05, 0.01], [0, 0.29, 0.182], steel));
  const handle = new CylinderGeometry(0.014, 0.014, 0.14, 8);
  for (const side of [-0.16, 0.16]) {
    group.add(put(new CylinderGeometry(0.045, 0.045, 0.05, 14), steel, [side, 0.195, 0.09]));
    const grip = put(handle, dark, [side, 0.18, 0.18]);
    grip.rotation.x = Math.PI / 2;
    group.add(grip, put(new CylinderGeometry(0.035, 0.026, 0.06, 12), matte(0xfff8ea), [side, 0.085, 0.09]));
  }
  for (let i = 0; i < 4; i++) group.add(put(new CylinderGeometry(0.04, 0.03, 0.06, 12), matte(0xfff3dc), [-0.21 + i * 0.14, 0.395, 0]));
  return group;
}

/** 甜點櫃：玻璃罩裡有整顆草莓蛋糕、切片與馬卡龍。 */
function dessertCase(x: number, y: number, z: number): Group {
  const group = new Group();
  group.position.set(x, y, z);
  const [width, height, depth] = [0.92, 0.42, 0.42];
  const frame = matte(0xc99b52, { metalness: 0.5, roughness: 0.35 });
  const glow = new MeshBasicMaterial({ color: 0xffedc9 });
  group.add(box([width, 0.03, depth], [0, 0.015, 0], frame), box([width, 0.03, depth], [0, height, 0], frame));
  group.add(box([width - 0.08, 0.014, 0.03], [0, height - 0.025, depth / 2 - 0.05], glow));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) group.add(box([0.018, height, 0.018], [(sx * (width - 0.018)) / 2, height / 2, (sz * (depth - 0.018)) / 2], frame));
  group.add(box([width - 0.03, 0.012, depth - 0.04], [0, 0.225, -0.03], matte(0xf7ead2)));

  const cream = matte(0xfff6e6);
  const berry = matte(0xe0342f, { roughness: 0.35 });
  const sponge = matte(0xe9b765);
  const strawberry = new ConeGeometry(0.02, 0.035, 8);
  group.add(put(new CylinderGeometry(0.13, 0.13, 0.1, 24), cream, [-0.27, 0.085, 0.02]));
  for (let i = 0; i < 8; i++) {
    const turn = (i / 8) * Math.PI * 2;
    group.add(put(strawberry, berry, [-0.27 + Math.cos(turn) * 0.095, 0.15, 0.02 + Math.sin(turn) * 0.095]));
  }
  for (let i = 0; i < 3; i++) {
    const px = 0.02 + i * 0.16;
    group.add(box([0.1, 0.035, 0.15], [px, 0.05, 0.05], sponge), box([0.1, 0.02, 0.15], [px, 0.077, 0.05], i % 2 ? matte(0x6b3f2a) : cream));
    group.add(box([0.1, 0.035, 0.15], [px, 0.104, 0.05], sponge), put(strawberry, berry, [px, 0.14, 0.07]));
  }
  const colors = [0xf2a7b5, 0xa9cfa0, 0xf4d47c, 0xc7a6dc].map((color) => matte(color));
  const macaron = new CylinderGeometry(0.045, 0.045, 0.045, 14);
  for (let i = 0; i < 7; i++) group.add(put(macaron, colors[i % 4]!, [-0.36 + i * 0.12, 0.255, 0.04]));
  const glass = new MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.1, roughness: 0.05 });
  group.add(box([width - 0.02, height - 0.04, 0.008], [0, height / 2, depth / 2 - 0.01], glass));
  return group;
}

/** 窗邊的座位：圓桌、坐墊椅、桌上的咖啡與書。 */
function seats(): Group {
  const group = new Group();
  const { floor } = CAFE;
  for (const [x, z, cushion] of [[-2.0, -0.85, 0xd9764a], [-1.1, -0.85, 0x4f8a78]] as const) {
    group.add(table(x, floor, z));
    for (const side of [-1, 1]) group.add(chair(x + side * 0.3, floor, z - 0.12, side, matte(cushion)));
  }
  return group;
}

function table(x: number, y: number, z: number): Group {
  const group = new Group();
  group.position.set(x, y, z);
  const wood = matte(0xc68a52, { roughness: 0.45 });
  group.add(put(new CylinderGeometry(0.2, 0.2, 0.03, 24), wood, [0, 0.42, 0]));
  group.add(put(new CylinderGeometry(0.02, 0.02, 0.42, 8), matte(0x3a2a20), [0, 0.21, 0]));
  group.add(put(new CylinderGeometry(0.12, 0.13, 0.02, 20), matte(0x3a2a20), [0, 0.012, 0]));
  group.add(coffee(-0.07, 0.435, 0.05), coffee(0.09, 0.435, -0.02));
  return group;
}

function coffee(x: number, y: number, z: number): Group {
  const group = new Group();
  group.position.set(x, y, z);
  const china = matte(0xfff8ea, { roughness: 0.3 });
  group.add(put(new CylinderGeometry(0.055, 0.045, 0.008, 16), china, [0, 0.004, 0]));
  group.add(put(new CylinderGeometry(0.035, 0.026, 0.05, 14), china, [0, 0.033, 0]));
  group.add(put(new CylinderGeometry(0.029, 0.029, 0.004, 14), matte(0x5b3018), [0, 0.058, 0]));
  const handle = put(new TorusGeometry(0.014, 0.005, 6, 12), china, [0.038, 0.034, 0]);
  group.add(handle);
  return group;
}

function chair(x: number, y: number, z: number, side: number, cushion: Material): Group {
  const group = new Group();
  group.position.set(x, y, z);
  const wood = matte(0x6a4027);
  group.add(box([0.22, 0.03, 0.22], [0, 0.25, 0], wood), put(new RoundedBoxGeometry(0.21, 0.05, 0.21, 2, 0.02), cushion, [0, 0.285, 0]));
  for (const dx of [-0.09, 0.09]) for (const dz of [-0.09, 0.09]) group.add(box([0.025, 0.25, 0.025], [dx, 0.125, dz], wood));
  for (const dz of [-0.09, 0.09]) group.add(box([0.025, 0.32, 0.025], [side * 0.1, 0.42, dz], wood));
  group.add(box([0.03, 0.12, 0.22], [side * 0.1, 0.52, 0], wood));
  return group;
}

/** 店門外：立牌、露天座位、盆栽與掛在屋簷的燈籠。 */
function terrace(): Group {
  const group = new Group();
  const stand = new Group();
  stand.position.set(0.34, 0, 0.95);
  stand.rotation.y = -0.18;
  const today = sign({ text: '오늘의 커피', size: [0.62, 0.22], background: '#22332d', color: '#ffd27a', brightness: 0.85 });
  today.position.set(0, 0.5, 0);
  stand.add(box([0.7, 0.7, 0.06], [0, 0.37, -0.03], matte(TIMBER)), today, cupPicture());
  group.add(stand);

  const outdoor = table(-2.35, 0, 0.95);
  outdoor.scale.setScalar(1.12);
  group.add(outdoor);
  for (const [x, color] of [[-2.8, 0xd9764a], [-1.88, 0x4f8a78]] as const) {
    group.add(put(new CylinderGeometry(0.15, 0.13, 0.27, 16), matte(0x6a4027), [x, 0.135, 0.95]));
    group.add(put(new CylinderGeometry(0.155, 0.155, 0.05, 16), matte(color), [x, 0.295, 0.95]));
  }

  const leaves = [matte(0x4f8a4a, { flatShading: true }), matte(0x3c7146, { flatShading: true })];
  for (const [x, z, size] of [[2.3, 0.62, 1], [2.75, 0.85, 0.72], [-0.95, 0.5, 0.62]] as const) {
    group.add(put(new CylinderGeometry(0.17 * size, 0.12 * size, 0.28 * size, 14), matte(0xb8653f), [x, 0.14 * size, z]));
    for (const [i, [dx, dy, r]] of ([[0, 0.55, 0.24], [-0.13, 0.4, 0.17], [0.14, 0.42, 0.18]] as const).entries())
      group.add(put(new IcosahedronGeometry(r * size, 1), leaves[i % 2]!, [x + dx * size, dy * size, z + 0.03 * i]));
  }

  // 屋簷兩端的燈籠
  const lit = new MeshBasicMaterial({ color: 0xffb765 });
  for (const x of [-2.45, 2.45]) {
    const lantern = put(new SphereGeometry(0.13, 16, 12), lit, [x, 1.62, 0.62]);
    lantern.scale.y = 1.2;
    group.add(lantern, put(new CylinderGeometry(0.006, 0.006, 0.3, 4), matte(0x2b2320), [x, 1.9, 0.62]));
    for (const y of [1.47, 1.77]) group.add(put(new CylinderGeometry(0.06, 0.06, 0.03, 12), matte(0x5a2f1c), [x, y, 0.62]));
  }
  return group;
}

/** 立牌下半的手繪咖啡杯。 */
function cupPicture(): Object3D {
  const picture = paint(0.62, 0.32, (c, w, h) => {
    c.fillStyle = '#22332d';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = CREAM;
    c.fillStyle = CREAM;
    c.lineWidth = h * 0.05;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(w / 2, h * 0.5, h * 0.3, 0, Math.PI);
    c.fill();
    c.beginPath();
    c.arc(w / 2 + h * 0.32, h * 0.6, h * 0.1, -Math.PI / 2, Math.PI / 2);
    c.stroke();
    for (const dx of [-0.12, 0.06]) {
      c.beginPath();
      c.moveTo(w / 2 + dx * h, h * 0.4);
      c.quadraticCurveTo(w / 2 + (dx + 0.14) * h, h * 0.27, w / 2 + dx * h, h * 0.13);
      c.stroke();
    }
  });
  return put(new PlaneGeometry(0.62, 0.32), new MeshBasicMaterial({ map: picture, color: 0xd8d8d8 }), [0, 0.21, 0.005]);
}

/** 樓房後方的滿月與月暈，不受霧影響。 */
function moon(): Mesh {
  const glow = paint(1.4, 1.4, (c, w) => {
    const r = w / 2;
    const halo = c.createRadialGradient(r, r, r * 0.4, r, r, r);
    halo.addColorStop(0, 'rgb(255 236 190 / 0.2)');
    halo.addColorStop(1, 'rgb(255 236 190 / 0)');
    c.fillStyle = halo;
    c.fillRect(0, 0, w, w);
    c.fillStyle = '#fff0c4';
    c.beginPath();
    c.arc(r, r, r * 0.42, 0, Math.PI * 2);
    c.fill();
  });
  return put(new PlaneGeometry(4.2, 4.2), new MeshBasicMaterial({ map: glow, transparent: true, depthWrite: false, fog: false }), [3.1, 6.9, -16]);
}
