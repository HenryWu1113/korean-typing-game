import { reviewEntries, SCENES, type SceneId } from '../content/scenes';
import { startLevel } from '../game';
import { planLevel } from '../game/plan';
import { shuffle } from '../game/random';
import type { ProgressProblem } from '../progress/store';
import { levelStatus, nextLevelId } from '../progress/unlock';
import { bindDifficultyPicker } from '../ui/difficulty-picker';
import { onClick, type ModeContext, type StartMode } from '../ui/mode';
import { briefingView, levelSelectView } from './view';

const WAVES = 3;

const PROBLEM_TEXT: Record<ProgressProblem, string> = {
  corrupt: '之前的過關紀錄有損壞，讀不到的部分要重新開始。遊戲照常進行。',
  unavailable: '這個瀏覽器無法儲存進度，關掉頁面後過關紀錄會消失。遊戲照常進行。',
};

/** 依遊玩順序排列的所有關卡。 */
const LEVELS = SCENES.flatMap((scene) =>
  scene.levels.map((level, i) => ({ ...level, scene, title: `${scene.name}第 ${i + 1} 關・${level.name}` })),
);

/** 選關畫面：依序列出各場景的關卡，並在這裡選難度。 */
export const startLevelSelect: StartMode = (root, context) => {
  const { progress, difficulty, exit } = context;
  // 全部過關後，Enter 重玩最後一關。
  const suggested = nextLevelId(SCENES, progress.cleared) ?? LEVELS.at(-1)!.id;
  root.innerHTML = levelSelectView({
    scenes: SCENES,
    statusOf: (id) => levelStatus(SCENES, progress.cleared, id),
    suggested,
    notice: progress.problem && PROBLEM_TEXT[progress.problem],
  });
  bindDifficultyPicker(root, difficulty);
  onClick(root, '#home', exit);
  for (const button of root.querySelectorAll<HTMLElement>('[data-level]')) {
    button.addEventListener('click', () => play(context, button.dataset.level!));
  }

  return {
    onStroke(stroke) {
      if (stroke.code === 'Escape') exit();
      else if (stroke.code === 'Enter') play(context, suggested);
      else return false;
      return true;
    },
    onShift() {},
    stop() {},
  };
};

/** 建議接著玩的關卡所在的場景，讓首頁一開始就顯示玩家目前的進度所在。 */
export const suggestedScene = (cleared: readonly string[]): SceneId => {
  const id = nextLevelId(SCENES, cleared);
  return (LEVELS.find((level) => level.id === id) ?? LEVELS.at(-1)!).scene.id;
};

/** 有教學重點的關卡先說明重點，再開始。 */
function play(context: ModeContext, id: string): void {
  const { focus, title, scene } = LEVELS.find((level) => level.id === id)!;
  context.stage.show(scene.id);
  if (focus) context.open(startBriefing(title, focus, () => begin(context, id)));
  else begin(context, id);
}

const startBriefing = (title: string, focus: string, onStart: () => void): StartMode => (root, { open }) => {
  const leave = () => open(startLevelSelect);
  root.innerHTML = briefingView(title, focus);
  onClick(root, '#start', onStart);
  onClick(root, '#back', leave);
  return {
    onStroke(stroke) {
      if (stroke.code === 'Escape') leave();
      else if (stroke.code === 'Enter') onStart();
      else return false;
      return true;
    },
    onShift() {},
    stop() {},
  };
};

function begin(context: ModeContext, id: string): void {
  const { progress, open } = context;
  const index = LEVELS.findIndex((level) => level.id === id);
  const level = LEVELS[index]!;
  const next = LEVELS[index + 1];
  open(
    startLevel({
      name: level.title,
      timeScale: level.scene.timeScale,
      planWaves: () =>
        planLevel({
          fresh: level.entries,
          review: shuffle(reviewEntries(id, progress.cleared), Math.random),
          waves: WAVES,
          random: Math.random,
        }),
      onWon() {
        const unlocks = next && levelStatus(SCENES, progress.cleared, next.id) === 'locked';
        progress.markCleared(id);
        const notes = unlocks ? [`解鎖了${next.title}`] : [];
        return progress.problem === 'unavailable' ? [...notes, PROBLEM_TEXT.unavailable] : notes;
      },
      next: next ? () => play(context, next.id) : null,
      leave: () => open(startLevelSelect),
    }),
  );
}
