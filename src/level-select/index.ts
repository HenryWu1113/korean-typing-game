import { startBoss } from '../boss';
import { startCollection } from '../collection';
import { reviewEntries, SCENES, type BossContent, type LevelContent, type SceneContent, type SceneId } from '../content/scenes';
import { startLevel, type StageRun } from '../game';
import { planLevel } from '../game/plan';
import { localDate, reviewOrder } from '../progress/mastery';
import { earnXp, playerLevel, powerUpsAt } from '../progress/player-level';
import type { ProgressProblem, ProgressStore } from '../progress/store';
import { masteryOf, trackMastery } from '../progress/tracker';
import { levelStatus, nextLevelId, stagesLeft } from '../progress/unlock';
import { bindDifficultyPicker } from '../ui/difficulty-picker';
import { onClick, type ModeContext, type StartMode } from '../ui/mode';
import { briefingView, endingNote, levelSelectView } from './view';

const WAVES = 3;

const PROBLEM_TEXT: Record<ProgressProblem, string> = {
  corrupt: '之前的遊玩紀錄有損壞，讀不到的部分要重新開始。遊戲照常進行。',
  unavailable: '這個瀏覽器無法儲存進度，關掉頁面後過關紀錄、熟練度與經驗值會消失。遊戲照常進行。',
};

interface Stage {
  id: string;
  title: string;
  scene: SceneContent;
  /** 開始前要說明的重點。 */
  focus?: string;
  start(run: StageRun, progress: ProgressStore): StartMode;
}

const levelStage = (scene: SceneContent, { id, name, focus, entries }: LevelContent, number: number): Stage => ({
  id,
  title: `${scene.name}第 ${number} 關・${name}`,
  scene,
  focus,
  start: (run, progress) =>
    startLevel({
      ...run,
      planWaves: () =>
        planLevel({
          fresh: entries,
          review: reviewOrder(reviewEntries(id, progress.cleared), (entry) => masteryOf(progress, entry), Math.random),
          waves: WAVES,
          random: Math.random,
        }),
      powerUps: () => powerUpsAt(playerLevel(progress.xp).level),
      mastery: trackMastery(progress, id, () => localDate(new Date())),
    }),
});

const bossStage = (scene: SceneContent, boss: BossContent): Stage => ({
  id: boss.id,
  title: `${scene.name} Boss 戰・${boss.opponent}`,
  scene,
  start: (run) => startBoss(boss, run),
});

/** 依遊玩順序排列的所有關卡與 Boss 戰。 */
const STAGES = SCENES.flatMap((scene) => [
  ...scene.levels.map((level, i) => levelStage(scene, level, i + 1)),
  ...(scene.boss ? [bossStage(scene, scene.boss)] : []),
]);

/** 選關畫面：依序列出各場景的關卡，並在這裡選難度。 */
export const startLevelSelect: StartMode = (root, context) => {
  const { progress, difficulty, exit } = context;
  // 全部過關後，Enter 重玩最後一關。
  const suggested = nextLevelId(SCENES, progress.cleared) ?? STAGES.at(-1)!.id;
  root.innerHTML = levelSelectView({
    scenes: SCENES,
    statusOf: (id) => levelStatus(SCENES, progress.cleared, id, progress.opened),
    suggested,
    playerLevel: playerLevel(progress.xp),
    notice: progress.problem && PROBLEM_TEXT[progress.problem],
  });
  // 放不下時頁面可以捲動，先捲到 Enter 會開始的關卡。
  root.querySelector('.suggested')?.scrollIntoView({ block: 'nearest' });
  bindDifficultyPicker(root, difficulty);
  onClick(root, '#home', exit);
  onClick(root, '#collection', () => context.open(startCollection(() => context.open(startLevelSelect))));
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
  return (STAGES.find((stage) => stage.id === id) ?? STAGES.at(-1)!).scene.id;
};

/** 有教學重點的關卡先說明重點，再開始。 */
function play(context: ModeContext, id: string): void {
  const { focus, title, scene } = STAGES.find((stage) => stage.id === id)!;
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
  const index = STAGES.findIndex((stage) => stage.id === id);
  const stage = STAGES[index]!;
  const next = STAGES[index + 1];
  const run: StageRun = {
    name: stage.title,
    earnXp: (played) => earnXp(progress, played),
    timeScale: stage.scene.timeScale,
    onWon() {
      const unlocks = next && levelStatus(SCENES, progress.cleared, next.id, progress.opened) === 'locked';
      progress.markCleared(id);
      const left = stagesLeft(SCENES, progress.cleared);
      const notes = unlocks ? [`解鎖了${next.title}`] : [];
      if (!next || left === 0) notes.push(endingNote(left));
      return progress.problem === 'unavailable' ? [...notes, PROBLEM_TEXT.unavailable] : notes;
    },
    next: next ? () => play(context, next.id) : null,
    leave: () => open(startLevelSelect),
  };
  open(stage.start(run, progress));
}
