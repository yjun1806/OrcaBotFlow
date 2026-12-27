import type { GroupFlow, ItemState, Moved, Turned } from '../src/types.ts'
import { dayOf } from '../src/util/day.ts'
import { avatar, nameOf } from './bots.ts'
import { icon } from './icons.ts'
import type { State } from './state.ts'
import { ORDER, stateDot, stateMark } from './states.ts'
import { clock, esc, past } from './text.ts'
import { t } from './words.ts'

// 업무별 보기의 맨 위: 오늘 이 그룹에서 움직인 할 일. 막대 하나가 한 시간이고 상태마다 나눠 쌓는다. 손을 대면 그 시간의 수가 나오고, 누르면 무엇을 했는지 펼쳐진다. 제목을 누르면 오늘 것이 모두 나온다.
const FACES = 7, ROWS = 8, WHO = 5 // 한 줄에 다 들어가는 얼굴, 펼쳤을 때 먼저 보이는 일, 설명 한 줄에 나오는 얼굴
const FULL = 5 // 한 시간에 이만큼 움직이면 막대가 가장 높다. 더 많은 시간이 있으면 그 시간에 맞춘다
const MARKS = [0, 6, 12, 18], NEAR = 0.25 // 시각을 적는 자리. 「지금」까지 폭의 이만큼이 남지 않으면 좁은 패널에서 겹치므로 적지 않는다

const sum = (cells: readonly Moved[]) => cells.reduce((all, { count }) => all + count, 0)
const byState = (cells: readonly Moved[]) => ORDER.flatMap((state) => { const own = cells.filter((cell) => cell.state === state); return own.length ? [{ state, own, count: sum(own) }] : [] })
const byBot = (cells: readonly Moved[]) => [...Map.groupBy(cells, ({ bot }) => bot)].map(([id, own]) => ({ id, own, count: sum(own) })).sort((a, b) => b.count - a.count)
const spell = (cells: readonly Moved[]) => byState(cells).map(({ state, count }) => `${t.states[state]} ${count}`)

/** 손을 대면 나오는 설명. place는 폭에서 놓인 자리로, 0이 왼쪽 끝이고 1이 오른쪽 끝이다. */
const tip = (place: number, title: string, cells: readonly Moved[], aside = '', faces = true) => {
  const who = (own: readonly Moved[]) => { const bots = byBot(own), shown = bots.slice(0, WHO); return `<span class="shares">${shown.map(({ id, count }) => `<span class="share">${avatar(id, { size: 'tiny' })}${bots.length > 1 ? count : ''}</span>`).join('')}${bots.length > WHO ? `<span class="share">+${bots.length - WHO}</span>` : ''}</span>` }
  return `<span class="readout" style="--p:${place.toFixed(3)}" aria-hidden="true"><b dir="auto">${esc(title)}</b>${byState(cells).map(({ state, own, count }) => `<span>${stateMark(state)}<b>${count}</b>${faces ? who(own) : ''}</span>`).join('')}${aside && `<span class="aside">${aside}</span>`}</span>`
}
/** 0시부터 지금까지의 칸 수. 다른 컴퓨터의 시계가 빨라 다음 시간의 것으로 적힌 일도 빠뜨리지 않는다. */
const slotsOf = (moved: readonly Moved[], hour: number) => Math.max(hour, ...moved.map((cell) => cell.hour)) + 1
/** 시간 하나. 어제부터 이어서 하는 것은 0시에 쌓고, 그렇다고 적는다. */
type Hour = { hour: number; key: string; cells: readonly Moved[]; count: number; older: number; title: string }
/** key에 날짜를 넣어, 어제 눌러 둔 시간이 오늘 같은 시간에 저절로 펼쳐지지 않게 한다. */
const hoursOf = (id: string, moved: readonly Moved[], now: number): Hour[] => Array.from({ length: slotsOf(moved, new Date(now).getHours()) }, (_, hour) => {
  const cells = moved.filter((cell) => Math.max(0, cell.hour) === hour), count = sum(cells), older = sum(cells.filter((cell) => cell.hour < 0))
  return { hour, key: `${id}:${new Date(now).getDate()}:${hour}`, cells, count, older, title: older && older === count ? t.sinceBefore : t.atHour(hour) }
})
const chart = (hours: readonly Hour[], picked: Hour | undefined) => {
  const most = Math.max(FULL, ...hours.map(({ count }) => count))
  const slot = ({ hour, key, cells, count, older, title }: Hour) => (count ? `<button class="some" data-key="hour-${hour}" data-hour="${esc(key)}" aria-expanded="${hour === picked?.hour}" aria-label="${esc([title, ...spell(cells)].join(', '))}"><span class="bar" style="--n:${(count / most).toFixed(3)}">${byState(cells).map((one) => `<u class="st-${one.state}" data-key="${one.state}" style="--of:${one.count}"></u>`).join('')}</span>${tip((hour + 0.5) / hours.length, title, cells, older && older < count ? t.carried(older) : '')}</button>` : `<i data-key="hour-${hour}"></i>`)
  return `<div class="hours" data-key="hours">${hours.map(slot).join('')}</div>`
}
const axis = (slots: number) => `<div class="axis" data-key="axis" style="--slots:${slots}" aria-hidden="true">${MARKS.filter((mark) => mark < slots - 1 && (slots - mark) / slots >= NEAR).map((mark) => `<span data-key="mark-${mark}" style="--at:${mark}">${t.atHour(mark)}</span>`).join('')}<b data-key="now">${t.now}</b></div>`

/** 끝난 일은 끝난 때를, 나머지는 언제부터 그런지를 적는다. */
const whenOf = ({ state, at }: Turned, now: number) => (at < dayOf(now) ? t.since(past(at, now)) : state === 'done' ? clock(at) : t.since(clock(at)))
const row = (item: Turned, now: number, brief: boolean) => `<li data-key="turned-${esc(item.id)}">${avatar(item.bot, { size: 'tiny', named: true })}<span class="title" dir="auto">${esc(item.title) || t.untitled}</span><time>${whenOf(item, now)}</time>${item.note ? `<p class="said" dir="auto"${brief ? ` title="${esc(item.note)}"` : ''}>${esc(item.note)}</p>` : ''}</li>`
/** 무엇을 했는지. 상태마다 모아 새것부터 적고, 끝난 일에는 봇이 끝내며 적은 말을 붙인다. shut은 접는 단추가 있어야 하는 시간의 것이다. */
const list = (items: readonly Turned[], cells: readonly Moved[], rest: string, state: State, now: number, shut: Hour | undefined) => {
  const whole = state.more.includes(rest), sorted = ORDER.flatMap((name) => items.filter((item) => item.state === name)), few = sorted.length <= ROWS + 1, shown = whole || few ? sorted : sorted.slice(0, ROWS), missing = sum(cells) - items.length
  const part = ({ state: name, count }: { state: ItemState; count: number }) => { const own = shown.filter((item) => item.state === name); return own.length ? `<h4 data-key="of-${name}">${stateMark(name)}<b>${count}</b></h4><ul data-key="list-${name}">${own.map((item) => row(item, now, !shut)).join('')}</ul>` : '' }
  return `<div class="turned fade" data-key="turned">${shut ? `<h3 data-key="title">${esc(shut.title)}<button class="shut" data-hour="${esc(shut.key)}">${t.less}${icon('chevron', 'up')}</button></h3>` : ''}${byState(cells).map(part).join('')}${missing > 0 && (whole || few) ? `<p class="beyond" data-key="beyond">${t.olderItems(missing)}</p>` : ''}${few ? '' : `<button class="more" data-key="turned-more" data-more="${esc(rest)}" aria-expanded="${whole}">${whole ? t.less : t.moreItems(sorted.length - ROWS)}${icon('chevron', 'chev')}</button>`}</div>`
}

export const todayPart = ({ id, today }: Pick<GroupFlow, 'id' | 'today'>, state: State, now: number): string => {
  if (!today) return ''
  const { moved, latest } = today, hours = hoursOf(id, moved, now), picked = hours.find(({ key, count }) => count && key === state.hour), all = !picked && state.more.includes(`today:${id}`), [before, count, after] = t.movedToday(sum(moved))
  const bots = byBot(moved), faces = bots.length > FACES ? bots.slice(0, FACES - 1) : bots, others = bots.length - faces.length, hourOf = ({ at }: Turned) => (at < dayOf(now) ? 0 : new Date(at).getHours())
  return `<section class="today fade" data-key="today"><button class="day" data-day="${esc(id)}" aria-expanded="${all}">${before}<b>${count}</b>${after}${icon('chevron', 'chev')}</button><p class="states" data-key="states">${byState(moved).map((one) => `<span data-key="${one.state}">${stateDot(one.state)}${t.states[one.state]} <b>${one.count}</b></span>`).join('')}</p>${chart(hours, picked)}${axis(hours.length)}<div class="finishers" data-key="finishers">${faces.map((bot, i) => `<span data-key="by-${esc(bot.id)}" role="img" aria-label="${esc([nameOf(bot.id), ...spell(bot.own)].join(', '))}">${avatar(bot.id)}${bot.count}${tip(i / (FACES - 1), nameOf(bot.id), bot.own, '', false)}</span>`).join('')}${others ? `<span data-key="others">${t.otherBots(others)}</span>` : ''}</div>
    ${picked ? list(latest.filter((item) => hourOf(item) === picked.hour), picked.cells, `hour:${picked.key}`, state, now, picked) : all ? list(latest, moved, `ended:${id}`, state, now, undefined) : ''}</section>`
}
