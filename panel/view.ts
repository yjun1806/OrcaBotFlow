import type { BotFlow, GroupFlow, Work } from '../src/types.ts'
import { avatar, hostName, isKnown, nameOf, tone, whereOf } from './bots.ts'
import { askBox, botCard, stillRow } from './cards.ts'
import { blocked, type Layout, moving } from './layout.ts'
import { pastRows } from './past.ts'
import { relatedTo } from './related.ts'
import type { State } from './state.ts'
import { talkTo } from './story.ts'
import { icon } from './icons.ts'
import { clock, duration, esc } from './text.ts'
import { t } from './words.ts'

/** 화면에 놓을 그룹 하나와 그 제목, 자리. */
export type Shown = { group: GroupFlow; title: string; layout: Layout }
export const summary = (groups: readonly GroupFlow[]): { bots: number; run: number; needs: number; unread: number } => {
  const bots = groups.flatMap((group) => group.bots)
  return { bots: bots.filter((bot) => bot.work.some(moving)).length, run: bots.flatMap((bot) => bot.work).filter(moving).length, needs: bots.flatMap((bot) => bot.asks).length, unread: groups.flatMap((group) => group.unread).length }
}

/** 그래프의 머리. 얼굴만 놓이거나, 모든 이름이 한 줄에 들어가면 이름도 놓인다. */
const heads = ({ lanes, named, col }: Layout) => (lanes.length ? `<div class="heads ${named ? 'named' : ''}" data-key="heads" style="--col:${col}px">${lanes.map(({ id, x }) => `<span data-key="head-${esc(id)}" style="left:${x}px;width:${col}px" title="${esc(nameOf(id))}"${named ? '' : ` role="img" aria-label="${esc(nameOf(id))}"`}>${avatar(id, { size: col < 22 ? 'tiny' : '' })}${named ? `<b>${esc(nameOf(id))}</b>` : ''}</span>`).join('')}</div>` : '')

const DAY = 86_400_000
/** 쉬는 봇. 맡긴 일이 도는 봇을 앞에 두고, 그 수나 하루 안의 예약을 얼굴 옆에 적는다. */
const idleRow = (group: GroupFlow, state: State, now: number) => {
  const works = group.bots.flatMap((bot) => bot.work).filter(moving), given = (id: string) => works.filter((work) => work.by?.from === id).length
  const note = ({ id, next }: BotFlow) => (given(id) ? t.gave(given(id)) : next && next.at > now && next.at - now < DAY ? t.planAt(clock(next.at)) : '')
  const hint = ({ id, seen, next }: BotFlow) => { const where = whereOf(id); return [nameOf(id), where == null ? '' : hostName(where), seen ? t.lastSeen(duration(now - seen)) : '', next ? t.nextPlan(next.title) : ''].filter(Boolean).join(', ') }
  const free = group.bots.filter((bot) => !bot.work.length), sorted = [...free.filter((bot) => given(bot.id)), ...free.filter((bot) => !given(bot.id))]
  return sorted.length ? `<p class="idle" data-key="idle"><span class="label">${icon('moon')}${t.idle}</span><span class="faces">${sorted.map((bot) => `<button class="face" data-key="idle-${esc(bot.id)}" ${talkTo(state, bot.id)} aria-label="${esc(t.openChat(nameOf(bot.id)))}" title="${esc(hint(bot))}">${avatar(bot.id, { size: 'tiny' })}${note(bot) ? `<span>${esc(nameOf(bot.id))}, ${note(bot)}</span>` : ''}</button>`).join('')}</span></p>` : ''
}
/** 컴퓨터에 연결하지 못해 무엇을 하는지 모르는 봇. 쉬는 봇과 섞지 않는다. 이름을 모르는 봇은 수만 적는다. */
const unreadRow = ({ unread }: GroupFlow, state: State) => {
  const known = unread.filter(isKnown), rest = unread.length - known.length
  return unread.length ? `<p class="idle unread" data-key="unread"><span class="label">${icon('cut')}${t.unread}</span><span class="faces">${known.map((id) => `<button class="face" data-key="unread-${esc(id)}" ${talkTo(state, id)} aria-label="${esc(t.openChat(nameOf(id)))}" title="${esc(nameOf(id))}">${avatar(id, { size: 'tiny' })}</button>`).join('')}${rest ? `<span class="count">${t.bots(rest)}</span>` : ''}</span></p>` : ''
}
/** 움직이지 않는 것. 막힌 작업은 펼쳐 두고, 기다리는 작업은 접어 두고, 쉬는 봇은 얼굴만 늘어놓는다. */
const stillPart = (group: GroupFlow, state: State, now: number) => {
  const rest = group.bots.flatMap((bot) => bot.work.filter((work) => !moving(work)).map((work) => ({ bot: bot.id, work }))), stuck = rest.filter(({ work }) => blocked(work)), waiting = rest.filter(({ work }) => !blocked(work)), open = state.waiting.includes(group.id), idle = idleRow(group, state, now), unread = unreadRow(group, state)
  const rows = (items: typeof rest) => items.map(({ work, bot }) => stillRow(work, bot, state, now)).join('')
  const fold = waiting.length ? `<button class="fold" data-key="fold" data-waiting="${esc(group.id)}" aria-expanded="${open}"><span class="label">${icon('clock')}${t.waiting(waiting.length)}</span><span class="faces">${[...new Set(waiting.map(({ bot }) => bot))].map((id) => avatar(id, { size: 'tiny', named: true })).join('')}${icon('chevron', 'chev')}</span></button>${open ? `<div class="rows fade" data-key="waiting">${rows(waiting)}</div>` : ''}` : ''
  return rest.length || idle || unread ? `<footer data-key="still">${rows(stuck)}${fold}${unread}${idle}</footer>` : ''
}

/** 그룹 하나의 타임라인. 위는 내가 무엇을 시켰고 언제 누구에게서 갈라졌는지, 「지금」 아래는 실행 중인 봇과 지금 하는 일이다. */
const timeline = (group: GroupFlow, layout: Layout, state: State, now: number) => {
  const { lanes, alone, rows, rowOf, turn } = layout, picked = relatedTo(group, state.open), busy = lanes.filter((lane) => lane.jobs.length).reverse() // 줄이 서로 엇갈리지 않도록 오른쪽 줄의 봇부터 놓는다
  const inBubble = ({ id, asked }: Work) => asked?.kind === 'direct' && rows.some(({ events: [first] }) => first.type === 'told' && first.chat === id && first.text === asked.text)
  return `${heads(layout)}
    <svg class="under" aria-hidden="true" data-key="under" data-keep></svg><div class="flows" aria-hidden="true" data-key="flows" data-keep></div><svg class="wires" aria-hidden="true" data-key="wires" data-keep></svg>
    ${pastRows(layout, state, !!picked)}
    ${lanes.length ? `<p class="now-line" data-key="now-line" style="margin-bottom:${turn}px"><b>${t.now}</b></p>` : ''}
    ${busy.map((lane) => botCard(lane, tone(lane.id), state, now, (work) => inBubble(work) || (!work.asked && rowOf.has(work.id)), picked)).join('')}
    ${alone.map((lane) => botCard(lane, 'var(--pass)', state, now, () => false, picked)).join('')}
    ${stillPart(group, state, now)}`
}
const headingOf = (group: GroupFlow, title: string, folded: boolean) => {
  const { bots, run, needs, unread } = summary([group]), quiet = !unread ? t.allIdle : group.bots.length ? t.someUnread(unread) : t.allUnread
  return `<h2 data-key="title"><button data-fold="${esc(group.id)}" aria-expanded="${!folded}"><span class="group-name">${esc(title)}</span><span class="group-now">${run ? t.groupNow(bots, run) : quiet}${folded && needs ? `<b>${t.needs(needs)}</b>` : ''}</span>${icon('chevron', 'chev')}</button></h2>`
}
/** 그룹마다 타임라인 하나씩 위아래로 놓는다. 그룹이 하나뿐이면 제목이 없다. */
export const flowView = (groups: readonly Shown[], state: State, now: number): string => groups.map(({ group, title, layout }) => {
  const several = groups.length > 1, folded = several && state.folded.includes(group.id)
  return `<section class="group" data-key="group-${esc(group.id)}">${several ? headingOf(group, title, folded) : ''}${folded ? '' : `<div class="inside fade" data-key="inside">${askBox(group, state, now)}<div class="timeline" data-key="flow" data-flow="${esc(group.id)}" style="--text:${layout.text}px">${timeline(group, layout, state, now)}</div></div>`}</section>`
}).join('')
