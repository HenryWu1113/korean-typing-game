import {
  ACESFilmicToneMapping, Color, DirectionalLight, Fog, Group, HalfFloatType, HemisphereLight, PerspectiveCamera, Scene,
  Timer, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
} from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { SceneId } from '../content/scenes';
import type { Actor, Reaction } from './actor';
import { removeAndDispose } from './dispose';
import { loadModels } from './models';
import { PLACES } from './places';
import type { Place } from './places/place';
import { buildStreet } from './street';
import { backdrop, rain, wetRoad } from './weather';

export type { Reaction };

/** 畫面上的一塊區域，單位為像素。 */
export type Area = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>;

/** 遊戲背後的 3D 街景。 */
export interface SceneView {
  /** 換成某個場景的布景，並釋放前一個。 */
  show(id: SceneId): void;
  /** 場景人物對遊戲中發生的事做出反應。 */
  react(reaction: Reaction): void;
  /** 讓場景的路面對齊畫面上的某個高度（像素），null 代表預設位置。 */
  alignGround(y: number | null): void;
  /** Boss 戰：把鏡頭拉近，讓場景人物的上半身填滿指定區域；null 代表回到街景。 */
  closeUp(area: Area | null): void;
}

const FIELD_OF_VIEW = 34;
const MIN_VISIBLE_WIDTH = 6.8;
const CAMERA_DISTANCE = 12;
const CAMERA_HEIGHT = 1.55;
/** 詞條落地的位置：馬路靠近人行道的邊緣。 */
const GROUND = new Vector3(0, 0, 1.9);
/** 特寫時區域內至少要看到的寬與高，以及鏡頭與人物的距離。對準哪裡由各場景的人物決定。 */
const CLOSE_UP = { width: 0.8, height: 0.86, distance: 2.6 };
const NEAR = 0.5;

export async function createSceneView(canvas: HTMLCanvasElement): Promise<SceneView> {
  const renderer = new WebGLRenderer({ canvas, powerPreference: 'high-performance' });
  const models = await loadModels();
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new Scene();
  scene.background = new Color(0x0c171f);
  const fog = new Fog(0x000000, 14, 38);
  scene.fog = fog;
  const skyLight = new HemisphereLight(0xffffff, 0x3a3344, 1.9);
  const moon = new DirectionalLight(0xa9c6ff, 0.9);
  moon.position.set(-5, 9, 7);
  scene.add(skyLight, moon, buildStreet(models));

  const road = wetRoad(60, 14);
  road.object.position.set(0, -0.1, 8.7);
  scene.add(road.object);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const drops = rain();
  scene.add(drops.object);

  let current: { id: SceneId; place: Place; root: Group } | null = null;

  function show(id: SceneId): void {
    if (current?.id === id) return;
    if (current) removeAndDispose(current.root);
    const place = PLACES[id](models);
    const { atmosphere } = place;
    const root = new Group().add(place.object, place.actor.object, backdrop(atmosphere.sky));
    fog.color.setHex(atmosphere.fog);
    skyLight.color.setHex(atmosphere.skyLight);
    scene.add(root);
    current = { id, place, root };
    if (close) layout();
  }

  const camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, NEAR, 60);
  const composer = new EffectComposer(renderer, new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 }));
  const bloom = new UnrealBloomPass(new Vector2(1, 1), 0.22, 0.4, 1);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  let groundY: number | null = null;
  let close: Area | null = null;

  function layout(): void {
    const [width, height] = [window.innerWidth, window.innerHeight];
    const ratio = Math.min(window.devicePixelRatio, 1.5);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    composer.setPixelRatio(ratio);
    composer.setSize(width, height);

    camera.aspect = width / height;
    camera.near = NEAR;
    if (close && current) return frameActor(close, current.place.actor, width, height);
    const visiblePerUnit = 2 * Math.tan((FIELD_OF_VIEW * Math.PI) / 360) * camera.aspect;
    camera.position.set(0, CAMERA_HEIGHT, Math.max(CAMERA_DISTANCE, MIN_VISIBLE_WIDTH / visiblePerUnit));
    camera.lookAt(0, CAMERA_HEIGHT - 0.1, 0);
    camera.clearViewOffset();
    camera.updateMatrixWorld();
    // 平移畫面而不轉動鏡頭，讓路面對齊落地線，建築也保持筆直。
    const roadY = ((1 - GROUND.clone().project(camera).y) / 2) * height;
    camera.setViewOffset(width, height, 0, roadY - (groundY ?? height * 0.8), width, height);
  }

  function frameActor({ left, top, width: w, height: h }: Area, { face, clearFrom }: Actor, width: number, height: number): void {
    const { distance } = CLOSE_UP;
    camera.position.set(face.x, face.y, face.z + distance);
    camera.lookAt(face);
    // 略過人物前方的東西，例如玻璃門面或攤車檯面，否則會擋住人物。
    camera.near = camera.position.z - clearFrom;
    const pixelsPerUnit = height / (2 * distance * Math.tan((FIELD_OF_VIEW * Math.PI) / 360));
    const zoom = Math.min(w / CLOSE_UP.width, h / CLOSE_UP.height) / pixelsPerUnit;
    camera.setViewOffset(width, height, width / 2 - (left + w / 2) / zoom, height / 2 - (top + h / 2) / zoom, width / zoom, height / zoom);
  }
  window.addEventListener('resize', layout);
  layout();

  const timer = new Timer();
  timer.connect(document);
  renderer.setAnimationLoop((now) => {
    timer.update(now);
    current?.place.actor.update(timer.getDelta());
    drops.object.visible = !reducedMotion.matches && current?.place.atmosphere.rain === true;
    if (!reducedMotion.matches) {
      drops.update(timer.getElapsed());
      road.update(timer.getElapsed());
    }
    composer.render();
  });

  return {
    show,
    react: (reaction) => current?.place.actor.react(reaction),
    alignGround(y) {
      if (y === groundY) return;
      groundY = y;
      layout();
    },
    closeUp(area) {
      close = area;
      layout();
    },
  };
}
