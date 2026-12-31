import { DIFFICULTIES, type Difficulty, type DifficultyChoice } from '../game/difficulty';

export const difficultyPicker = () => '<div class="difficulty-picker" role="group" aria-label="難度"></div>';

/** 把難度選項畫進容器內的 .difficulty-picker。 */
export function bindDifficultyPicker(container: HTMLElement, choice: DifficultyChoice): void {
  const holder = container.querySelector<HTMLElement>('.difficulty-picker');
  if (!holder) return;
  holder.innerHTML = (Object.keys(DIFFICULTIES) as Difficulty[]).map(option).join('');
  const buttons = [...holder.querySelectorAll<HTMLElement>('button')];
  const mark = () => {
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.difficulty === choice.current));
  };
  for (const button of buttons) {
    button.addEventListener('click', (event) => {
      choice.select(button.dataset.difficulty as Difficulty);
      mark();
      // 用滑鼠選完後不留焦點，讓 Enter 能直接開始；用鍵盤選則保留，方便繼續移動。
      if (event.detail > 0) button.blur();
    });
  }
  mark();
}

function option(difficulty: Difficulty): string {
  const { name, speed, config } = DIFFICULTIES[difficulty];
  return `
    <button type="button" data-difficulty="${difficulty}">
      <b>${name}</b>
      <span>${speed}・${config.hearts} 顆愛心</span>
      <span>${config.restartOnMiss ? '打錯要從頭打' : '打錯只斷連擊'}</span>
    </button>`;
}
