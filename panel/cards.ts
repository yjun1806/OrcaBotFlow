import type { GroupFlow, Work } from '../src/types.ts'
import { avatar, hostIcon, nameOf, whereOf } from './bots.ts'
import { isFresh } from './fresh.ts'
import { blocked, type Solo } from './layout.ts'
import type { State } from './state.ts'
import type { Related } from './related.ts'
import { story } from './steps.ts'
import { heading, kindOf, origin, saying, talkTo } from './story.ts'
import { ASKED, icon, type Icon, LETTER, sign } from './icons.ts'
import { duration, esc } from './text.ts'
import { t } from './words.ts'

/** 접힌 작업에 적는 마지막 말. 봇의 말, 받은 메시지, 받은 지시 가운데 가장 새것이다. 제목이 이미 받은 말이거나 예약의 지시문이면 되풀이하지 않는다. */
const lastOf = (work: Work): { key: string; text: string; mark?: { name: Icon; label: string } } | null => {
  const said = saying(work), got = work.got.at(-1), { asked, title } = work
  if (said) return { key: said.text, text: said.text }
  if (got) return { key: got.id, text: got.title, mark: { name: LETTER[got.kind], label: kindOf(got) } }
  return asked && asked.kind !== 'schedule' && !asked.text.startsWith(title.replace(/…$/, '')) ? { key: asked.text, text: asked.text } : null
}
/** 시각도 덧붙일 말도 없이 「메시지」라고만 적히는 작업. 알려 주는 것이 없어 줄을 두지 않는다. */
const bare = ({ at, asked }: Work) => !at && (asked?.kind === 'message' || asked?.kind === 'report')
const startOf = (work: Work) => {
  const when = origin(work), mine = work.asked?.kind === 'direct'
  return when ? `<time${mine ? ' class="by-me"' : ''}>${work.asked ? icon(ASKED[work.asked.kind]) : ''}${when}</time>` : ''
}
/** 지금 하는 일 하나. 위에서 갈라진 줄이 이 제목 앞까지 이어진다. 그래프에 시작점이나 내 말이 나온 작업(drawn)은 언제 누가 시켰는지를 되풀이하지 않는다. */
const jobNow = (work: Work, bot: string, state: State, now: number, drawn: boolean, dim: boolean) => {
  const open = state.job === work.id, said = lastOf(work), start = drawn || (!said && bare(work)) ? '' : startOf(work)
  const short = start || said ? `<span class="act" data-key="act">${start}${said ? `<span class="said" data-key="said-${esc(said.key)}">${said.mark ? sign(said.mark.name, said.mark.label) : ''}${esc(said.text)}</span>` : ''}</span>` : ''
  return `<article class="job fade ${open ? 'open' : ''} ${dim ? 'dim' : ''}" data-key="job-${esc(work.id)}" data-tip="${esc(work.id)}" ${work.by ? `data-pass="${esc(work.by.id)}"` : ''}><i class="dot" aria-hidden="true"><i></i></i>
    <button data-job="${esc(work.id)}" aria-expanded="${open}">${heading(work, null, now, isFresh(work, state.sights, now))}${open ? '' : short}</button>
    ${open ? story(work, bot, state, now) : ''}</article>`
}
/** 지금 일하는 봇의 카드. 하는 일이 모두 이 안에 모인다. 내가 한 말을 눌렀으면(picked) 그 말로 이어지지 않은 일은 흐려진다. */
export const botCard = ({ id, jobs }: Solo, color: string, state: State, now: number, drawn: (work: Work) => boolean, picked: Related | null, order = 0): string => {
  const where = whereOf(id), open = esc(t.openChat(nameOf(id))), off = (work: Work) => !!picked && !picked.own.includes(work.id) && !picked.handed.includes(work.id), dim = !!picked && jobs.every(off)
  return `<section class="bot fade ${dim ? 'dim' : ''}" data-key="bot-${esc(id)}" data-lane="${esc(id)}" style="--tone:${color};--i:${order}"><h3>${avatar(id)}<span>${esc(nameOf(id))}</span>${where == null ? '' : hostIcon(where)}<button class="icon-button talk" ${talkTo(state, id)} aria-label="${open}" title="${open}">${icon('chat')}</button></h3>${jobs.map((work) => jobNow(work, id, state, now, drawn(work), !dim && off(work))).join('')}</section>`
}
/** 멈추거나 막힌 작업 한 줄. 멈춘 봇을 펼친 자리에서는 누구의 일인지 이미 적혀 있어 얼굴(face)을 두지 않는다. */
export const stillRow = (work: Work, face: string | null, bot: string, state: State, now: number): string => {
  const open = state.job === work.id
  return `<article class="rest fade ${blocked(work) ? 'blocked' : ''}" data-key="rest-${esc(work.id)}"><button data-job="${esc(work.id)}" aria-expanded="${open}">${heading(work, face, now)}</button>${open ? story(work, bot, state, now) : ''}</article>`
}

const ASKS = 3 // 먼저 보이는 수. 나머지는 눌러서 펼친다
/** 사람의 답을 기다리는 일. 누르면 그 질문이 나온 대화가 열린다. */
export const askBox = (group: GroupFlow, state: State, now: number): string => {
  const all = group.bots.flatMap((bot) => bot.asks.map((ask) => ({ bot: bot.id, ask }))).sort((a, b) => (a.ask.at ?? 0) - (b.ask.at ?? 0)), open = state.asks.includes(group.id)
  const rows = all.map(({ bot, ask }) => `<button class="ask fade" data-key="ask-${esc(ask.id)}" ${talkTo(state, bot, ask.chat, ask.number)} title="${esc(ask.number ? t.answer : t.openChat(nameOf(bot)))}"><span class="name">${avatar(bot, { size: 'tiny', named: true })}<span class="title">${esc(ask.title || t.untitled)}</span>${ask.at ? `<time data-ago="${ask.at}">${t.ago(duration(now - ask.at))}</time>` : ''}${icon(ask.number ? 'reply' : 'chat')}</span>${ask.text ? `<span class="act"><span class="said">${esc(ask.text)}</span></span>` : ''}</button>`)
  if (!rows.length) return ''
  const more = rows.length > ASKS ? `${open ? `<div class="extra fade" data-key="asks-extra">${rows.slice(ASKS).join('')}</div>` : ''}<button class="more" data-key="asks-more" data-asks="${esc(group.id)}" aria-expanded="${open}">${open ? t.less : t.more(rows.length - ASKS)}${icon('chevron', 'chev')}</button>` : ''
  return `<section class="asks fade" data-key="asks"><h3>${icon('question')}${t.asks(rows.length)}</h3>${rows.slice(0, ASKS).join('')}${more}</section>`
}
