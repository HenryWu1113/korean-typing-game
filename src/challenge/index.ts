/** 關卡與 Boss 戰共用的外圍流程：影格迴圈、暫停、失焦、疊在上面的面板與 Enter 鍵。規則與畫面由各自負責。 */
import type { Sound } from '../audio';
import type { Played, XpGain } from '../progress/player-level';
import { onClick } from '../ui/mode';
import { bindSoundToggles } from '../ui/sound-toggles';
import { pausedView } from './view';

/** 單一影格最多推進的秒數，避免卡頓後詞條瞬間落地或時間突然用完。 */
const MAX_FRAME_SECONDS = 0.1;

/** 一次挑戰，以及它與選關畫面、進度之間的關係。 */
export interface ChallengeRun {
  name: string;
  /** 場景的時間倍數，疊加在難度上。 */
  timeScale?: number;
  /** 過關或失敗時呼叫一次，當下就存檔。 */
  earnXp(played: Played): XpGain;
  /** 過關時呼叫一次，回傳結果畫面要補充的話。 */
  onWon(): string[];
  /** 過關後接著玩的下一個挑戰；沒有時為 null。 */
  next: (() => void) | null;
  leave(): void;
}

interface Rules {
  /** 進行中才會推進時間，也才能暫停。 */
  isPlaying(): boolean;
  isWon(): boolean;
  advance(seconds: number): void;
  /** 重設規則並重畫；暫停與面板已經處理好。 */
  restart(): void;
}

export interface ChallengeControls {
  readonly paused: boolean;
  pause(): void;
  /** 進行中切換暫停；結束後前往下一個挑戰，沒有過關或沒有下一個就再玩一次。 */
  enter(): void;
  showOverlay(html: string): void;
  hideOverlay(): void;
  stop(): void;
}

/** 開始推進時間。root 內要有 .overlay。 */
export function runChallenge(root: HTMLElement, sound: Sound, run: ChallengeRun, rules: Rules): ChallengeControls {
  const overlay = root.querySelector<HTMLElement>('.overlay')!;
  let paused = false;
  let previous = performance.now();
  let frame = requestAnimationFrame(loop);

  function loop(now: number): void {
    frame = requestAnimationFrame(loop);
    const seconds = Math.min((now - previous) / 1000, MAX_FRAME_SECONDS);
    previous = now;
    if (!paused && rules.isPlaying()) rules.advance(seconds);
  }

  function showOverlay(html: string): void {
    overlay.innerHTML = html;
    overlay.hidden = false;
    bindSoundToggles(overlay, sound);
    onClick(overlay, '#resume', resume);
    onClick(overlay, '#restart', restart);
    onClick(overlay, '#next', () => run.next?.());
    onClick(overlay, '#exit', run.leave);
  }

  function hideOverlay(): void {
    overlay.hidden = true;
  }

  function pause(): void {
    if (paused || !rules.isPlaying()) return;
    paused = true;
    sound.stopSpeaking();
    dropFocus();
    showOverlay(pausedView(run.name));
  }

  function resume(): void {
    paused = false;
    hideOverlay();
  }

  function restart(): void {
    sound.stopSpeaking();
    resume();
    rules.restart();
  }

  const onHidden = () => document.hidden && pause();
  document.addEventListener('visibilitychange', onHidden);
  window.addEventListener('blur', pause);

  return {
    get paused() {
      return paused;
    },
    pause,
    enter() {
      if (rules.isPlaying()) paused ? resume() : pause();
      else if (rules.isWon() && run.next) run.next();
      else restart();
    },
    showOverlay,
    hideOverlay,
    stop() {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', onHidden);
      window.removeEventListener('blur', pause);
    },
  };
}

/** 避免焦點留在按過的按鈕上，讓 Enter 與空白鍵回到遊戲。 */
export function dropFocus(): void {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}
