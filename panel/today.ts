import type { Finished, GroupFlow, ItemState, Moved } from '../src/types.ts'
import { avatar, nameOf } from './bots.ts'
import { icon } from './icons.ts'
import type { State } from './state.ts'
import { ORDER, stateDot, stateMark } from './states.ts'
import { clock, esc } from './text.ts'
import { t } from './words.ts'

// 업무별 보기의 맨 위: 오늘 이 그룹에서 움직인 할 일. 막대 하나가 한 시간이고 상태마다 나눠 쌓는다. 손을 대면 그 시간의 것이 나오고, 누르면 무엇이 끝났는지 펼쳐진다.
const FACES = 7, ROWS = 8, WHO = 5 // 한 줄에 다 들어가는 얼굴, 펼쳤을 때 먼저 보이는 일, 설명 한 줄에 나오는 얼굴
const FULL = 5 // 한 시간에 이만큼 움직이면 막대가 가장 높다. 더 많은 시간이 있으면 그 시간에 맞춘다
const MARKS = [0, 6, 12, 18], NEAR = 0.25 // 시각을 적는 자리. 「지금」까지 폭의 이만큼이 남지 않으면 좁은 패널에서 겹치므로 적지 않는다

const sum = (cells: readonly Moved[]) => cells.reduce((all, { count }) => all + count, 0)
const byState = (cells: readonly Moved[]) => ORDER.flatMap((state) => { const own = cells.filter((cell) => cell.state === state); return own.length ? [{ state, own, count: sum(own) }] : [] })
const byBot = (cells: readonly Moved[]) => [...Map.groupBy(cells, ({ bot }) => bot)].map(([id, own]) => ({ id, own, count: sum(own) })).sort((a, b) => b.count - a.count)

/** 손을 대면 나오는 설명. place는 폭에서 놓인 자리로, 0이 왼쪽 끝이고 1이 오른쪽 끝이다. */
const tip = (place: number, title: string, cells: readonly Moved[], aside = '', faces = true) => {
  const who = (own: readonly Moved[]) => { const bots = byBot(own), shown = bots.slice(0, WHO); return `<span class="shares">${shown.map(({ id, count }) => `<span class="share">${avatar(id, { size: 'tiny' })}${bots.length > 1 ? count : ''}</span>`).join('')}${bots.length > WHO ? `<span class="share">+${bots.length - WHO}</span>` : ''}</span>` }
  return `<span class="readout" style="--p:${place.toFixed(3)}" aria-hidden="true"><b dir="auto">${esc(title)}</b>${byState(cells).map(({ state, own, count }) => `<span>${stateMark(state)}<b>${count}</b>${faces ? who(own) : ''}</span>`).join('')}${aside && `<span class="aside">${aside}</span>`}</span>`
}
/** 0시부터 지금까지의 칸 수. 다른 컴퓨터의 시계가 빨라 다음 시간의 것으로 적힌 일도 빠뜨리지 않는다. */
const slotsOf = (moved: readonly Moved[], hour: number) => Math.max(hour, ...moved.map((cell) => cell.hour)) + 1
/** 어제부터 이어서 하는 것은 0시의 막대에 쌓고, 그렇다고 적는다. */
const chart = (moved: readonly Moved[], slots: number) => {
  const hours = Array.from({ length: slots }, (_, hour) => moved.filter((cell) => Math.max(0, cell.hour) === hour)), most = Math.max(FULL, ...hours.map(sum))
  const slot = (cells: readonly Moved[], hour: number) => {
    const all = sum(cells), older = sum(cells.filter((cell) => cell.hour < 0))
    return all ? `<i class="some" data-key="hour-${hour}"><span class="bar" style="--n:${(all / most).toFixed(3)}">${byState(cells).map(({ state, count }) => `<u class="st-${state}" data-key="${state}" style="--of:${count}"></u>`).join('')}</span>${tip((hour + 0.5) / slots, older === all ? t.sinceBefore : t.atHour(hour), cells, older && older < all ? t.carried(older) : '')}</i>` : `<i data-key="hour-${hour}"></i>`
  }
  return `<span class="hours" data-key="hours">${hours.map(slot).join('')}</span>`
}
const axis = (slots: number) => `<span class="axis" data-key="axis" style="--slots:${slots}">${MARKS.filter((mark) => mark < slots - 1 && (slots - mark) / slots >= NEAR).map((mark) => `<span data-key="mark-${mark}" style="--at:${mark}">${t.atHour(mark)}</span>`).join('')}<b data-key="now">${t.now}</b></span>`
const row = ({ id, bot, title, at }: Finished) => `<p class="ended-row fade" data-key="ended-${esc(id)}">${avatar(bot, { size: 'tiny', named: true })}<span class="title" dir="auto" title="${esc(title)}">${esc(title) || t.untitled}</span><time>${clock(at)}</time></p>`

export const todayPart = ({ id, today }: Pick<GroupFlow, 'id' | 'today'>, state: State, now: number): string => {
  if (!today) return ''
  const { moved, latest } = today, slots = slotsOf(moved, new Date(now).getHours()), key = `today:${id}`, rest = `ended:${id}`, open = state.more.includes(key), whole = state.more.includes(rest), [before, count, after] = t.movedToday(sum(moved))
  const states = byState(moved), bots = byBot(moved), faces = bots.length > FACES ? bots.slice(0, FACES - 1) : bots, others = bots.length - faces.length, rows = whole ? latest : latest.slice(0, ROWS), hidden = latest.length - ROWS, ended = states.find((one) => one.state === 'done')?.count ?? 0
  const named = (name: ItemState, n: number) => `${t.states[name]} ${n}`, label = [`${before}${count}${after}`, ...states.map((one) => named(one.state, one.count)), ...bots.map((bot) => t.countOf(nameOf(bot.id), bot.count))].join(', ')
  return `<section class="today fade" data-key="today">${latest.length ? `<button class="day" data-more="${esc(key)}" aria-expanded="${open}" aria-label="${esc(label)}">` : `<div class="day" role="group" aria-label="${esc(label)}">`}<span class="day-head">${before}<b>${count}</b>${after}${latest.length ? icon('chevron', 'chev') : ''}</span><span class="states" data-key="states">${states.map((one) => `<span data-key="${one.state}">${stateDot(one.state)}${t.states[one.state]} <b>${one.count}</b></span>`).join('')}</span>${chart(moved, slots)}${axis(slots)}<span class="finishers" data-key="finishers">${faces.map((bot, i) => `<span data-key="by-${esc(bot.id)}">${avatar(bot.id)}${bot.count}${tip(i / (FACES - 1), nameOf(bot.id), bot.own, '', false)}</span>`).join('')}${others ? `<span data-key="others">${t.otherBots(others)}</span>` : ''}</span></${latest.length ? 'button' : 'div'}>
    ${open && latest.length ? `<div class="ended-list fade" data-key="ended"><h3 class="label" data-key="label">${stateMark('done')}</h3>${rows.map(row).join('')}${whole && ended > latest.length ? `<p class="beyond" data-key="beyond">${t.endedBefore(ended - latest.length)}</p>` : ''}${hidden > 0 ? `<button class="more" data-key="ended-more" data-more="${esc(rest)}" aria-expanded="${whole}">${whole ? t.less : t.moreEnded(hidden)}${icon('chevron', 'chev')}</button>` : ''}</div>` : ''}</section>`
}
