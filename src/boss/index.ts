import type { BossContent } from '../content/scenes';
import type { StageRun } from '../game';
import type { XpGain } from '../progress/player-level';
import { configFor, DIFFICULTIES } from '../game/difficulty';
import { announce, announceCombo, burst, damageNumber, thud } from '../game/effects';
import { pausedView } from '../game/view';
import { onClick, type StartMode } from '../ui/mode';
import { bindSoundToggles } from '../ui/sound-toggles';
import { createBattle, currentTurn, isOver, strike, tick, type BossBattle, type BossLine, type BossOutcome } from './battle';
import { answer, bossShell, bubble, clockText, hud, isMissed, keys, message, resultView, WARNING_SECONDS, type BossHint } from './view';

/** 單一影格最多推進的秒數，避免卡頓後時間突然用完。 */
const MAX_FRAME_SECONDS = 0.1;
/** 過關後先讓對方說完最後一句，再顯示結果。 */
const CLOSING_MS = 1700;
const WON_RESULT_MS = 4200;
/** 失敗後留時間看清楚漏了什麼。 */
const LOST_RESULT_MS = 2500;

const NO_HINT = { miss: null, wrongCode: null };

export const startBoss = (boss: BossContent, run: StageRun): StartMode => (root, { stage, sound, difficulty }) => {
  const { name: difficultyName } = DIFFICULTIES[difficulty.current];
  const config = configFor(difficulty.current, run.timeScale);
  root.innerHTML = bossShell(boss.opponent);
  const part = (selector: string) => root.querySelector<HTMLElement>(selector)!;
  const field = part('.field');
  const overlay = part('.overlay');

  let battle: BossBattle = createBattle(boss.turns, config);
  let wonNotes: string[] = [];
  let xp: XpGain | null = null;
  let hint: BossHint = { ...NO_HINT, shiftHeld: false };
  let paused = false;
  let endings: number[] = [];
  let frame = 0;
  let previous = 0;

  function apply({ battle: next, events }: BossOutcome, code: string | null = null): void {
    const before = battle;
    battle = next;
    for (const event of events) {
      if (event.kind === 'miss') hint = { ...hint, miss: event, wrongCode: code };
      else hint = { ...hint, ...NO_HINT };
      if (event.kind === 'hit' || event.kind === 'miss') sound.play(event.kind, battle.combo);
      if (event.kind === 'hit' || event.kind === 'replied') announceCombo(field, battle.combo);
      if (event.kind === 'spoke') speakTurn();
      if (event.kind === 'replied') {
        land(event.damage);
        sound.speak(event.reply.korean);
      }
      if (event.kind === 'timedOut') {
        thud(field);
        sound.play('landed');
        stage.react('timedOut');
        if (!isOver(battle)) say(boss.retry);
      }
    }
    if (battle.phase === 'answering' && battle.timeLeft <= WARNING_SECONDS && Math.ceil(battle.timeLeft) < Math.ceil(before.timeLeft)) {
      sound.play('warning');
    }
    if (events.length > 0) draw();
    if (isOver(battle) && !isOver(before)) end();
  }

  function speakTurn(): void {
    say(currentTurn(battle).line);
    stage.react('spoke');
  }

  function say(line: BossLine): void {
    const element = part('.bubble');
    element.innerHTML = bubble(line);
    // 重新播放冒出來的動畫，讓玩家注意到換了一句。
    element.classList.remove('fresh');
    void element.offsetWidth;
    element.classList.add('fresh');
    sound.speak(line.korean);
  }

  /** 回應打中對方。 */
  function land(damage: number): void {
    const spot = part('.opponent');
    const at = { x: spot.offsetLeft + spot.offsetWidth / 2, y: spot.offsetTop + spot.offsetHeight / 2 };
    burst(field, battle.typing.steps.map((s) => s.symbol), at.x, at.y);
    damageNumber(field, damage, at);
    sound.play('cleared');
    sound.play('blasted');
    stage.react(battle.phase === 'won' ? 'beaten' : 'replied');
  }

  function end(): void {
    const won = battle.phase === 'won';
    xp = run.earnXp({ strokes: battle.maxStamina - battle.stamina, won });
    if (won) {
      wonNotes = run.onWon();
      announce(field, '耐力歸零！');
      endings.push(window.setTimeout(() => say(boss.closing), CLOSING_MS));
    }
    sound.play(won ? 'won' : 'lost');
    endings.push(window.setTimeout(showResult, won ? WON_RESULT_MS : LOST_RESULT_MS));
  }

  function cancelEndings(): void {
    endings.forEach(clearTimeout);
    endings = [];
  }

  function showResult(): void {
    cancelEndings();
    if (xp?.leveledUp) sound.play('levelUp');
    showOverlay(resultView(battle, { name: run.name, difficultyName, notes: wonNotes, xp, hasNext: run.next !== null }));
  }

  function draw(): void {
    part('.hud').innerHTML = hud(battle, difficultyName);
    onClick(root, '#pause', pause);
    const ratio = battle.stamina / battle.maxStamina;
    for (const bar of root.querySelectorAll<HTMLElement>('.stamina-bar i')) bar.style.width = `${ratio * 100}%`;
    part('.stamina-bar').setAttribute('aria-label', `耐力剩 ${Math.ceil(ratio * 100)}%`);
    part('.stamina-count').textContent = `耐力 ${battle.stamina}／${battle.maxStamina}`;
    part('.reply').classList.toggle('timed-out', isMissed(battle));
    part('.reply').classList.toggle('landed', battle.phase === 'replied' || battle.phase === 'won');
    part('.answer').innerHTML = answer(battle, hint.miss);
    const text = part('.message');
    text.textContent = message(battle, hint);
    text.classList.toggle('miss', hint.miss !== null || isMissed(battle));
    part('.keys').innerHTML = keys(battle, hint);
    drawClock();
  }

  function drawClock(): void {
    const clock = part('.clock');
    part('.clock-bar i').style.transform = `scaleX(${battle.timeLeft / battle.timeLimit})`;
    part('.clock span').textContent = clockText(battle, boss.opponent);
    clock.classList.toggle('running', battle.phase === 'answering');
    clock.classList.toggle('urgent', battle.phase === 'answering' && battle.timeLeft <= WARNING_SECONDS);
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

  function pause(): void {
    if (paused || isOver(battle)) return;
    paused = true;
    sound.stopSpeaking();
    // 避免焦點留在暫停按鈕上，讓 Enter 能直接繼續。
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    showOverlay(pausedView(run.name));
  }

  function resume(): void {
    paused = false;
    overlay.hidden = true;
  }

  function restart(): void {
    sound.stopSpeaking();
    cancelEndings();
    battle = createBattle(boss.turns, config);
    hint = { ...hint, ...NO_HINT };
    resume();
    speakTurn();
    draw();
  }

  function loop(now: number): void {
    frame = requestAnimationFrame(loop);
    const seconds = Math.min((now - previous) / 1000, MAX_FRAME_SECONDS);
    previous = now;
    if (paused || isOver(battle)) return;
    apply(tick(battle, seconds));
    drawClock();
  }

  const alignScene = () => stage.closeUp(part('.opponent').getBoundingClientRect());
  const onHidden = () => document.hidden && pause();
  document.addEventListener('visibilitychange', onHidden);
  window.addEventListener('blur', pause);
  // 區域大小會隨回應的行數改變，因此直接觀察。
  const resized = new ResizeObserver(alignScene);
  resized.observe(part('.opponent'));
  window.addEventListener('resize', alignScene);
  draw();
  speakTurn();
  alignScene();
  previous = performance.now();
  frame = requestAnimationFrame(loop);

  return {
    onStroke(stroke) {
      if (stroke.code === 'Enter') {
        if (isOver(battle)) {
          if (overlay.hidden) showResult();
          else if (battle.phase === 'won' && run.next) run.next();
          else restart();
        } else if (paused) resume();
        else pause();
        return true;
      }
      if (paused || isOver(battle)) return false;
      const outcome = strike(battle, stroke);
      apply(outcome, stroke.code);
      // 稍停時還沒停手的空白鍵也不該捲動頁面。
      return outcome.events.length > 0 || stroke.code === 'Space';
    },
    onShift(held) {
      hint = { ...hint, shiftHeld: held };
      part('.keys').innerHTML = keys(battle, hint);
    },
    stop() {
      cancelAnimationFrame(frame);
      cancelEndings();
      resized.disconnect();
      document.removeEventListener('visibilitychange', onHidden);
      window.removeEventListener('blur', pause);
      window.removeEventListener('resize', alignScene);
      stage.closeUp(null);
    },
  };
};
