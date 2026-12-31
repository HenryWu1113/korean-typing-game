import type { BossContent } from '../content/scenes';
import { runChallenge, type ChallengeRun } from '../challenge';
import type { XpGain } from '../progress/player-level';
import { configFor, DIFFICULTIES } from '../game/difficulty';
import { announce, announceCombo, burst, damageNumber, thud } from '../game/effects';
import { onClick, type StartMode } from '../ui/mode';
import { createBattle, currentTurn, isOver, strike, tick, type BossBattle, type BossLine, type BossOutcome } from './battle';
import { answer, bossShell, bubble, clockText, hud, isMissed, keys, message, resultView, WARNING_SECONDS, type BossHint } from './view';

/** 過關後先讓對方說完最後一句，再顯示結果。 */
const CLOSING_MS = 1700;
const WON_RESULT_MS = 4200;
/** 失敗後留時間看清楚漏了什麼。 */
const LOST_RESULT_MS = 2500;

const NO_HINT = { miss: null, wrongCode: null };

/** Boss 戰不記錄熟練度。 */
export const startBoss = (boss: BossContent, run: ChallengeRun): StartMode => (root, { sceneView, sound, difficulty }) => {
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
  let endings: number[] = [];

  const challenge = runChallenge(root, sound, run, {
    isPlaying: () => !isOver(battle),
    isWon: () => battle.phase === 'won',
    advance(seconds) {
      apply(tick(battle, seconds));
      drawClock();
    },
    restart() {
      cancelEndings();
      battle = createBattle(boss.turns, config);
      hint = { ...hint, ...NO_HINT };
      speakTurn();
      draw();
    },
  });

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
        sceneView.react('timedOut');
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
    sceneView.react('spoke');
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
    sceneView.react(battle.phase === 'won' ? 'beaten' : 'replied');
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
    challenge.showOverlay(resultView(battle, { name: run.name, difficultyName, notes: wonNotes, xp, hasNext: run.next !== null }));
  }

  function draw(): void {
    part('.hud').innerHTML = hud(battle, difficultyName);
    onClick(root, '#pause', challenge.pause);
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

  const alignScene = () => sceneView.closeUp(part('.opponent').getBoundingClientRect());
  // 區域大小會隨回應的行數改變，因此直接觀察。
  const resized = new ResizeObserver(alignScene);
  resized.observe(part('.opponent'));
  window.addEventListener('resize', alignScene);
  draw();
  speakTurn();
  alignScene();

  return {
    onStroke(stroke) {
      if (stroke.code === 'Enter') {
        // 結束後還在等結果畫面時，先直接顯示結果。
        if (isOver(battle) && overlay.hidden) showResult();
        else challenge.enter();
        return true;
      }
      if (challenge.paused || isOver(battle)) return false;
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
      challenge.stop();
      cancelEndings();
      resized.disconnect();
      window.removeEventListener('resize', alignScene);
      sceneView.closeUp(null);
    },
  };
};
