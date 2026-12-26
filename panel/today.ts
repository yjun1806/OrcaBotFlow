import type { Finished, GroupFlow } from '../src/types.ts'
import { avatar, nameOf } from './bots.ts'
import { icon } from './icons.ts'
import type { State } from './state.ts'
import { clock, esc } from './text.ts'
import { t } from './words.ts'

// 업무별 보기의 맨 위: 오늘 이 그룹이 끝낸 일. 막대 하나가 한 시간이고, 누르면 무엇이 끝났는지 펼쳐진다.
const FACES = 7, ROWS = 8 // 한 줄에 다 들어가는 얼굴, 펼쳤을 때 먼저 보이는 일
const FULL = 5 // 한 시간에 이만큼 끝나면 막대가 가장 높다. 더 많이 끝난 시간이 있으면 그 시간에 맞춘다
const MARKS = [0, 6, 12, 18], NEAR = 3 // 시각을 적는 자리. 「지금」과 이만큼 가까운 것은 겹치므로 적지 않는다

const chart = (hours: readonly number[], hour: number) => {
  const most = Math.max(FULL, ...hours)
  return `<span class="hours" data-key="hours">${hours.map((n, i) => `<i class="${i > hour ? 'later' : n ? 'some' : ''}" data-key="hour-${i}" style="--n:${(n / most).toFixed(3)}"${n ? ` title="${esc(t.endedAt(i, n))}"` : ''}></i>`).join('')}</span>`
}
const axis = (hour: number) => `<span class="axis" data-key="axis">${MARKS.filter((mark) => Math.abs(mark - hour) >= NEAR).map((mark) => `<span data-key="mark-${mark}" style="--at:${mark}">${t.atHour(mark)}</span>`).join('')}<b class="${hour > 22 ? 'last' : ''}" data-key="now" style="--at:${hour}">${t.now}</b></span>`
const row = ({ id, bot, title, at }: Finished) => `<p class="ended-row fade" data-key="ended-${esc(id)}">${avatar(bot, { size: 'tiny', named: true })}<span class="title" dir="auto" title="${esc(title)}">${esc(title) || t.untitled}</span><time>${clock(at)}</time></p>`

export const todayPart = ({ id, today }: Pick<GroupFlow, 'id' | 'today'>, state: State, now: number): string => {
  if (!today) return ''
  const { hours, bots, latest } = today, all = bots.reduce((sum, bot) => sum + bot.count, 0), key = `today:${id}`, rest = `ended:${id}`, open = state.more.includes(key), whole = state.more.includes(rest), [before, count, after] = t.endedToday(all)
  const faces = bots.length > FACES ? bots.slice(0, FACES - 1) : bots, others = bots.length - faces.length, rows = whole ? latest : latest.slice(0, ROWS), hidden = latest.length - ROWS
  const label = [`${before}${count}${after}`, ...bots.map((bot) => t.endedBy(nameOf(bot.id), bot.count))].join(', ')
  return `<section class="today fade" data-key="today"><button data-more="${esc(key)}" aria-expanded="${open}" aria-label="${esc(label)}"><span class="day-head">${before}<b>${count}</b>${after}${icon('chevron', 'chev')}</span>${chart(hours, new Date(now).getHours())}${axis(new Date(now).getHours())}<span class="finishers" data-key="finishers">${faces.map((bot) => `<span data-key="by-${esc(bot.id)}" title="${esc(t.endedBy(nameOf(bot.id), bot.count))}">${avatar(bot.id)}${bot.count}</span>`).join('')}${others ? `<span data-key="others">${t.otherBots(others)}</span>` : ''}</span></button>
    ${open ? `<div class="ended-list fade" data-key="ended">${rows.map(row).join('')}${whole && all > latest.length ? `<p class="beyond" data-key="beyond">${t.endedBefore(all - latest.length)}</p>` : ''}${hidden > 0 ? `<button class="more" data-key="ended-more" data-more="${esc(rest)}" aria-expanded="${whole}">${whole ? t.less : t.moreEnded(hidden)}${icon('chevron', 'chev')}</button>` : ''}</div>` : ''}</section>`
}
