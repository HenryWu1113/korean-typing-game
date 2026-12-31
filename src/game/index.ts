import { onClick, type StartMode } from '../ui/mode';
import { bindSoundToggles } from '../ui/sound-toggles';
import { configFor, DIFFICULTIES } from './difficulty';
import { announce, announceCombo, burst, chainBeam, shieldFlash, thud, type Point } from './effects';
import {
  choosePowerUp,
  createLevel,
  releaseLock,
  setStage,
  strike,
  tick,
  type Entry,
  type FallingEntry,
  type Level,
  type Outcome,
} from './level';
import type { MasteryTracker, StageChange } from '../progress/tracker';
import type { Played, XpGain } from '../progress/player-level';
import type { PowerUp } from './power-ups';
import { choiceView, clearedNote, hud, keys, message, pausedView, playShell, resultView, stageNote, words, type PlayHint } from './view';

/** 單一影格最多推進的秒數，避免卡頓後詞條瞬間落地。 */
const MAX_FRAME_SECONDS = 0.1;
const CLEARED_MS = 900;
const STAGE_NOTE_MS = 2200;
/** 升降階的說明與詞條上下錯開多少，避免蓋住得分；1 是整個落下區的高度。 */
const STAGE_NOTE_GAP = 0.2;
/** 玩家可能還在打字，選擇畫面出現後隔這麼久才接受選擇。 */
const CHOICE_GUARD_MS = 1000;

const NO_HINT = { miss: null, wrongCode: null };

/** 要玩的關卡，以及它與選關畫面、進度之間的關係。 */
export interface LevelRun {
  name: string;
  /** 場景的時間倍數，疊加在難度上。 */
  timeScale?: number;
  /** 每次開始或重玩時重新安排詞條。 */
  planWaves(): Entry[][];
  /** 決定各詞條的提示階段，並在事件發生當下記錄熟練度。 */
  mastery: MasteryTracker;
  /** 目前可能出現在三選一的強化。 */
  powerUps(): PowerUp[];
  /** 過關或失敗時呼叫一次，當下就存檔。 */
  earnXp(played: Played): XpGain;
  /** 過關時呼叫一次，回傳結果畫面要補充的話。 */
  onWon(): string[];
  /** 過關後接著玩的下一關；沒有時為 null。 */
  next: (() => void) | null;
  leave(): void;
}

/** Boss 戰與關卡共用的部分。Boss 戰不記錄熟練度。 */
export type StageRun = Omit<LevelRun, 'planWaves' | 'mastery' | 'powerUps'>;

export const startLevel = (run: LevelRun): StartMode => (root, { stage, sound, difficulty }) => {
  const { name: difficultyName } = DIFFICULTIES[difficulty.current];
  const config = configFor(difficulty.current, run.timeScale);
  root.innerHTML = playShell();
  const part = (selector: string) => root.querySelector<HTMLElement>(selector)!;
  const field = part('.field');
  const wordLayer = part('.words');
  const overlay = part('.overlay');

  const newLevel = () => {
    const waves = run.planWaves();
    return createLevel(waves, config, Math.floor(Math.random() * 2 ** 31), run.mastery.stagesOf(waves.flat()), run.powerUps());
  };

  let level: Level = newLevel();
  let wonNotes: string[] = [];
  let xp: XpGain | null = null;
  let hint: PlayHint = { ...NO_HINT, shiftHeld: false };
  let paused = false;
  /** 這次冰凍總共幾秒。 */
  let frozenFor = 1;
  let choosableAt = 0;
  let frame = 0;
  let previous = 0;

  function apply({ level: next, events }: Outcome, code: string | null = null): void {
    const ended = level.status !== next.status;
    level = next;
    if (ended && level.status === 'won') wonNotes = run.onWon();
    if (ended && level.status !== 'choosing') xp = run.earnXp({ strokes: level.strokes, won: level.status === 'won' });
    let blastFrom: Point = { x: 0, y: 0 };
    for (const event of events) {
      const change = run.mastery.record(event);
      if (change && event.item) showStageChange(event.item, change);
      if (event.kind === 'miss') hint = { ...hint, miss: event, wrongCode: code };
      if (event.kind === 'hit' || event.kind === 'cleared') {
        hint = { ...hint, ...NO_HINT };
        announceCombo(field, level.combo);
      }
      if (event.kind === 'cleared') {
        blastFrom = celebrate(event.item, clearedNote(event));
        sound.speak(event.item.entry.korean);
      }
      if (event.kind === 'blasted') {
        chainBeam(field, blastFrom, celebrate(event.item, `${event.by === 'crit' ? '暴擊' : '連鎖爆炸'} +${event.points}`));
      }
      if (event.kind === 'frozen') frozenFor = event.seconds;
      if (event.kind === 'landed' && event.blocked) {
        shieldFlash(field);
        announce(field, '護盾擋下！');
        sound.play('blocked');
        continue;
      }
      if (event.kind === 'landed') thud(field);
      if (event.kind !== 'spawned' && event.kind !== 'revealed') sound.play(event.kind, level.combo);
      if (event.kind === 'cleared' || event.kind === 'landed') stage.react(event.kind);
    }
    if (events.length > 0) draw();
    if (!ended) return;
    if (level.status === 'choosing') askPowerUp();
    else {
      sound.play(level.status === 'won' ? 'won' : 'lost');
      if (xp?.leveledUp) sound.play('levelUp');
    }
  }

  function draw(): void {
    part('.hud').innerHTML = hud(level, difficultyName);
    wordLayer.innerHTML = words(level, hint.miss);
    const text = part('.message');
    text.textContent = message(level, hint);
    text.classList.toggle('miss', hint.miss !== null);
    part('.keys').innerHTML = keys(level, hint);
    place();
    onClick(root, '#pause', pause);
    if (level.status === 'won' || level.status === 'lost') {
      showOverlay(resultView(level, { difficultyName, levelName: run.name, notes: wonNotes, xp, hasNext: run.next !== null }));
    }
  }

  function place(): void {
    drawFrost();
    for (const item of level.falling) {
      const element = wordLayer.querySelector<HTMLElement>(`[data-id="${item.id}"]`);
      if (element) position(element, item);
    }
  }

  /** 冰凍期間地面結霜，並以縮短的橫條表示還剩多久。 */
  function drawFrost(): void {
    field.classList.toggle('frozen', level.frozen > 0);
    part('.frost i').style.transform = `scaleX(${level.frozen / frozenFor})`;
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

  /** 回傳詞條的中心位置。 */
  function celebrate(item: FallingEntry, note: string): Point {
    const element = document.createElement('div');
    element.className = 'cleared';
    element.innerHTML = `<b lang="ko">${item.entry.korean}</b> ${item.entry.meaning}<small>${note}</small>`;
    field.append(element);
    const { left, top } = position(element, item);
    const center = { x: left + element.offsetWidth / 2, y: top + element.offsetHeight / 2 };
    burst(field, item.typing.steps.map((s) => s.symbol), center.x, center.y);
    setTimeout(() => element.remove(), CLEARED_MS);
    return center;
  }

  /** 在詞條消除或落地的位置說明升階、退階，之後再出現時套用。 */
  function showStageChange(item: FallingEntry, change: StageChange): void {
    level = setStage(level, item.entry, change.to);
    const element = document.createElement('div');
    element.className = `stage-change ${change.to > change.from ? 'up' : 'down'}`;
    element.innerHTML = `<b lang="ko">${item.entry.korean}</b> ${stageNote(change)}`;
    field.append(element);
    position(element, { ...item, y: item.y < 0.5 ? item.y + STAGE_NOTE_GAP : item.y - STAGE_NOTE_GAP });
    setTimeout(() => element.remove(), STAGE_NOTE_MS);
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

  function askPowerUp(): void {
    choosableAt = performance.now() + CHOICE_GUARD_MS;
    showOverlay(choiceView(level));
    for (const button of overlay.querySelectorAll<HTMLElement>('[data-power-up]')) {
      button.addEventListener('click', () => choose(button.dataset.powerUp as PowerUp));
    }
  }

  function choose(kind: PowerUp | undefined): void {
    if (!kind || level.status !== 'choosing' || performance.now() < choosableAt) return;
    level = choosePowerUp(level, kind);
    overlay.hidden = true;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    sound.play('chosen');
    announce(field, `第 ${level.wave} 波`);
    draw();
  }

  function pause(): void {
    if (paused || level.status !== 'playing') return;
    paused = true;
    // 避免焦點留在暫停按鈕上，讓 Enter 能直接繼續。
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    showOverlay(pausedView(run.name));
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
      if (level.status === 'choosing') {
        const digit = /^(?:Digit|Numpad)([1-3])$/.exec(stroke.code);
        if (digit) choose(level.offers[Number(digit[1]) - 1]);
        // 其他鍵（例如還沒停手的打字、空白鍵）一律不作用。
        return stroke.code !== 'Tab';
      }
      if (stroke.code === 'Enter') {
        if (level.status === 'won' && run.next) run.next();
        else if (level.status !== 'playing') restart();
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
