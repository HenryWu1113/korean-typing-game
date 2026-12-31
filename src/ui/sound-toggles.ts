import type { Sound, SoundChannel } from '../audio';

const LABEL: Record<SoundChannel, string> = { voice: '韓文發音', effects: '音效' };
const CHANNELS: SoundChannel[] = ['voice', 'effects'];

export const soundToggles = () => '<div class="sound-toggles"></div>';

/** 把聲音開關畫進容器內的 .sound-toggles。 */
export function bindSoundToggles(container: HTMLElement, sound: Sound): void {
  const holder = container.querySelector<HTMLElement>('.sound-toggles');
  if (!holder) return;
  const draw = () => {
    // 重畫後把焦點放回原本的開關，只用鍵盤時才不會失去位置。
    const focused = holder.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.channel : undefined;
    const buttons = CHANNELS.map((channel) => {
      const on = sound.isOn(channel);
      return `<button type="button" class="toggle" data-channel="${channel}" aria-pressed="${on}">${LABEL[channel]}：${on ? '開' : '關'}</button>`;
    });
    const notice =
      sound.voiceAvailable === false ? '<p class="tip">這台裝置沒有韓文語音，所以不會唸出單字，遊戲照常進行。</p>' : '';
    holder.innerHTML = buttons.join('') + notice;
    if (focused) holder.querySelector<HTMLElement>(`[data-channel="${focused}"]`)?.focus();
    for (const button of holder.querySelectorAll<HTMLElement>('button')) {
      button.addEventListener('click', () => {
        const channel = button.dataset.channel as SoundChannel;
        sound.toggle(channel);
        draw();
        if (channel === 'effects') sound.play('cleared');
        else sound.speak('안녕하세요');
      });
    }
  };
  draw();
}
