import { playEffect, type EffectName } from './effects';
import { hasKoreanVoice, speakKorean, stopKorean } from './speech';

export type SoundChannel = 'voice' | 'effects';

export interface Sound {
  play(name: EffectName, combo?: number): void;
  speak(korean: string): void;
  /** 停止正在唸的語音。 */
  stopSpeaking(): void;
  isOn(channel: SoundChannel): boolean;
  toggle(channel: SoundChannel): void;
  /** 裝置有沒有韓文語音；null 代表還在確認。 */
  readonly voiceAvailable: boolean | null;
}

const STORAGE_KEY = 'korean-typing-game.sound';

export function createSound(onChange: () => void): Sound {
  const on: Record<SoundChannel, boolean> = { voice: true, effects: true, ...load() };
  let voiceAvailable: boolean | null = null;
  void hasKoreanVoice().then((available) => {
    voiceAvailable = available;
    onChange();
  });
  return {
    play: (name, combo) => void (on.effects && playEffect(name, combo)),
    speak: (korean) => void (on.voice && speakKorean(korean)),
    stopSpeaking: stopKorean,
    isOn: (channel) => on[channel],
    toggle(channel) {
      on[channel] = !on[channel];
      if (channel === 'voice' && !on.voice) stopKorean();
      save(on);
    },
    get voiceAvailable() {
      return voiceAvailable;
    },
  };
}

// 無痕模式等情況可能無法存取，設定就只在這次有效。
function load(): Partial<Record<SoundChannel, boolean>> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
  } catch {
    return {};
  }
}

function save(on: Record<SoundChannel, boolean>): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(on));
  } catch {
    /* 見 load */
  }
}
