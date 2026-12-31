import './style.css';
import { createSound } from './audio';
import { createDifficultyChoice } from './game/difficulty';
import { startLevelSelect, suggestedScene } from './level-select';
import { startPractice } from './practice';
import { openProgress } from './progress/store';
import { mountBackdrop } from './ui/backdrop';
import { listenKeyboard } from './typing/keyboard';
import { bindSoundToggles, soundToggles } from './ui/sound-toggles';
import { onClick, type Mode, type StartMode } from './ui/mode';

const root = document.querySelector<HTMLElement>('#app')!;
const sceneView = mountBackdrop(document.querySelector('#scene')!, document.querySelector('#scene-status')!);
const sound = createSound(() => bindSoundToggles(root, sound));
const difficulty = createDifficultyChoice();
const progress = openProgress();
sceneView.show(suggestedScene(progress.cleared));
let mode: Mode | null = null;

/** 離開目前的模式；還沒唸完的語音不會帶到下一個畫面。 */
function close(): void {
  mode?.stop();
  mode = null;
  sound.stopSpeaking();
}

function open(start: StartMode): void {
  close();
  root.classList.remove('home');
  mode = start(root, { exit: home, open, sceneView, sound, difficulty, progress });
}

function home(): void {
  close();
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
      ${soundToggles()}
      <details class="tip">
        <summary>內容與素材來源</summary>
        <p>單字由本遊戲挑選，並以韓國國立國語院「韓國語基礎辭典」核對；少數日常口語未載於辭典。</p>
        <p>句子與 Boss 戰的對話由本遊戲自行編寫，尚未經韓語母語者確認。</p>
        <p>3D 模型：Kenney（www.kenney.nl），CC0。</p>
      </details>
    </section>`;
  bindSoundToggles(root, sound);
  onClick(root, '#play', () => open(startLevelSelect));
  onClick(root, '#practice', () => open(startPractice));
}

listenKeyboard({
  onStroke(stroke) {
    // 用 Tab 選了按鈕等元件時，Enter 與空白鍵交給該元件處理。
    if (/^Enter$|^Space$/.test(stroke.code) && document.activeElement !== document.body) return false;
    if (mode) return mode.onStroke(stroke);
    if (stroke.code !== 'Enter') return false;
    open(startLevelSelect);
    return true;
  },
  onShift: (held) => mode?.onShift(held),
});
home();
