import type { Sound } from '../audio';
import { SCENES } from '../content/scenes';
import { onClick, type StartMode } from '../ui/mode';
import { bindSoundToggles } from '../ui/sound-toggles';
import { collect, filterCollection, type CollectionFilter, type StatusFilter } from './collection';
import { neighbour } from './navigation';
import { collectionView, sceneSections } from './view';

/** 單字圖鑑：翻看遇過的詞條與提示階段，點一下聽發音。 */
export const startCollection =
  (leave: () => void): StartMode =>
  (root, { progress, sound }) => {
    const scenes = collect(SCENES, progress.mastery);
    const filter: CollectionFilter = { sceneId: null, status: 'all' };
    root.innerHTML = collectionView(scenes);
    const album = root.querySelector<HTMLElement>('.album')!;
    const voiceProblem = root.querySelector<HTMLElement>('.voice-problem')!;
    const cards = () => [...album.querySelectorAll<HTMLElement>('.card')];

    function draw(): void {
      album.innerHTML = sceneSections(filterCollection(scenes, filter), filter.status);
      album.scrollTop = 0;
      // 整本圖鑑只佔一個 Tab 停留點，卡片之間用方向鍵移動。
      cards().forEach((card, i) => (card.tabIndex = i === 0 ? 0 : -1));
    }

    function focusCard(card: HTMLElement): void {
      for (const other of cards()) other.tabIndex = other === card ? 0 : -1;
      card.focus({ preventScroll: true });
      card.scrollIntoView({ block: 'nearest' });
    }

    function bindFilter(group: 'scene' | 'status', choose: (value: string) => void): void {
      const chips = [...root.querySelectorAll<HTMLElement>(`[data-${group}]`)];
      for (const chip of chips) {
        chip.addEventListener('click', () => {
          for (const other of chips) other.setAttribute('aria-pressed', String(other === chip));
          choose(chip.dataset[group]!);
          draw();
        });
      }
    }

    album.addEventListener('click', (event) => {
      const card = (event.target as Element).closest<HTMLElement>('.card');
      const entry = scenes.flatMap((scene) => scene.met).find((met) => met.entry.id === card?.dataset.entry)?.entry;
      if (!card || !entry) return;
      focusCard(card);
      voiceProblem.textContent = problemWith(sound);
      if (voiceProblem.textContent) return;
      sound.speak(entry.korean);
      card.classList.remove('spoken');
      void card.offsetWidth; // 重新觸發動畫
      card.classList.add('spoken');
    });
    // 直接監聽而不經過 onStroke：按住方向鍵要能連續移動。
    album.addEventListener('keydown', (event) => {
      const all = cards();
      const from = all.indexOf(document.activeElement as HTMLElement);
      if (from < 0 || event.ctrlKey || event.metaKey || event.altKey) return;
      const to = neighbour(all.map((card) => card.getBoundingClientRect()), from, event.code);
      // 已經到頭或到底時交給瀏覽器捲動，才看得到最後面沒遇過的數量。
      if (to === null || to === from) return;
      event.preventDefault();
      event.stopPropagation();
      focusCard(all[to]!);
    });
    bindFilter('scene', (value) => (filter.sceneId = value || null));
    bindFilter('status', (value) => (filter.status = value === 'all' || value === 'troubled' ? value : (Number(value) as StatusFilter)));
    bindSoundToggles(root, sound);
    onClick(root, '.sound-toggles', () => (voiceProblem.textContent = ''));
    onClick(root, '#back', leave);
    draw();
    cards()[0]?.focus({ preventScroll: true });

    return {
      onStroke(stroke) {
        if (stroke.code !== 'Escape') return false;
        leave();
        return true;
      },
      onShift() {},
      stop() {},
    };
  };

function problemWith(sound: Sound): string {
  if (sound.voiceAvailable === null) return '正在確認韓文語音，請稍後再點一次。';
  if (!sound.voiceAvailable) return '這台裝置沒有韓文語音，無法唸出。';
  return sound.isOn('voice') ? '' : '韓文發音已關閉，請先從上方打開。';
}
