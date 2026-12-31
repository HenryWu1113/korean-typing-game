import type { Stroke } from '../hangul/layout';
import type { Stage } from '../scene';
import type { Sound } from '../audio';
import type { DifficultyChoice } from '../game/difficulty';

/** 一個佔滿畫面的模式。同一時間只有一個在執行，並獨占鍵盤。 */
export interface Mode {
  /** 回傳 true 代表已處理，瀏覽器不再執行該鍵的預設動作。 */
  onStroke(stroke: Stroke): boolean;
  onShift(held: boolean): void;
  stop(): void;
}

export interface ModeContext {
  exit(): void;
  stage: Stage;
  sound: Sound;
  difficulty: DifficultyChoice;
}

export type StartMode = (root: HTMLElement, context: ModeContext) => Mode;

export function onClick(root: HTMLElement, selector: string, action: () => void): void {
  root.querySelector(selector)?.addEventListener('click', action);
}
