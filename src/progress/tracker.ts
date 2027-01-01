/** 把關卡中發生的事件換算成熟練度，並在當下存檔，因此中途離開或失敗都會保留。 */
import { isFlawless, type Entry, type LevelEvent } from '../game/level';
import { completedFlawlessly, landed, mistyped, NEW_MASTERY, type Mastery, type Stage } from './mastery';
import type { ProgressStore } from './store';

export interface StageChange {
  from: Stage;
  to: Stage;
}

export interface MasteryTracker {
  /** 各詞條目前的提示階段。 */
  stagesOf(entries: readonly Entry[]): Map<Entry, Stage>;
  /** 每個事件呼叫一次；提示階段有變化時回傳。 */
  record(event: LevelEvent): StageChange | null;
}

export const masteryOf = ({ mastery }: ProgressStore, { id }: Entry): Mastery =>
  (id !== undefined && Object.hasOwn(mastery, id) && mastery[id]) || NEW_MASTERY;

/** 玩家是否遇過這個詞條；有熟練度紀錄就代表遇過。 */
export const hasMet = ({ mastery }: ProgressStore, { id }: Entry): boolean => id !== undefined && Object.hasOwn(mastery, id);

/** today 回傳玩家當地的日期，見 localDate。 */
export function trackMastery(progress: ProgressStore, levelId: string, today: () => string): MasteryTracker {
  /** 事件發生後的熟練度；與熟練度無關的事件回傳 null。 */
  function after(event: LevelEvent, mastery: Mastery): Mastery | null {
    switch (event.kind) {
      case 'spawned':
        return mastery === NEW_MASTERY ? mastery : null;
      case 'miss':
        return event.item?.typing.mistakes === 1 ? mistyped(mastery) : null;
      case 'cleared':
        return isFlawless(event.item) ? completedFlawlessly(mastery, levelId, today()) : null;
      case 'landed':
        return landed(mastery);
      default:
        return null;
    }
  }

  return {
    stagesOf: (entries) => new Map(entries.map((entry) => [entry, masteryOf(progress, entry).stage])),
    record(event) {
      const id = event.item?.entry.id;
      if (id === undefined) return null;
      const before = masteryOf(progress, event.item!.entry);
      const next = after(event, before);
      if (!next) return null;
      progress.setMastery(id, next);
      return next.stage === before.stage ? null : { from: before.stage, to: next.stage };
    },
  };
}
