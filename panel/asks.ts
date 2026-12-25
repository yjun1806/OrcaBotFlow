import type { Ask, GroupFlow, Work } from '../src/types.ts'
import { avatar, nameOf } from './bots.ts'
import { icon } from './icons.ts'
import { everyone, stuckIn } from './layout.ts'
import type { State } from './state.ts'
import { saying, type Spot, spotOf, talkTo, titleOf } from './story.ts'
import { duration, esc } from './text.ts'
import { t } from './words.ts'

/** 내 답을 기다리는 일. 봇이 등록한 질문과, 질문을 등록하지 않았지만 사람이 답하거나 승인해야 이어지는 작업과 대화다. */
type Asked = { bot: string; key: string; title: string; text: string; at: number | null; spot: Spot }
const fromAsk = (bot: string, { id, title, text, at, chat, number }: Ask): Asked => ({ bot, key: `ask-${id}`, title: title || t.untitled, text, at, spot: { chat, item: number } })
const fromWork = (bot: string, work: Work): Asked => ({ bot, key: `stuck-${work.id}`, title: titleOf(work), text: saying(work)?.text || t.doing.blocked[1], at: work.doing?.since ?? null, spot: spotOf(work) ?? {} })
const askedIn = (groups: readonly GroupFlow[]): Asked[] => groups.flatMap(everyone).flatMap((bot) => [...bot.asks.map((ask) => fromAsk(bot.id, ask)), ...stuckIn(bot).map((work) => fromWork(bot.id, work))]).sort((a, b) => (a.at ?? 0) - (b.at ?? 0))
const askRow = ({ bot, key, title, text, at, spot }: Asked, state: State, now: number) => `<button class="ask fade" data-key="${esc(key)}" ${talkTo(state, bot, spot)} title="${esc(spot.item ? t.answer : t.openChat(nameOf(bot)))}"><span class="name">${avatar(bot, { size: 'tiny', named: true })}<span class="title" dir="auto">${esc(title)}</span>${at ? `<time data-ago="${at}">${t.ago(duration(now - at))}</time>` : ''}${icon(spot.item ? 'reply' : 'chat')}</span>${text ? `<span class="act"><span class="said" dir="auto">${esc(text)}</span></span>` : ''}</button>`

const ASKS = 3 // 먼저 보이는 수. 나머지는 눌러서 펼친다
/** 사람의 답을 기다리는 일. 누르면 그 질문이 나온 대화가 열린다. */
export const askBox = (group: GroupFlow, state: State, now: number): string => {
  const rows = askedIn([group]).map((item) => askRow(item, state, now)), open = state.asks.includes(group.id)
  if (!rows.length) return ''
  const more = rows.length > ASKS ? `${open ? `<div class="extra fade" data-key="asks-extra">${rows.slice(ASKS).join('')}</div>` : ''}<button class="more" data-key="asks-more" data-asks="${esc(group.id)}" aria-expanded="${open}">${open ? t.less : t.more(rows.length - ASKS)}${icon('chevron', 'chev')}</button>` : ''
  return `<section class="asks fade" data-key="asks" data-asking="${esc(group.id)}"><h3>${icon('question')}${t.asks(rows.length)}</h3>${rows.slice(0, ASKS).join('')}${more}</section>`
}

/** 스크롤해서 위의 질문이 보이지 않는 동안 화면 아래에 떠 있는 알약. 누르면 그 자리에서 질문이 펼쳐지고, 질문을 누르면 위에서처럼 답하는 화면이 열린다. */
export const floatView = (groups: readonly GroupFlow[], state: State, now: number): string => {
  const rows = state.editing ? [] : askedIn(groups.filter((group) => state.unseen.includes(group.id))).map((item) => askRow(item, state, now))
  return rows.length ? `<section class="float pop" data-key="float" aria-label="${t.asks(rows.length)}">${state.floating ? `<div class="list fade" data-key="list">${rows.join('')}</div>` : ''}<button class="knob" data-float="1" aria-expanded="${state.floating}">${icon('question')}<span>${t.asks(rows.length)}</span>${icon('chevron', 'chev')}</button></section>` : ''
}
