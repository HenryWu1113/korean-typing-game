import { CONVENIENCE_STORE } from '../content/convenience-store';
import { onClick, type StartMode } from '../ui/mode';
import { bindSoundToggles } from '../ui/sound-toggles';
import { announceCombo, burst, thud } from './effects';
import { createLevel, releaseLock, strike, tick, type FallingEntry, type Level, type Outcome } from './level';
import { hud, keys, message, pausedView, playShell, resultView, words, type PlayHint } from './view';

/** 單一影格最多推進的秒數，避免卡頓後詞條瞬間落地。 */
const MAX_FRAME_SECONDS = 0.1;
const CLEARED_MS = 900;

const NO_HINT = { miss: null, wrongCode: null };

export const startGame: StartMode = (root, { exit, stage, sound }) => {
  root.innerHTML = playShell();
  const part = (selector: string) => root.querySelector<HTMLElement>(selector)!;
  const field = part('.field');
  const wordLayer = part('.words');
  const overlay = part('.overlay');

  let level: Level = newLevel();
  let hint: PlayHint = { ...NO_HINT, shiftHeld: false };
  let paused = false;
  let frame = 0;
  let previous = 0;

  function apply({ level: next, events }: Outcome, code: string | null = null): void {
    const ended = level.status === 'playing' && next.status !== 'playing';
    level = next;
    for (const event of events) {
      if (event.kind === 'miss') hint = { ...hint, miss: event, wrongCode: code };
      if (event.kind === 'hit' || event.kind === 'cleared') {
        hint = { ...hint, ...NO_HINT };
        announceCombo(field, level.combo);
      }
      if (event.kind === 'cleared') {
        celebrate(event.item, event.points);
        sound.speak(event.item.entry.korean);
      }
      if (event.kind === 'landed') thud(field);
      if (event.kind !== 'spawned') sound.play(event.kind, level.combo);
      if (event.kind === 'cleared' || event.kind === 'landed') stage.react(event.kind);
    }
    if (events.length > 0) draw();
    if (ended) sound.play(level.status === 'won' ? 'won' : 'lost');
  }

  function draw(): void {
    part('.hud').innerHTML = hud(level);
    wordLayer.innerHTML = words(level, hint.miss !== null);
    const text = part('.message');
    text.textContent = message(level, hint);
    text.classList.toggle('miss', hint.miss !== null);
    part('.keys').innerHTML = keys(level, hint);
    place();
    onClick(root, '#pause', pause);
    if (level.status !== 'playing') showOverlay(resultView(level));
  }

  function place(): void {
    for (const item of level.falling) {
      const element = wordLayer.querySelector<HTMLElement>(`[data-id="${item.id}"]`);
      if (element) position(element, item);
    }
  }

  /** 以卡片底部代表位置。鎖定後卡片變大也不會超出畫面。 */
  function position(element: HTMLElement, item: FallingEntry): { left: number; top: number } {
    const { offsetWidth: width, offsetHeight: height } = element;
    const center = ((item.lane + 0.5) / level.config.lanes) * field.clientWidth;
    const left = Math.min(Math.max(center - width / 2, 4), field.clientWidth - width - 4);
    const top = Math.max(item.y * field.clientHeight - height, 0);
    element.style.transform = `translate(${left}px, ${top}px)`;
    return { left, top };
  }

  function celebrate(item: FallingEntry, points: number): void {
    const element = document.createElement('div');
    element.className = 'cleared';
    element.innerHTML = `<b lang="ko">${item.entry.korean}</b> ${item.entry.meaning}<small>+${points}</small>`;
    field.append(element);
    const { left, top } = position(element, item);
    burst(field, item.typing.steps.map((s) => s.symbol), left + element.offsetWidth / 2, top + element.offsetHeight / 2);
    setTimeout(() => element.remove(), CLEARED_MS);
  }

  function showOverlay(html: string): void {
    overlay.innerHTML = html;
    overlay.hidden = false;
    bindSoundToggles(overlay, sound);
    onClick(overlay, '#resume', resume);
    onClick(overlay, '#restart', restart);
    onClick(overlay, '#exit', exit);
  }

  function pause(): void {
    if (paused || level.status !== 'playing') return;
    paused = true;
    // 避免焦點留在暫停按鈕上，讓 Enter 能直接繼續。
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    showOverlay(pausedView());
  }

  function resume(): void {
    paused = false;
    overlay.hidden = true;
  }

  function restart(): void {
    level = newLevel();
    hint = { ...hint, ...NO_HINT };
    resume();
    draw();
  }

  function loop(now: number): void {
    frame = requestAnimationFrame(loop);
    const seconds = Math.min((now - previous) / 1000, MAX_FRAME_SECONDS);
    previous = now;
    if (paused || level.status !== 'playing') return;
    apply(tick(level, seconds));
    place();
  }

  const alignScene = () => stage.alignGround(field.getBoundingClientRect().bottom);
  const onHidden = () => document.hidden && pause();
  document.addEventListener('visibilitychange', onHidden);
  window.addEventListener('blur', pause);
  window.addEventListener('resize', alignScene);
  draw();
  alignScene();
  previous = performance.now();
  frame = requestAnimationFrame(loop);

  return {
    onStroke(stroke) {
      if (stroke.code === 'Enter') {
        if (level.status !== 'playing') restart();
        else if (paused) resume();
        else pause();
        return true;
      }
      if (paused || level.status !== 'playing') return false;
      if (stroke.code === 'Escape') {
        level = releaseLock(level);
        hint = { ...hint, ...NO_HINT };
        draw();
        return true;
      }
      const outcome = strike(level, stroke);
      apply(outcome, stroke.code);
      return outcome.events.length > 0;
    },
    onShift(held) {
      hint = { ...hint, shiftHeld: held };
      part('.keys').innerHTML = keys(level, hint);
    },
    stop() {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', onHidden);
      window.removeEventListener('blur', pause);
      window.removeEventListener('resize', alignScene);
      stage.alignGround(null);
    },
  };
};

function newLevel(): Level {
  const entries = [...CONVENIENCE_STORE];
  for (let i = entries.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [entries[i], entries[j]] = [entries[j]!, entries[i]!];
  }
  return createLevel(entries);
}
