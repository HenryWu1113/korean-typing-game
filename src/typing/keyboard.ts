import type { Stroke } from '../hangul/layout';

/** 監聽實體按鍵。以按鍵位置判斷，因此不受系統輸入法影響。 */
export function listenKeyboard(handlers: {
  onStroke: (stroke: Stroke) => boolean;
  onShift: (held: boolean) => void;
}): void {
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Shift') handlers.onShift(true);
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    if (handlers.onStroke({ code: event.code, shift: event.shiftKey })) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (event.key === 'Shift') handlers.onShift(false);
  });
  window.addEventListener('blur', () => handlers.onShift(false));
}
