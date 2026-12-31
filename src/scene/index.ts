import {
  ACESFilmicToneMapping, Color, DirectionalLight, Fog, HalfFloatType, HemisphereLight, LoopOnce, PerspectiveCamera, Scene,
  Timer, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
} from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { loadModels } from './models';
import { backdrop, buildStreet } from './street';
import { rain, wetRoad } from './weather';

/** 畫面上的一塊區域，單位為像素。 */
export type Area = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>;

/** cleared、landed：一般關卡。spoke、replied、timedOut、beaten：Boss 戰中說話、被回應打中、等不到回應、耐力歸零。 */
export type Reaction = 'cleared' | 'landed' | 'spoke' | 'replied' | 'timedOut' | 'beaten';

export interface Stage {
  /** 店員對遊戲中發生的事做出反應。 */
  react(reaction: Reaction): void;
  /** 讓場景的路面對齊畫面上的某個高度（像素），null 代表預設位置。 */
  alignGround(y: number | null): void;
  /** Boss 戰：把鏡頭拉近，讓店員的上半身填滿指定區域；null 代表回到街景。 */
  closeUp(area: Area | null): void;
}

const FIELD_OF_VIEW = 34;
const MIN_VISIBLE_WIDTH = 6.8;
const CAMERA_DISTANCE = 12;
const CAMERA_HEIGHT = 1.55;
/** 詞條落地的位置：馬路靠近人行道的邊緣。 */
const GROUND = new Vector3(0, 0, 1.9);
const CLERK = { x: 1.62, z: -1.12 };
/** 特寫時區域中心對準的高度、區域內至少要看到的寬與高，以及鏡頭與店員的距離。 */
const CLOSE_UP = { y: 0.68, width: 0.8, height: 0.86, distance: 2.6 };
const NEAR = 0.5;

export async function createStage(canvas: HTMLCanvasElement): Promise<Stage> {
  const renderer = new WebGLRenderer({ canvas, powerPreference: 'high-performance' });
  const models = await loadModels();
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new Scene();
  scene.background = new Color(0x0c171f);
  scene.fog = new Fog(0x2a3d55, 14, 38);
  scene.add(new HemisphereLight(0x9dbfe0, 0x3a3344, 1.9));
  const moon = new DirectionalLight(0xa9c6ff, 0.9);
  moon.position.set(-5, 9, 7);
  scene.add(moon, backdrop(), buildStreet(models));

  const road = wetRoad(60, 14);
  road.object.position.set(0, -0.1, 8.7);
  scene.add(road.object);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const drops = rain();
  scene.add(drops.object);

  const clerk = models.actor('character-employee', { at: [CLERK.x, 0.02, CLERK.z], scale: 1.45 });
  scene.add(clerk.object);
  const action = (name: string) => clerk.mixer.clipAction(clerk.clips.find((c) => c.name === name)!);
  const idle = action('idle').play();
  const [yes, no] = [action('emote-yes'), action('emote-no')];
  const reactions: Record<Reaction, typeof idle> = {
    cleared: yes,
    landed: no,
    spoke: action('interact-right'),
    replied: yes,
    timedOut: no,
    beaten: action('jump'),
  };
  for (const reaction of Object.values(reactions)) reaction.setLoop(LoopOnce, 1);
  clerk.mixer.addEventListener('finished', () => idle.reset().fadeIn(0.2).play());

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
    if (close) return frameClerk(close, width, height);
    const visiblePerUnit = 2 * Math.tan((FIELD_OF_VIEW * Math.PI) / 360) * camera.aspect;
    camera.position.set(0, CAMERA_HEIGHT, Math.max(CAMERA_DISTANCE, MIN_VISIBLE_WIDTH / visiblePerUnit));
    camera.lookAt(0, CAMERA_HEIGHT - 0.1, 0);
    camera.clearViewOffset();
    camera.updateMatrixWorld();
    // 平移畫面而不轉動鏡頭，讓路面對齊落地線，建築也保持筆直。
    const current = ((1 - GROUND.clone().project(camera).y) / 2) * height;
    camera.setViewOffset(width, height, 0, current - (groundY ?? height * 0.8), width, height);
  }

  function frameClerk({ left, top, width: w, height: h }: Area, width: number, height: number): void {
    const { y, distance } = CLOSE_UP;
    camera.position.set(CLERK.x, y, CLERK.z + distance);
    camera.lookAt(CLERK.x, y, CLERK.z);
    // 略過玻璃門面與窗框，否則會擋在店員前面。
    camera.near = camera.position.z + 0.12;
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
    clerk.mixer.update(timer.getDelta());
    drops.object.visible = !reducedMotion.matches;
    if (!reducedMotion.matches) {
      drops.update(timer.getElapsed());
      road.update(timer.getElapsed());
    }
    composer.render();
  });

  return {
    react(name) {
      idle.fadeOut(0.1);
      for (const reaction of Object.values(reactions)) reaction.stop();
      reactions[name].reset().play();
    },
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
