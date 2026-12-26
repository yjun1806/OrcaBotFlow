import type { Finished, GroupFlow } from '../src/types.ts'
import { avatar, nameOf } from './bots.ts'
import { icon } from './icons.ts'
import type { State } from './state.ts'
import { clock, esc } from './text.ts'
import { t } from './words.ts'

// 업무별 보기의 맨 위: 오늘 이 그룹이 끝낸 일. 막대 하나가 한 시간이고, 누르면 무엇이 끝났는지 펼쳐진다.
const FACES = 7, ROWS = 8 // 한 줄에 다 들어가는 얼굴, 펼쳤을 때 먼저 보이는 일
const FULL = 5 // 한 시간에 이만큼 끝나면 막대가 가장 높다. 더 많이 끝난 시간이 있으면 그 시간에 맞춘다
const MARKS = [0, 6, 12, 18], NEAR = 0.25 // 시각을 적는 자리. 「지금」까지 폭의 이만큼이 남지 않으면 좁은 패널에서 겹치므로 적지 않는다

/** 0시부터 지금까지의 칸 수. 다른 컴퓨터의 시계가 빨라 다음 시간에 끝났다고 적힌 일도 빠뜨리지 않는다. */
const slotsOf = (hours: readonly number[], hour: number) => Math.max(hour, hours.findLastIndex(Boolean)) + 1
const chart = (hours: readonly number[]) => {
  const most = Math.max(FULL, ...hours)
  return `<span class="hours" data-key="hours">${hours.map((n, i) => `<i class="${n ? 'some' : ''}" data-key="hour-${i}" style="--n:${(n / most).toFixed(3)}"${n ? ` title="${esc(t.endedAt(i, n))}"` : ''}></i>`).join('')}</span>`
}
const axis = (slots: number) => `<span class="axis" data-key="axis" style="--slots:${slots}">${MARKS.filter((mark) => mark < slots - 1 && (slots - mark) / slots >= NEAR).map((mark) => `<span data-key="mark-${mark}" style="--at:${mark}">${t.atHour(mark)}</span>`).join('')}<b data-key="now">${t.now}</b></span>`
const row = ({ id, bot, title, at }: Finished) => `<p class="ended-row fade" data-key="ended-${esc(id)}">${avatar(bot, { size: 'tiny', named: true })}<span class="title" dir="auto" title="${esc(title)}">${esc(title) || t.untitled}</span><time>${clock(at)}</time></p>`

export const todayPart = ({ id, today }: Pick<GroupFlow, 'id' | 'today'>, state: State, now: number): string => {
  if (!today) return ''
  const { hours, bots, latest } = today, all = bots.reduce((sum, bot) => sum + bot.count, 0), slots = slotsOf(hours, new Date(now).getHours()), key = `today:${id}`, rest = `ended:${id}`, open = state.more.includes(key), whole = state.more.includes(rest), [before, count, after] = t.endedToday(all)
  const faces = bots.length > FACES ? bots.slice(0, FACES - 1) : bots, others = bots.length - faces.length, rows = whole ? latest : latest.slice(0, ROWS), hidden = latest.length - ROWS
  const label = [`${before}${count}${after}`, ...bots.map((bot) => t.endedBy(nameOf(bot.id), bot.count))].join(', ')
  return `<section class="today fade" data-key="today"><button data-more="${esc(key)}" aria-expanded="${open}" aria-label="${esc(label)}"><span class="day-head">${before}<b>${count}</b>${after}${icon('chevron', 'chev')}</span>${chart(hours.slice(0, slots))}${axis(slots)}<span class="finishers" data-key="finishers">${faces.map((bot) => `<span data-key="by-${esc(bot.id)}" title="${esc(t.endedBy(nameOf(bot.id), bot.count))}">${avatar(bot.id)}${bot.count}</span>`).join('')}${others ? `<span data-key="others">${t.otherBots(others)}</span>` : ''}</span></button>
    ${open ? `<div class="ended-list fade" data-key="ended">${rows.map(row).join('')}${whole && all > latest.length ? `<p class="beyond" data-key="beyond">${t.endedBefore(all - latest.length)}</p>` : ''}${hidden > 0 ? `<button class="more" data-key="ended-more" data-more="${esc(rest)}" aria-expanded="${whole}">${whole ? t.less : t.moreEnded(hidden)}${icon('chevron', 'chev')}</button>` : ''}</div>` : ''}</section>`
}
