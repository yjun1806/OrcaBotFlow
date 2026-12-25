import type { BotFlow, GroupFlow, Wait, Work } from '../src/types.ts'
import { avatar, hostName, isKnown, isPaused, nameOf, whereOf } from './bots.ts'
import { stillRow } from './cards.ts'
import { icon, type Icon } from './icons.ts'
import { isLimited, limitedBy, limitText, soonest } from './limits.ts'
import { blocked, everyone, moving, stuckIn } from './layout.ts'
import type { State } from './state.ts'
import { talkTo } from './story.ts'
import { clock, duration, esc, heldFor, moment } from './text.ts'
import { t } from './words.ts'

const DAY = 86_400_000, NAMED = 12, ROWS = 3 // 쉬는 봇이 이보다 많으면 얼굴만 늘어놓는다. 먼저 보이는 멈춘 봇의 수. 나머지는 눌러서 펼친다

/** 움직이는 일이 없는 봇이 멈춘 이유. 사용 한도에 걸렸으면 언제 풀리는지를(limit), 봇이 적어 둔 것이 있으면 그 말을 그대로, 없으면 남은 작업의 상태를 쓴다. 기다리는 것이 없으면 쉬는 봇이다. */
type Stop = { bot: BotFlow; text: string; at: number | null; rest: readonly Work[]; limit?: string }
const stopOf = (bot: BotFlow, now: number): Stop | null => {
  const rest = bot.work.filter((work) => !moving(work) && !blocked(work)), gone = rest.filter((work) => work.doing?.kind === 'gone'), [wait] = bot.waits, limited = limitedBy(bot)
  if (bot.work.some(moving)) return null
  if (limited) { const limit = limitText(limited.limit, now); return { bot, limit, text: limited.jobs ? `${limit} · ${t.jobs(limited.jobs)}` : limit, at: limited.since, rest } }
  if (wait) return { bot, text: wait.text, at: wait.at, rest }
  return rest.length ? { bot, text: gone.length === rest.length ? t.goneJobs(rest.length) : t.idleJobs(rest.length - gone.length), at: Math.max(0, ...rest.map((work) => work.doing?.since ?? 0)) || null, rest } : null
}
export const stopsOf = (bots: readonly BotFlow[], now: number): Stop[] => bots.flatMap((bot) => stopOf(bot, now) ?? []).sort((a, b) => (b.at ?? 0) - (a.at ?? 0))
export const stopsIn = (group: GroupFlow, now: number): Stop[] => stopsOf(group.bots, now)

const heldTime = (at: number | null, now: number, name = '') => (at ? `<time data-held="${at}" class="${name}">${heldFor(now - at)}</time>` : '')
const waitLine = ({ id, title, text, at, wakes }: Wait, now: number) => `<li data-key="wait-${esc(id)}"><i class="mark">${icon('clock')}</i><p class="row wide"><span><span class="label">${esc(title)}</span> ${heldTime(at, now, 'ago')}</span><span>${esc(text)}${wakes ? ` <span class="ago">${t.wakes(moment(wakes, now))}</span>` : ''}</span></p></li>`
/** 펼친 이유. 기다리는 일을 새것부터 몇 건 적고, 멈춘 작업이 있으면 이어서 놓는다. */
const whyOf = ({ bot: { id, waits, held }, rest }: Stop, state: State, now: number) => `<div class="story fade" data-key="why">
  ${waits.length ? `<ol data-key="waits">${waits.map((wait) => waitLine(wait, now)).join('')}</ol>` : ''}${held > waits.length ? `<p class="beyond" data-key="beyond">${t.moreHeld(held - waits.length)}</p>` : ''}
  ${rest.length ? `<div class="rows" data-key="rest">${rest.map((work) => stillRow(work, null, id, state, now)).join('')}</div>` : ''}
  <p class="tools" data-key="tools"><button class="chip" data-key="talk" ${talkTo(state, id)}>${icon('chat')}${esc(t.openChat(nameOf(id)))}</button><button class="shut" data-why="${esc(id)}">${t.less}${icon('chevron', 'up')}</button></p></div>`
export const stopRow = (stop: Stop, state: State, now: number) => {
  const { bot: { id }, at, limit } = stop, open = state.why === id, text = isPaused(id) ? `${t.pausedBot} · ${stop.text}` : stop.text
  return `<article class="stop fade" data-key="stop-${esc(id)}"><button data-why="${esc(id)}" aria-expanded="${open}" title="${open ? '' : esc(text)}"><span class="name">${avatar(id, { size: 'tiny' })}<span class="title">${esc(nameOf(id))}</span>${heldTime(at, now)}</span>${open && !limit ? '' : `<span class="act" data-key="act">${limit ? icon('gauge') : ''}<span class="said">${esc(text)}</span></span>`}</button>${open ? whyOf(stop, state, now) : ''}</article>`
}
/** 같은 때에 풀리는 봇은 한 줄에 모은다. 계정 하나를 여러 봇이 함께 쓰면 한꺼번에 걸린다. 얼굴을 누르면 그 봇의 남은 일이 아래에 펼쳐진다. */
const limitRow = (stops: readonly Stop[], state: State, now: number) => {
  const open = stops.find(({ bot }) => bot.id === state.why), since = Math.min(...stops.map(({ at }) => at ?? Infinity)), [first] = stops
  return `<article class="stop many fade" data-key="limit-${esc(first?.limit)}"><p class="name">${icon('gauge')}<span class="title">${esc(first?.limit)}</span>${heldTime(Number.isFinite(since) ? since : null, now)}</p>
    <p class="faces">${stops.map(({ bot: { id }, text }) => `<button class="face pop" data-key="why-${esc(id)}" data-why="${esc(id)}" aria-expanded="${open?.bot.id === id}" title="${esc(`${nameOf(id)}: ${text}`)}">${avatar(id, { size: 'tiny' })}<span>${esc(nameOf(id))}</span></button>`).join('')}</p>${open ? whyOf(open, state, now) : ''}</article>`
}
/** 멈춘 봇마다 무엇을 기다리는지 한 줄. 방금 멈춘 봇이 위에 놓인다. */
const stopPart = (group: GroupFlow, stops: readonly Stop[], state: State, now: number) => {
  if (!stops.length) return ''
  const open = state.stops.includes(group.id), order = group.bots.map(({ id }) => id), sets = [...Map.groupBy(stops, ({ bot, limit }) => limit ?? `bot ${bot.id}`).values()], rows = sets.map((set) => (set[1] ? limitRow(set.toSorted((a, b) => order.indexOf(a.bot.id) - order.indexOf(b.bot.id)), state, now) : set.map((stop) => stopRow(stop, state, now)).join('')))
  const more = rows.length > ROWS ? `${open ? `<div class="extra fade" data-key="stops-extra">${rows.slice(ROWS).join('')}</div>` : ''}<button class="more" data-key="stops-more" data-stops="${esc(group.id)}" aria-expanded="${open}">${open ? t.less : t.moreBots(sets.slice(ROWS).flat().length)}${icon('chevron', 'chev')}</button>` : ''
  return `<section class="stops fade" data-key="stops"><h3 class="label">${icon('halt')}${t.stopped(stops.length)}</h3>${rows.slice(0, ROWS).join('')}${more}</section>`
}

/** 쉬는 봇. 맡긴 일이 도는 봇을 앞에 두고, 그 수나 하루 안의 예약을 얼굴 옆에 적는다. 그룹에 도는 일이 하나도 없으면 자리가 넉넉하므로 이름도 적는다. */
const idleRow = (group: GroupFlow, stopped: ReadonlySet<string>, state: State, now: number) => {
  const works = everyone(group).flatMap((bot) => bot.work).filter(moving), given = (id: string) => works.filter((work) => work.by?.from === id).length
  const resting = !works.length && group.bots.length <= NAMED, note = ({ id, next }: BotFlow) => (given(id) ? t.gave(given(id)) : isPaused(id) ? t.pausedBot.toLowerCase() : next && next.at > now && next.at - now < DAY ? t.planAt(clock(next.at)) : '')
  const hint = ({ id, seen, next }: BotFlow) => { const where = whereOf(id); return [nameOf(id), where == null ? '' : hostName(where), isPaused(id) ? t.pausedBot.toLowerCase() : '', seen ? t.lastSeen(duration(now - seen)) : '', next ? t.nextPlan(next.title) : ''].filter(Boolean).join(', ') }
  const free = group.bots.filter((bot) => !bot.work.length && !stopped.has(bot.id)), sorted = [...free.filter((bot) => given(bot.id)), ...free.filter((bot) => !given(bot.id))]
  return sorted.length ? `<p class="idle fade" data-key="idle"><span class="label">${icon('moon')}${t.idle}</span><span class="faces">${sorted.map((bot) => `<button class="face pop" data-key="idle-${esc(bot.id)}" ${talkTo(state, bot.id)} aria-label="${esc(t.openChat(nameOf(bot.id)))}" title="${esc(hint(bot))}">${avatar(bot.id, { size: 'tiny' })}${note(bot) || resting ? `<span>${[esc(nameOf(bot.id)), note(bot)].filter(Boolean).join(', ')}</span>` : ''}</button>`).join('')}</span></p>` : ''
}
/** 컴퓨터에 연결하지 못해 무엇을 하는지 모르는 봇. 쉬는 봇과 섞지 않는다. 이름을 모르는 봇은 수만 적는다. */
const unreadRow = ({ unread }: GroupFlow, state: State) => {
  const known = unread.filter(isKnown), rest = unread.length - known.length
  return unread.length ? `<p class="idle unread fade" data-key="unread"><span class="label">${icon('cut')}${t.unread}</span><span class="faces">${known.map((id) => `<button class="face pop" data-key="unread-${esc(id)}" ${talkTo(state, id)} aria-label="${esc(t.openChat(nameOf(id)))}" title="${esc(nameOf(id))}">${avatar(id, { size: 'tiny' })}</button>`).join('')}${rest ? `<span class="count">${t.bots(rest)}</span>` : ''}</span></p>` : ''
}
type Rest = { bot: string; work: Work }
const rowsOf = (items: readonly Rest[], state: State, now: number) => items.map(({ work, bot }) => stillRow(work, bot, bot, state, now)).join('')
/** 접어 둔 작업 한 줄. 누르면 아래에 펼쳐진다. */
const foldRow = (id: string, items: readonly Rest[], { name, text }: { name: Icon; text: string }, state: State, now: number) => {
  const open = state.waiting.includes(id), faces = [...new Set(items.map(({ bot }) => bot))].map((bot) => avatar(bot, { size: 'tiny', named: true })).join('')
  return `<button class="fold ${name === 'gauge' ? 'wide' : ''}" data-key="fold-${name}" data-waiting="${esc(id)}" aria-expanded="${open}"><span class="label">${icon(name)}${esc(text)}</span><span class="faces">${faces}${icon('chevron', 'chev')}</span></button>${open ? `<div class="rows fade" data-key="waiting-${name}">${rowsOf(items, state, now)}</div>` : ''}`
}
/** 움직이지 않는 것. 막힌 작업은 펼쳐 두고, 멈춘 봇에는 이유를 적고, 쉬는 봇은 얼굴만 늘어놓는다. 다른 일을 하는 봇의 멈춘 작업은 접어 둔다. */
export const stillPart = (group: GroupFlow, stops: readonly Stop[], state: State, now: number): string => {
  const stopped = new Set(stops.map(({ bot }) => bot.id)), rest = group.bots.flatMap((bot) => bot.work.filter((work) => !moving(work)).map((work) => ({ bot: bot.id, work })))
  const stuck = group.bots.flatMap((bot) => stuckIn(bot).map((work) => ({ bot: bot.id, work }))), waiting = rest.filter(({ bot, work }) => !blocked(work) && !stopped.has(bot))
  // 한도에 걸린 작업은 언제 풀리는지가 접힌 줄에도 보이도록 따로 모은다.
  const limited = waiting.filter(({ work }) => isLimited(work)), others = waiting.filter(({ work }) => !isLimited(work)), first = soonest(limited.map(({ work }) => work))
  const folds = `${limited.length ? foldRow(`${group.id} limit`, limited, { name: 'gauge', text: limitText(first?.doing?.limit, now, t.limited(limited.length)) }, state, now) : ''}${others.length ? foldRow(group.id, others, { name: 'clock', text: t.waiting(others.length) }, state, now) : ''}`
  const parts = `${rowsOf(stuck, state, now)}${stopPart(group, stops, state, now)}${folds}${unreadRow(group, state)}${idleRow(group, stopped, state, now)}`
  return parts ? `<footer data-key="still">${parts}</footer>` : ''
}
