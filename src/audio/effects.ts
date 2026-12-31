/** 以 Web Audio 即時產生的音效，不需要音檔。 */
export type EffectName = 'hit' | 'miss' | 'cleared' | 'landed' | 'blocked' | 'blasted' | 'chosen' | 'frozen' | 'levelUp' | 'warning' | 'won' | 'lost';

const VOLUME = 0.22;
/** 五聲音階，連擊越高音越高，怎麼按都和諧。 */
const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319];

interface Note {
  at?: number;
  from: number;
  to?: number;
  length: number;
  type?: OscillatorType;
  gain?: number;
}

function notesFor(name: EffectName, combo: number): Note[] {
  switch (name) {
    case 'hit':
      return [{ from: SCALE[Math.min(Math.floor(combo / 5), SCALE.length - 1)]!, length: 0.06, type: 'triangle', gain: 0.45 }];
    case 'miss':
      return [{ from: 170, to: 110, length: 0.16, type: 'square', gain: 0.35 }];
    case 'cleared':
      return [784, 1047, 1568].map((from, i) => ({ at: i * 0.055, from, length: 0.16, type: 'triangle', gain: 0.8 }));
    case 'landed':
      return [{ from: 160, to: 45, length: 0.32, type: 'sine', gain: 1.8 }];
    case 'blocked':
      return [{ from: 1319, to: 988, length: 0.3, type: 'sine', gain: 0.9 }];
    case 'blasted':
      return [{ at: 0.08, from: 420, to: 60, length: 0.28, type: 'sawtooth', gain: 0.45 }];
    case 'chosen':
      return [659, 988, 1319].map((from, i) => ({ at: i * 0.07, from, length: 0.22, type: 'triangle' }));
    case 'frozen':
      return [2093, 1568, 1175].map((from, i) => ({ at: i * 0.06, from, length: 0.3, type: 'sine', gain: 0.7 }));
    // 等過關或失敗的音效播完才接著響。
    case 'levelUp':
      return [784, 988, 1175, 1568, 1976].map((from, i) => ({ at: 0.95 + i * 0.09, from, length: 0.32, type: 'triangle' }));
    case 'warning':
      return [{ from: 988, length: 0.07, type: 'square', gain: 0.3 }];
    case 'won':
      return [523, 659, 784, 1047, 784, 1047].map((from, i) => ({ at: i * 0.12, from, length: 0.26, type: 'triangle' }));
    case 'lost':
      return [440, 392, 330, 262].map((from, i) => ({ at: i * 0.18, from, length: 0.32, type: 'triangle' }));
  }
}

let context: AudioContext | null = null;

export function playEffect(name: EffectName, combo = 0): void {
  if (typeof AudioContext === 'undefined') return;
  context ??= new AudioContext();
  // 瀏覽器要等玩家按過鍵才允許出聲。
  if (context.state === 'suspended') void context.resume();
  for (const { at = 0, from, to = from, length, type = 'sine', gain = 1 } of notesFor(name, combo)) {
    const start = context.currentTime + at;
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(to, start + length);
    envelope.gain.setValueAtTime(VOLUME * gain, start);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + length);
    oscillator.connect(envelope).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + length);
  }
}
