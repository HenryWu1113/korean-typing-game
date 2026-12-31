import type { SceneId } from '../content/scenes';
import type { Area, Reaction, Stage } from '../scene';

/**
 * 遊戲與 3D 街景之間的連結。街景在背景載入，載入前或失敗時所有呼叫都不做事，
 * 因此遊戲不必等待，也能在無法顯示 3D 的裝置上正常玩。
 */
export function mountBackdrop(canvas: HTMLCanvasElement, status: HTMLElement): Stage {
  let stage: Stage | null = null;
  let groundY: number | null = null;
  let scene: SceneId | null = null;
  let close: Area | null = null;

  status.textContent = '街景載入中…';
  import('../scene')
    .then(({ createStage }) => createStage(canvas))
    .then((ready) => {
      stage = ready;
      if (scene) stage.show(scene);
      stage.alignGround(groundY);
      stage.closeUp(close);
      canvas.classList.add('ready');
      status.remove();
    })
    .catch((error: unknown) => {
      console.warn('街景無法顯示', error);
      status.textContent = '這台裝置無法顯示 3D 街景，遊戲仍可正常玩。';
    });

  return {
    show(id) {
      scene = id;
      stage?.show(id);
    },
    react: (reaction: Reaction) => stage?.react(reaction),
    alignGround(y) {
      groundY = y;
      stage?.alignGround(y);
    },
    closeUp(area) {
      close = area;
      stage?.closeUp(area);
    },
  };
}
