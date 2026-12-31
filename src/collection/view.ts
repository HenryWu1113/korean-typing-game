import type { ContentEntry } from '../content/entry';
import type { Stage } from '../progress/mastery';
import { soundToggles } from '../ui/sound-toggles';
import { isTroubled, type MetEntry, type SceneCollection, type StatusFilter } from './collection';

const STAGES: readonly Stage[] = [1, 2, 3];
const STAGE_HELP: Record<Stage, string> = { 1: '有按鍵提示', 2: '沒有按鍵提示', 3: '只看中文' };

const pips = (stage: Stage) => `<span class="pips" aria-hidden="true">${STAGES.map((s) => `<i class="${s <= stage ? 'on' : ''}"></i>`).join('')}</span>`;

const chip = (group: string, value: string | number, label: string, pressed = false) =>
  `<button type="button" class="chip" data-${group}="${value}" aria-pressed="${pressed}">${label}</button>`;

/** 圖鑑的外框；詞條另外畫進 .album，篩選時焦點才不會跑掉。 */
export function collectionView(scenes: readonly SceneCollection[]): string {
  const met = scenes.reduce((sum, scene) => sum + scene.met.length, 0);
  const total = scenes.reduce((sum, scene) => sum + scene.total, 0);
  return `
  <section class="sign collection">
    <header class="collection-top">
      <h1>單字圖鑑</h1>
      <p class="tally">遇過 <b>${met}</b> / ${total}</p>
      ${soundToggles()}
      <button type="button" class="secondary" id="back">回到選關</button>
    </header>
    <div class="filters">
      <div class="chips" role="group" aria-label="場景">
        ${chip('scene', '', '所有場景', true)}${scenes.map(({ id, name }) => chip('scene', id, name)).join('')}
      </div>
      <div class="chips" role="group" aria-label="提示階段與常錯">
        ${chip('status', 'all', '全部', true)}
        ${STAGES.map((stage) => chip('status', stage, `${pips(stage)}第 ${stage} 階段<small>${STAGE_HELP[stage]}</small>`)).join('')}
        ${chip('status', 'troubled', '常錯')}
      </div>
    </div>
    <div class="album"></div>
    <p class="collection-foot">
      <span class="tip">點卡片聽發音，也可以用方向鍵移動、按 Enter 聽。Esc 回到選關</span>
      <span class="voice-problem" role="status"></span>
    </p>
  </section>`;
}

/** 依場景分組的詞條。 */
export function sceneSections(scenes: readonly SceneCollection[], status: StatusFilter): string {
  if (scenes.length > 0) return scenes.map((scene) => section(scene, status)).join('');
  return `<p class="nothing">${status === 'troubled' ? '這裡沒有常錯的詞條。' : '這裡還沒有這個階段的詞條。'}</p>`;
}

function section({ name, met, total }: SceneCollection, status: StatusFilter): string {
  const unmet = total - met.length;
  const count = status === 'all' ? `<span class="count">遇過 <b>${met.length} / ${total}</b></span>` : `<span class="count">${met.length} 個</span>`;
  const complete = status === 'all' && unmet === 0 ? '<span class="complete">全部遇過</span>' : '';
  return `
    <section>
      <h2>${name}${count}${complete}</h2>
      ${cards('small', met.filter(({ entry }) => !needsRoom(entry)))}
      ${cards('wide', met.filter(({ entry }) => needsRoom(entry)))}
      ${status === 'all' && unmet > 0 ? blanks(unmet) : ''}
    </section>`;
}

/** 句子與帶附註的單字用寬卡片，另外排在一起，同一排才不會高矮不一。 */
const needsRoom = ({ kind, checked }: ContentEntry) => kind === '句子' || checked !== '辭典';

const cards = (className: string, met: readonly MetEntry[]) =>
  met.length === 0 ? '' : `<ul class="cards ${className}">${met.map(card).join('')}</ul>`;

function card({ entry, mastery }: MetEntry): string {
  const { id, korean, meaning, kind, register } = entry;
  return `
    <li>
      <button type="button" class="card stage-${mastery.stage}" data-entry="${id}">
        <span class="card-top">
          <span class="stage-label">${pips(mastery.stage)}第 ${mastery.stage} 階段</span>
          ${isTroubled(mastery) ? '<span class="troubled">常錯</span>' : ''}
        </span>
        <b lang="ko">${korean}</b>
        <span class="card-meaning">${meaning}</span>
        <span class="tags"><span>${kind}</span>${register ? `<span class="register">${register}</span>` : ''}</span>
        ${remark(entry)}
      </button>
    </li>`;
}

function remark({ checked, note }: ContentEntry): string {
  if (checked === '辭典') return note ? `<span class="remark">${note}</span>` : '';
  const label = checked === '口語' ? '辭典未載・未經母語者確認' : '未經母語者確認';
  return `<span class="remark"><em>${label}</em>${note ?? ''}</span>`;
}

const blanks = (count: number) => `
  <div class="unmet">
    <p>還有 ${count} 個沒遇過</p>
    <div class="blanks" aria-hidden="true">${'<i>?</i>'.repeat(count)}</div>
  </div>`;
