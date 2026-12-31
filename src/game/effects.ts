/** 打擊特效。只負責好看，不影響規則。 */
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const COMBO_STEP = 10;

/** 詞條的字母從卡片中心炸開。 */
export function burst(field: HTMLElement, symbols: string[], x: number, y: number): void {
  if (reducedMotion.matches) return;
  const ring = add(field, 'ring', '', x, y);
  play(ring, [{ transform: 'translate(-50%, -50%) scale(0.2)', opacity: 1 }, { transform: 'translate(-50%, -50%) scale(1)', opacity: 0 }], 420);

  const pieces = [...symbols, ...symbols].slice(0, 18);
  pieces.forEach((symbol, i) => {
    const angle = (i / pieces.length) * Math.PI * 2 + Math.random() * 0.4;
    const distance = 80 + Math.random() * 90;
    const [dx, dy] = [Math.cos(angle) * distance, Math.sin(angle) * distance];
    const piece = add(field, `piece ${/[ㅏ-ㅣ]/.test(symbol) ? 'vowel' : 'consonant'}`, symbol, x, y);
    play(
      piece,
      [
        { transform: 'translate(-50%, -50%) scale(1.3)', opacity: 1 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${dx}deg)`, opacity: 1, offset: 0.6 },
        { transform: `translate(calc(-50% + ${dx * 1.1}px), calc(-50% + ${dy + 70}px)) rotate(${dx * 1.6}deg) scale(0.6)`, opacity: 0 },
      ],
      700,
    );
  });
}

/** 每累積 10 連擊，在畫面中央報數。 */
export function announceCombo(field: HTMLElement, combo: number): void {
  if (combo === 0 || combo % COMBO_STEP !== 0) return;
  announce(field, `${combo} 連擊！`);
}

/** 在畫面中央短暫顯示一句話。 */
export function announce(field: HTMLElement, text: string): void {
  const banner = add(field, 'combo', text, field.clientWidth / 2, field.clientHeight * 0.42);
  const still = 'translate(-50%, -50%)';
  const frames = reducedMotion.matches
    ? [{ transform: still, opacity: 1 }, { transform: still, opacity: 0 }]
    : [
        { transform: `${still} scale(0.4)`, opacity: 0 },
        { transform: `${still} scale(1.15)`, opacity: 1, offset: 0.2 },
        { transform: `${still} scale(1)`, opacity: 1, offset: 0.7 },
        { transform: `${still} scale(1)`, opacity: 0 },
      ];
  play(banner, frames, 1000);
}

/** Boss 戰中，減少的耐力從對方身上彈出。 */
export function damageNumber(field: HTMLElement, damage: number, { x, y }: Point): void {
  const number = add(field, 'damage', `−${damage}`, x, y);
  const at = (dy: number, scale: number) => `translate(-50%, calc(-50% + ${dy}px)) scale(${scale})`;
  const frames = reducedMotion.matches
    ? [{ transform: at(0, 1), opacity: 1 }, { transform: at(0, 1), opacity: 0 }]
    : [
        { transform: at(0, 2.2), opacity: 0 },
        { transform: at(0, 1), opacity: 1, offset: 0.15 },
        { transform: at(-14, 1), opacity: 1, offset: 0.7 },
        { transform: at(-50, 0.9), opacity: 0 },
      ];
  play(number, frames, 1300);
}

/** 詞條落地時，地面閃紅並震動。 */
export function thud(field: HTMLElement): void {
  const red = { background: 'rgb(255 107 87 / 0.4)' };
  const shake = reducedMotion.matches ? [] : [{ transform: 'translateY(7px)' }, { transform: 'translateY(-4px)' }];
  field.animate([red, ...shake, { background: 'transparent', transform: 'none' }], 380);
}

/** 護盾擋下落地：地面閃過藍綠色，不震動。 */
export function shieldFlash(field: HTMLElement): void {
  field.animate([{ background: 'rgb(143 223 226 / 0.45)' }, { background: 'transparent' }], 500);
}

/** 連鎖爆炸從打完的詞條連到被炸掉的詞條。 */
export function chainBeam(field: HTMLElement, from: Point, to: Point): void {
  if (reducedMotion.matches) return;
  const beam = add(field, 'beam', '', from.x, from.y);
  beam.style.width = `${Math.hypot(to.x - from.x, to.y - from.y)}px`;
  const turn = `rotate(${Math.atan2(to.y - from.y, to.x - from.x)}rad)`;
  play(beam, [{ transform: `${turn} scaleX(0)`, opacity: 1 }, { transform: `${turn} scaleX(1)`, opacity: 1, offset: 0.4 }, { transform: `${turn} scaleX(1)`, opacity: 0 }], 450);
}

export interface Point {
  x: number;
  y: number;
}

function add(field: HTMLElement, className: string, text: string, x: number, y: number): HTMLElement {
  const element = document.createElement('div');
  element.className = `effect ${className}`;
  element.setAttribute('aria-hidden', 'true');
  element.textContent = text;
  element.style.left = `${x}px`;
  element.style.top = `${y}px`;
  field.append(element);
  return element;
}

function play(element: HTMLElement, frames: Keyframe[], duration: number): void {
  element.animate(frames, { duration, easing: 'ease-out', fill: 'forwards' }).finished.finally(() => element.remove());
}
