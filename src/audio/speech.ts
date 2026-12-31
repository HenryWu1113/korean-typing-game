/** 以瀏覽器內建語音唸韓文。 */
const VOICE_WAIT_MS = 2000;

const synth = (): SpeechSynthesis | null => ('speechSynthesis' in window ? window.speechSynthesis : null);

/** macOS 附的趣味語音，機械感重，不適合學發音。 */
const NOVELTY = /^(Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley)\b/;
const PREFERRED = /Yuna|Google|Natural|Premium|Enhanced/;

export function koreanVoice(): SpeechSynthesisVoice | null {
  const korean = (synth()?.getVoices() ?? []).filter((v) => /^ko\b/i.test(v.lang.replace('_', '-')));
  return (
    korean.find((v) => PREFERRED.test(v.name)) ?? korean.find((v) => !NOVELTY.test(v.name)) ?? korean[0] ?? null
  );
}

/** 語音清單可能稍後才載入，因此等一下再下結論。 */
export function hasKoreanVoice(): Promise<boolean> {
  return new Promise((resolve) => {
    if (koreanVoice() || !synth()) return resolve(koreanVoice() !== null);
    const check = () => koreanVoice() && resolve(true);
    synth()!.addEventListener('voiceschanged', check);
    setTimeout(() => {
      synth()!.removeEventListener('voiceschanged', check);
      resolve(koreanVoice() !== null);
    }, VOICE_WAIT_MS);
  });
}

export const stopKorean = (): void => synth()?.cancel();

export function speakKorean(text: string): void {
  const voice = koreanVoice();
  if (!voice) return;
  // 只唸最新完成的詞條，打得快時不會越積越多。
  stopKorean();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = voice;
  utterance.lang = voice.lang;
  utterance.rate = 0.9;
  synth()!.speak(utterance);
}
