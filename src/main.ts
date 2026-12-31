import './style.css';
import { startGame } from './game';
import { startPractice } from './practice';
import { mountBackdrop } from './ui/backdrop';
import { listenKeyboard } from './typing/keyboard';
import { onClick, type Mode, type StartMode } from './ui/mode';

const root = document.querySelector<HTMLElement>('#app')!;
const stage = mountBackdrop(document.querySelector('#scene')!, document.querySelector('#scene-status')!);
let mode: Mode | null = null;

function open(start: StartMode): void {
  mode?.stop();
  root.classList.remove('home');
  mode = start(root, home, stage);
}

function home(): void {
  mode?.stop();
  mode = null;
  root.classList.add('home');
  root.innerHTML = `
    <section class="sign panel">
      <h1>韓文打字遊戲</h1>
      <p>單字會從上面落下來，在落地前打完它。<br />不用切換輸入法，照著亮起來的鍵按就好。</p>
      <div class="actions">
        <button type="button" id="play">開始玩</button>
        <button type="button" class="secondary" id="practice">先練習組字</button>
      </div>
      <p class="tip">按 Enter 開始玩</p>
    </section>`;
  onClick(root, '#play', () => open(startGame));
  onClick(root, '#practice', () => open(startPractice));
}

listenKeyboard({
  onStroke(stroke) {
    // 用 Tab 選了按鈕時，Enter 交給該按鈕處理。
    if (stroke.code === 'Enter' && document.activeElement instanceof HTMLButtonElement) return false;
    if (mode) return mode.onStroke(stroke);
    if (stroke.code !== 'Enter') return false;
    open(startGame);
    return true;
  },
  onShift: (held) => mode?.onShift(held),
});
home();
