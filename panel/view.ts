import type { GroupFlow, Work } from '../src/types.ts'
import { askBox } from './asks.ts'
import { botCard } from './cards.ts'
import { isOpen, restRow } from './fold.ts'
import { heads } from './heads.ts'
import { everyone, type Layout, MORE, moving, type Solo, stuckIn } from './layout.ts'
import { outsidePart } from './outside.ts'
import { pastRows } from './past.ts'
import { relatedTo } from './related.ts'
import type { State } from './state.ts'
import { stillPart, stopsIn } from './still.ts'
import { icon } from './icons.ts'
import { esc } from './text.ts'
import { tone } from './tones.ts'
import { t } from './words.ts'
import { worksPart } from './works.ts'

/** 화면에 놓을 그룹 하나와 그 제목, 자리. */
export type Shown = { group: GroupFlow; title: string; layout: Layout }
export const summary = (groups: readonly GroupFlow[]): { bots: number; run: number; needs: number; unread: number } => {
  const bots = groups.flatMap(everyone)
  return { bots: bots.filter((bot) => bot.work.some(moving)).length, run: bots.flatMap((bot) => bot.work).filter(moving).length, needs: bots.flatMap((bot) => [...bot.asks, ...stuckIn(bot)]).length, unread: groups.flatMap((group) => group.unread).length }
}

/** 그룹 하나의 타임라인. 위는 내가 무엇을 시켰고 언제 누구에게서 갈라졌는지, 「지금」 아래는 실행 중인 봇과 지금 하는 일이다. */
const timeline = (group: GroupFlow, layout: Layout, state: State, now: number) => {
  const { lanes, alone, folded, outside, compact, rows, rowOf } = layout, picked = relatedTo(group, state.open), busy = lanes.filter((lane) => lane.jobs.length && lane.id !== MORE) // 카드는 위의 얼굴과 같은 순서로 놓인다
  const inBubble = ({ id, asked }: Work) => asked?.kind === 'direct' && rows.some(({ events }) => events.some((event) => event.type === 'told' && event.chat === id && event.text === asked.text))
  // 줄이 없는 봇은 나머지 줄 아래에 놓인다. 접혀 있어도 그 봇의 일을 누른 동안에는 그 카드만 나온다.
  const all = state.more.includes(group.id), others = all ? folded : folded.filter((item) => isOpen(item, state)), card = (item: Solo, order: number, linked: boolean) => botCard(item, tone(item.id), compact, state, now, linked ? (work) => inBubble(work) || (!work.asked && rowOf.has(work.id)) : () => false, picked, order)
  const stops = stopsIn(group, now), limits = new Map(stops.flatMap(({ bot, limit }) => (limit ? [[bot.id, limit] as const] : [])))
  return `${heads(group.id, layout, limits, state, now)}
    <svg class="under" aria-hidden="true" data-key="under" data-keep></svg><div class="flows" aria-hidden="true" data-key="flows" data-keep></div><svg class="wires" aria-hidden="true" data-key="wires" data-keep></svg>
    ${pastRows(layout, group, state, !!picked, now)}
    ${lanes.length ? `<p class="now-line" data-key="now-line"><b>${t.now}</b></p>` : ''}
    ${busy.map((lane, i) => card(lane, i, true)).join('')}
    ${alone.map((lane, i) => card(lane, busy.length + i, false)).join('')}
    ${folded.length ? restRow(group.id, layout, all, busy.length + alone.length) : ''}${others.map((item) => card(item, 0, item.joined)).join('')}${all && folded.length ? `<button class="more end" data-key="more-end" data-more="${esc(group.id)}" aria-expanded="true">${t.less}${icon('chevron', 'chev')}</button>` : ''}
    ${outsidePart(group, outside, (item, i) => card(item, busy.length + alone.length + i, false), state, now)}
    ${stillPart(group, stops, state, now)}`
}
const headingOf = (group: GroupFlow, title: string, folded: boolean, now: number) => {
  const { bots, run, needs, unread } = summary([group]), stops = stopsIn(group, now).length, quiet = !unread ? (stops ? t.stopped(stops) : !needs ? t.allIdle : folded ? '' : t.needs(needs)) : group.bots.length ? t.someUnread(unread) : t.allUnread
  return `<h2 data-key="title"${folded && needs ? ` data-asking="${esc(group.id)}"` : ''}><button data-fold="${esc(group.id)}" aria-expanded="${!folded}"><span class="group-name" dir="auto">${esc(title)}</span><span class="group-now">${run ? t.groupNow(bots, run) : quiet}${folded && needs ? `<b>${t.needs(needs)}</b>` : ''}</span>${icon('chevron', 'chev')}</button></h2>`
}
/** 봇마다 쉬기만 하면 화면이 거의 비므로, 여기에 무엇이 나오는지 적는다. */
const resting = (group: GroupFlow, now: number) => { const { run, needs, unread } = summary([group]); return !run && !needs && !unread && !stopsIn(group, now).length }
/** 그룹마다 타임라인 하나씩 위아래로 놓는다. 그룹이 하나뿐이면 제목이 없다. */
export const flowView = (groups: readonly Shown[], state: State, now: number): string => `${groups.map(({ group, title, layout }) => {
  const several = groups.length > 1, folded = several && state.folded.includes(group.id)
  return `<section class="group" data-key="group-${esc(group.id)}">${several ? headingOf(group, title, folded, now) : ''}${folded ? '' : `<div class="inside fade" data-key="inside">${askBox(group, state, now)}${state.view === 'work' ? `<div class="works" data-key="works">${worksPart(group, state, now)}</div>` : `<div class="timeline" data-key="flow" data-flow="${esc(group.id)}" style="--text:${layout.text}px">${timeline(group, layout, state, now)}</div>`}</div>`}</section>`
}).join('')}${groups.length && !state.data?.off.length && groups.every(({ group }) => resting(group, now)) ? `<p class="hint fade" data-key="hint">${t.quietHint}</p>` : ''}`
