import type { LevelContent, SceneContent } from '../content/scenes';
import type { LevelStatus } from '../progress/unlock';
import { difficultyPicker } from '../ui/difficulty-picker';

export interface LevelSelectScreen {
  scenes: readonly SceneContent[];
  statusOf(levelId: string): LevelStatus;
  /** 按 Enter 會開始的關卡。 */
  suggested: string;
  notice: string | null;
}

const STATUS_TEXT: Record<LevelStatus, string> = { cleared: '✓ 已過關', open: '可挑戰', locked: '🔒 未解鎖' };

export const levelSelectView = ({ scenes, statusOf, suggested, notice }: LevelSelectScreen) => `
  <section class="sign panel level-select">
    <h1>選擇關卡</h1>
    ${notice ? `<p class="notice" role="status">${notice}</p>` : ''}
    ${scenes
      .map(
        (scene) => `
      <h2>${scene.name}</h2>
      <ol class="levels">
        ${scene.levels.map((level, i) => levelCard(level, i + 1, statusOf(level.id), level.id === suggested)).join('')}
      </ol>`,
      )
      .join('')}
    ${difficultyPicker()}
    <div class="actions"><button type="button" class="secondary" id="home">回到首頁</button></div>
    <p class="tip">按 Enter 玩黃色框的關卡，或用滑鼠選</p>
  </section>`;

/** 關卡開始前說明這一關要學什麼。 */
export const briefingView = (title: string, focus: string) => `
  <section class="sign panel briefing">
    <h1>${title}</h1>
    <p>${focus}</p>
    <div class="actions">
      <button type="button" id="start">開始</button>
      <button type="button" class="secondary" id="back">回到選關</button>
    </div>
    <p class="tip">按 Enter 開始</p>
  </section>`;

function levelCard({ id, name, entries }: LevelContent, number: number, status: LevelStatus, suggested: boolean): string {
  const sentences = entries.filter((entry) => entry.kind === '句子').length;
  const content = `${entries.length - sentences} 個單字${sentences ? `・${sentences} 句` : ''}`;
  return `
    <li>
      <button type="button" class="level is-${status} ${suggested ? 'suggested' : ''}" data-level="${id}" ${status === 'locked' ? 'disabled' : ''}>
        <small>第 ${number} 關</small>
        <b>${name}</b>
        <span>${content}</span>
        <span class="status">${STATUS_TEXT[status]}</span>
      </button>
    </li>`;
}
