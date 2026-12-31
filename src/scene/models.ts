import { AnimationMixer, Group, Mesh, MeshStandardMaterial, type AnimationClip } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

const SHOP = [
  'character-employee', 'cash-register', 'display-cans', 'display-bread', 'freezers-standing',
  'gacha-machine', 'shelf-bags', 'shelf-boxes', 'shelf-end', 'shopping-basket',
] as const;
const FOOD = ['rice-ball', 'soda-can', 'soda-bottle', 'bowl-soup', 'carton-small'] as const;
const CITY = [
  'building-a', 'building-d', 'building-f', 'building-g', 'building-h', 'detail-parasol-a', 'detail-awning-wide',
  'low-detail-building-a', 'low-detail-building-c', 'low-detail-building-h', 'low-detail-building-l', 'low-detail-building-wide-b',
] as const;

export type ModelName = (typeof SHOP)[number] | (typeof FOOD)[number] | (typeof CITY)[number];

export interface Placement {
  at: [x: number, y: number, z: number];
  scale?: number;
  turn?: number;
}

export interface Models {
  /** 複製一個模型，共用幾何與材質。 */
  place(name: ModelName, placement: Placement): Group;
  /** 附帶動畫的角色，每次都是獨立的一份。 */
  actor(name: ModelName, placement: Placement): { object: Group; mixer: AnimationMixer; clips: AnimationClip[] };
}

export async function loadModels(): Promise<Models> {
  const loader = new GLTFLoader();
  const sources = [['shop', SHOP], ['food', FOOD], ['city', CITY]] as const;
  const loaded = new Map(
    await Promise.all(
      sources.flatMap(([folder, names]) =>
        names.map(async (name) => {
          const gltf = await loader.loadAsync(`${import.meta.env.BASE_URL}models/${folder}/${name}.glb`);
          return [name as ModelName, gltf] as const;
        }),
      ),
    ),
  );
  const get = (name: ModelName) => loaded.get(name)!;
  return {
    place: (name, placement) => position(get(name).scene.clone(), placement),
    actor(name, placement) {
      const { scene, animations } = get(name);
      const object = position(cloneSkinned(scene) as Group, placement);
      return { object, mixer: new AnimationMixer(object), clips: animations };
    },
  };
}

function position(object: Group, { at, scale = 1, turn = 0 }: Placement): Group {
  object.position.set(...at);
  object.scale.setScalar(scale);
  object.rotation.y = turn;
  return object;
}

/** 換成獨立材質，讓個別建築的窗光與明暗不同。 */
export function restyle(object: Group, change: (material: MeshStandardMaterial) => void): Group {
  object.traverse((child) => {
    if (!(child instanceof Mesh) || !(child.material instanceof MeshStandardMaterial)) return;
    child.material = child.material.clone();
    change(child.material);
  });
  return object;
}
