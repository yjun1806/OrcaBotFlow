import type { GroupFlow, Work } from '../src/types.ts'
import { askBox } from './asks.ts'
import { botCard } from './cards.ts'
import { heads } from './heads.ts'
import { type Layout, moving } from './layout.ts'
import { pastRows } from './past.ts'
import { relatedTo } from './related.ts'
import type { State } from './state.ts'
import { stillPart, stopsIn } from './still.ts'
import { icon } from './icons.ts'
import { esc } from './text.ts'
import { tone } from './tones.ts'
import { t } from './words.ts'

/** 화면에 놓을 그룹 하나와 그 제목, 자리. */
export type Shown = { group: GroupFlow; title: string; layout: Layout }
export const summary = (groups: readonly GroupFlow[]): { bots: number; run: number; needs: number; unread: number } => {
  const bots = groups.flatMap((group) => group.bots)
  return { bots: bots.filter((bot) => bot.work.some(moving)).length, run: bots.flatMap((bot) => bot.work).filter(moving).length, needs: bots.flatMap((bot) => bot.asks).length, unread: groups.flatMap((group) => group.unread).length }
}

/** 그룹 하나의 타임라인. 위는 내가 무엇을 시켰고 언제 누구에게서 갈라졌는지, 「지금」 아래는 실행 중인 봇과 지금 하는 일이다. */
const timeline = (group: GroupFlow, layout: Layout, state: State, now: number) => {
  const { lanes, alone, rows, rowOf } = layout, picked = relatedTo(group, state.open), busy = lanes.filter((lane) => lane.jobs.length) // 카드는 위의 얼굴과 같은 순서로 놓인다
  const inBubble = ({ id, asked }: Work) => asked?.kind === 'direct' && rows.some(({ events }) => events.some((event) => event.type === 'told' && event.chat === id && event.text === asked.text))
  return `${heads(layout, state, now)}
    <svg class="under" aria-hidden="true" data-key="under" data-keep></svg><div class="flows" aria-hidden="true" data-key="flows" data-keep></div><svg class="wires" aria-hidden="true" data-key="wires" data-keep></svg>
    ${pastRows(layout, group, state, !!picked)}
    ${lanes.length ? `<p class="now-line" data-key="now-line"><b>${t.now}</b></p>` : ''}
    ${busy.map((lane, i) => botCard(lane, tone(lane.id), state, now, (work) => inBubble(work) || (!work.asked && rowOf.has(work.id)), picked, i)).join('')}
    ${alone.map((lane, i) => botCard(lane, tone(lane.id), state, now, () => false, picked, busy.length + i)).join('')}
    ${stillPart(group, state, now)}`
}
const headingOf = (group: GroupFlow, title: string, folded: boolean) => {
  const { bots, run, needs, unread } = summary([group]), stops = stopsIn(group).length, quiet = !unread ? (stops ? t.stopped(stops) : t.allIdle) : group.bots.length ? t.someUnread(unread) : t.allUnread
  return `<h2 data-key="title"${folded && needs ? ` data-asking="${esc(group.id)}"` : ''}><button data-fold="${esc(group.id)}" aria-expanded="${!folded}"><span class="group-name">${esc(title)}</span><span class="group-now">${run ? t.groupNow(bots, run) : quiet}${folded && needs ? `<b>${t.needs(needs)}</b>` : ''}</span>${icon('chevron', 'chev')}</button></h2>`
}
/** 그룹마다 타임라인 하나씩 위아래로 놓는다. 그룹이 하나뿐이면 제목이 없다. */
export const flowView = (groups: readonly Shown[], state: State, now: number): string => groups.map(({ group, title, layout }) => {
  const several = groups.length > 1, folded = several && state.folded.includes(group.id)
  return `<section class="group" data-key="group-${esc(group.id)}">${several ? headingOf(group, title, folded) : ''}${folded ? '' : `<div class="inside fade" data-key="inside">${askBox(group, state, now)}<div class="timeline" data-key="flow" data-flow="${esc(group.id)}" style="--text:${layout.text}px">${timeline(group, layout, state, now)}</div></div>`}</section>`
}).join('')
