import type { BossContent, LevelContent, SceneContent } from '../content/scenes';
import type { PlayerLevel } from '../progress/player-level';
import type { LevelStatus } from '../progress/unlock';
import { difficultyPicker } from '../ui/difficulty-picker';
import { playerLevelLine } from '../ui/xp';

export interface LevelSelectScreen {
  scenes: readonly SceneContent[];
  statusOf(levelId: string): LevelStatus;
  /** 按 Enter 會開始的關卡。 */
  suggested: string;
  playerLevel: PlayerLevel;
  notice: string | null;
}

const STATUS_TEXT: Record<LevelStatus, string> = { cleared: '✓ 已過關', open: '可挑戰', locked: '🔒 未解鎖' };

export const levelSelectView = ({ scenes, statusOf, suggested, playerLevel, notice }: LevelSelectScreen) => `
  <section class="sign panel level-select">
    <h1>選擇關卡</h1>
    ${playerLevelLine(playerLevel)}
    ${notice ? `<p class="notice" role="status">${notice}</p>` : ''}
    ${scenes
      .map(
        (scene) => `
      <h2>${scene.name}</h2>
      <ol class="levels">
        ${scene.levels.map((level, i) => levelCard(level, i + 1, statusOf(level.id), level.id === suggested)).join('')}
        ${scene.boss ? bossCard(scene.boss, statusOf(scene.boss.id), scene.boss.id === suggested) : ''}
      </ol>`,
      )
      .join('')}
    ${difficultyPicker()}
    <div class="actions">
      <button type="button" class="secondary" id="collection">單字圖鑑</button>
      <button type="button" class="secondary" id="home">回到首頁</button>
    </div>
    <p class="tip">按 Enter 玩黃色框的關卡，或用滑鼠選</p>
  </section>`;

/** 打完最後一場 Boss 戰，或補完最後一個沒過的關卡時，在結果畫面說明。 */
export const endingNote = (left: number) =>
  left === 0
    ? '<b class="finale">🎉 第一版全部完成！</b>從小吃攤的一句「您好」，到在咖啡廳聊到打烊，三個場景你都走完了。'
    : `<b class="finale">🎉 打完最後一場 Boss 戰了！</b>前面還有 ${left} 個沒過關，補完就完成第一版全部內容。`;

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
  return card(id, status, suggested, { label: `第 ${number} 關`, name, content });
}

const bossCard = ({ id, opponent, turns }: BossContent, status: LevelStatus, suggested: boolean): string =>
  card(id, status, suggested, { label: 'Boss 戰', name: `和${opponent}對話`, content: `限時回應 ${turns.length} 句` }, 'boss-stage');

function card(
  id: string,
  status: LevelStatus,
  suggested: boolean,
  { label, name, content }: { label: string; name: string; content: string },
  className = '',
): string {
  return `
    <li class="${className}">
      <button type="button" class="level is-${status} ${suggested ? 'suggested' : ''}" data-level="${id}" ${status === 'locked' ? 'disabled' : ''}>
        <small>${label}</small>
        <b>${name}</b>
        <span>${content}</span>
        <span class="status">${STATUS_TEXT[status]}</span>
      </button>
    </li>`;
}
