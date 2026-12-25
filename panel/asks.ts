import type { Ask, GroupFlow } from '../src/types.ts'
import { avatar, nameOf } from './bots.ts'
import { icon } from './icons.ts'
import { everyone } from './layout.ts'
import type { State } from './state.ts'
import { talkTo } from './story.ts'
import { duration, esc } from './text.ts'
import { t } from './words.ts'

type Asked = { bot: string; ask: Ask }
const askedIn = (groups: readonly GroupFlow[]): Asked[] => groups.flatMap((group) => everyone(group).flatMap((bot) => bot.asks.map((ask) => ({ bot: bot.id, ask })))).sort((a, b) => (a.ask.at ?? 0) - (b.ask.at ?? 0))
const askRow = ({ bot, ask }: Asked, state: State, now: number) => `<button class="ask fade" data-key="ask-${esc(ask.id)}" ${talkTo(state, bot, { chat: ask.chat, item: ask.number })} title="${esc(ask.number ? t.answer : t.openChat(nameOf(bot)))}"><span class="name">${avatar(bot, { size: 'tiny', named: true })}<span class="title">${esc(ask.title || t.untitled)}</span>${ask.at ? `<time data-ago="${ask.at}">${t.ago(duration(now - ask.at))}</time>` : ''}${icon(ask.number ? 'reply' : 'chat')}</span>${ask.text ? `<span class="act"><span class="said">${esc(ask.text)}</span></span>` : ''}</button>`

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
