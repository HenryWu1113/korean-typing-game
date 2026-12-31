import { expectedSymbol, press, startTyping, viewChars, type PressResult } from '../typing/session';
import { onClick, type StartMode } from '../ui/mode';
import { PRACTICE_ENTRIES } from './entries';
import { finishedView, typingView } from './view';

const COMPLETE_PAUSE_MS = 900;

/** 組字練習：沒有時間壓力，一次打一個詞條。 */
export const startPractice: StartMode = (root, { exit, sound }) => {
  let index = 0;
  let session = startTyping(PRACTICE_ENTRIES[0]!.korean);
  let last: PressResult | null = null;
  let lastCode: string | null = null;
  let shiftHeld = false;
  let mistakes = 0;
  let advanceTimer: number | undefined;

  const isFinished = () => index >= PRACTICE_ENTRIES.length;

  function draw(): void {
    root.innerHTML = isFinished()
      ? finishedView(mistakes)
      : typingView({
          entry: PRACTICE_ENTRIES[index]!,
          position: index + 1,
          total: PRACTICE_ENTRIES.length,
          chars: viewChars(session),
          expected: expectedSymbol(session),
          last,
          lastCode,
          shiftHeld,
        });
    onClick(root, '#restart', restart);
    onClick(root, '#exit', exit);
  }

  function open(next: number): void {
    clearTimeout(advanceTimer);
    advanceTimer = undefined;
    index = next;
    last = null;
    lastCode = null;
    if (!isFinished()) session = startTyping(PRACTICE_ENTRIES[index]!.korean);
    draw();
  }

  function restart(): void {
    mistakes = 0;
    open(0);
  }

  draw();
  return {
    onStroke(stroke) {
      if (isFinished()) {
        if (stroke.code !== 'Enter') return false;
        restart();
        return true;
      }
      // 打完後的停頓期間繼續打字，就直接進入下一個詞條，不漏掉這一鍵。
      if (advanceTimer !== undefined && /^Key|^Space$/.test(stroke.code)) {
        open(index + 1);
        if (isFinished()) return true;
      }
      const outcome = press(session, stroke);
      if (outcome.result.kind === 'ignored') return false;
      session = outcome.session;
      last = outcome.result;
      lastCode = stroke.code;
      if (last.kind === 'miss') mistakes += 1;
      sound.play(last.kind === 'complete' ? 'cleared' : last.kind);
      if (last.kind === 'complete') sound.speak(PRACTICE_ENTRIES[index]!.korean);
      if (last.kind === 'complete') advanceTimer = window.setTimeout(() => open(index + 1), COMPLETE_PAUSE_MS);
      draw();
      return true;
    },
    onShift(held) {
      shiftHeld = held;
      if (!isFinished()) draw();
    },
    stop: () => clearTimeout(advanceTimer),
  };
};
