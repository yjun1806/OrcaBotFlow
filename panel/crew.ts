import type { Helper, Work } from '../src/types.ts'
import { DOING, icon } from './icons.ts'
import { elapsed, esc, measured } from './text.ts'
import { t } from './words.ts'

const ROWS = 8 // 이보다 많으면 나머지는 수만 적는다

export const crewOf = (work: Pick<Work, 'helpers'>): readonly Helper[] => work.helpers ?? []
/** 접힌 작업에는 도는 하위 에이전트의 수만 붙인다. 제목이 잘리지 않게 아랫줄의 맨 앞에 둔다. */
export const crewMark = (work: Work): string => {
  const { length } = crewOf(work), [short, long] = t.crew(length)
  return length ? `<b class="crew-count pop" data-key="crew" title="${long}">${icon('fork')}${short}</b>` : ''
}
const rowOf = ({ id, title, doing: known, since }: Helper, now: number, doing = known && known in DOING ? known : null) =>
  `<p class="kid fade" role="listitem" data-key="kid-${esc(id)}">${icon(doing ? DOING[doing] : 'fork')}<span class="title" dir="auto" title="${esc(title)}">${esc(title) || t.untitled}</span><span class="do">${doing ? t.doing[doing][0] : ''}</span>${since ? `<span data-since="${since}">${measured(elapsed(now - since))}</span>` : ''}</p>`
/** 펼친 작업의 「지금」 아래에, 하위 에이전트마다 맡은 일과 지금 하는 동작, 시작한 뒤로 흐른 시간을 한 줄로 적는다. */
export const crewList = (work: Work, now: number): string => {
  const crew = crewOf(work), rest = crew.length - ROWS, [, label] = t.crew(crew.length)
  return crew.length ? `<div class="crew fade" role="list" aria-label="${label}" data-key="crew"><p class="doing" data-key="crew-head">${label}</p>${crew.slice(0, ROWS).map((kid) => rowOf(kid, now)).join('')}${rest > 0 ? `<p class="doing" data-key="crew-more">${t.crewMore(rest)}</p>` : ''}</div>` : ''
}
