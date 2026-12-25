import type { Work } from '../src/types.ts'
import { giverMark } from './givers.ts'
import { DOING, icon, type Icon } from './icons.ts'
import { held, type Layout, MORE, type Solo } from './layout.ts'
import { botKey } from './related.ts'
import type { State } from './state.ts'
import { kindIn, labelOf, titleOf } from './story.ts'
import { esc } from './text.ts'
import { t } from './words.ts'

const MARKS = 4, KINDS = 4 // 한 줄로 접은 카드에 늘어놓는 상태의 수, 나머지 봇의 줄에 세어 적는 상태의 가짓수
const iconOf = (work: Work): Icon => (held(work) ? 'pause' : DOING[kindIn(work.doing)])

/** 봇이 많은 그룹에서 이 카드를 펼쳐 둘지. 카드나 위의 얼굴을 눌렀을 때와, 그래프에서 그 봇의 작업을 눌렀을 때 펼친다. */
export const isOpen = ({ id, jobs }: Solo, state: State): boolean => state.card === id || state.open === botKey(id) || jobs.some((work) => work.id === state.job)
/** 카드의 줄 전체를 누르는 자리. 값이 비어 있으면 닫는다. */
export const cover = (id: string, name: string, jobs: readonly Work[], open: boolean): string => {
  const label = esc(`${name}: ${jobs.map((work) => `${titleOf(work)} (${labelOf(work)[0]})`).join(', ')}`)
  return `<button class="cover" data-card="${open ? '' : esc(id)}" aria-expanded="${open}" aria-label="${label}" title="${open ? '' : label}"></button>`
}
/** 한 줄로 접은 카드. 마지막에 시작한 일을 준 봇과 제목, 하는 일마다 상태 아이콘 하나를 둔다. */
export const brief = (jobs: readonly Work[], bot: string): string => {
  const last = jobs.at(-1), shown = jobs.length > MARKS ? jobs.slice(1 - MARKS) : jobs, rest = jobs.length - shown.length
  return `${last ? giverMark(last, bot) : ''}<span class="brief" data-key="brief" dir="auto">${last ? esc(titleOf(last)) : ''}</span><span class="marks" data-key="marks">${rest ? `<small>+${rest}</small>` : ''}${shown.map((work) => `<i class="${held(work) ? 'held' : ''}" data-key="mark-${esc(work.id)}">${icon(iconOf(work))}</i>`).join('')}</span>`
}
/** 「+12」. 두 자리를 넘으면 얼굴 자리에 들어가지 않는다. */
export const plus = ({ folded, lanes }: Layout): string => `+${Math.min(99, folded.length || (lanes.at(-1)?.bots.length ?? 0))}`
/** 줄과 카드를 따로 두지 않은 봇을 모은 줄. 몇이 무엇을 하는지 상태마다 세어 적고, 누르면 그 봇들이 아래에 펼쳐진다. */
export const restRow = (group: string, layout: Layout, open: boolean, order: number): string => {
  const works = layout.folded.flatMap(({ jobs }) => jobs), label = t.groupNow(layout.folded.length, works.length)
  const tally = [...works.reduce((sum, work) => new Map([...sum, [iconOf(work), (sum.get(iconOf(work)) ?? 0) + 1]]), new Map<Icon, number>())].sort(([, a], [, b]) => b - a).slice(0, KINDS)
  return `<section class="bot slim lean others fade" data-key="bot-${MORE}" data-lane="${MORE}" style="--tone:var(--trunk);--i:${order}"><h3><button class="cover" data-more="${esc(group)}" aria-expanded="${open}" aria-label="${esc(label)}"></button><b class="avatar plus" aria-hidden="true">${plus(layout)}</b><span>${label}</span><span class="tally">${tally.map(([name, n]) => `<span>${icon(name)}${n}</span>`).join('')}</span>${icon('chevron', 'chev')}</h3></section>`
}
