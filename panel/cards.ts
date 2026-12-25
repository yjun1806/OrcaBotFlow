import type { Work } from '../src/types.ts'
import { avatar, hostIcon, nameOf, whereOf } from './bots.ts'
import { crewMark } from './crew.ts'
import { brief, cover, isOpen } from './fold.ts'
import { isFresh } from './fresh.ts'
import { blocked, held, type Solo } from './layout.ts'
import { giverMark } from './givers.ts'
import type { State } from './state.ts'
import type { Related } from './related.ts'
import { story } from './steps.ts'
import { heading, kindOf, newMark, origin, saying, talkTo, wordsOf } from './story.ts'
import { ASKED, DOING, icon, type Icon, LETTER, sign } from './icons.ts'
import { esc } from './text.ts'
import { t } from './words.ts'

/** 접힌 작업에 적는 마지막 말. 봇의 말, 받은 메시지, 받은 지시 가운데 가장 새것이다. 제목이 이미 받은 말이거나 예약의 지시문이면 되풀이하지 않는다. */
const lastOf = (work: Work): { key: string; text: string; mark?: { name: Icon; label: string } } | null => {
  const said = saying(work), got = work.got.at(-1), { asked, title } = work
  if (said) return { key: said.text, text: said.text }
  if (got) return { key: got.id, text: got.title, mark: { name: LETTER[got.kind], label: kindOf(got) } }
  return asked?.text && asked.kind !== 'schedule' && !asked.text.startsWith(title.replace(/…$/, '')) ? { key: asked.text, text: asked.text } : null
}
/** 시각도 덧붙일 말도 없이 「메시지」라고만 적히는 작업. 알려 주는 것이 없어 줄을 두지 않는다. */
const bare = ({ at, asked }: Work) => !at && (asked?.kind === 'message' || asked?.kind === 'report')
const startOf = (work: Work, now: number) => {
  const when = origin(work, now), mine = work.asked?.kind === 'direct'
  return when ? `<time${mine ? ' class="by-me"' : ''}>${work.asked ? icon(ASKED[work.asked.kind]) : ''}${when}</time>` : ''
}
/** 줄 위에 놓이는 지금 상태. 무엇을 하는지 아이콘으로 알리고, 결과를 기다리는 일은 일시정지 표시로 멈춰 있다. */
const mark = (work: Work) => {
  const still = held(work), kind = work.doing?.kind ?? 'unknown'
  return `<i class="dot ${still ? 'held' : ''}" title="${wordsOf(work.doing)[1]}" aria-hidden="true"><i></i><b data-key="do-${still ? 'held' : kind}">${icon(still ? 'pause' : DOING[kind])}</b></i>`
}
/** 지금 하는 일 하나. 위에서 갈라진 줄이 이 제목 앞까지 이어진다. 그래프에 시작점이나 내 말이 나온 작업(drawn)은 언제 누가 시켰는지를 되풀이하지 않는다. */
const jobNow = (work: Work, bot: string, state: State, now: number, drawn: boolean, dim: boolean) => {
  const open = state.job === work.id, said = lastOf(work), start = drawn || (!said && bare(work)) ? '' : startOf(work, now), crew = crewMark(work)
  const short = crew || start || said ? `<span class="act" data-key="act">${crew}${start}${said ? `<span class="said" data-key="said-${esc(said.key)}">${said.mark ? sign(said.mark.name, said.mark.label) : ''}${esc(said.text)}</span>` : ''}</span>` : ''
  return `<article class="job fade ${held(work) ? 'waits' : ''} ${open ? 'open' : ''} ${dim ? 'dim' : ''}" data-key="job-${esc(work.id)}" data-tip="${esc(work.id)}" ${work.by ? `data-pass="${esc(work.by.id)}"` : ''}>${mark(work)}
    <button data-job="${esc(work.id)}" aria-expanded="${open}">${heading(work, null, now, { fresh: isFresh(work, state.sights, now), marked: true, from: start && work.asked?.kind === 'direct' ? '' : giverMark(work, bot) })}${open ? '' : short}</button>
    ${open ? story(work, bot, state, now) : ''}</article>`
}
/** 지금 일하는 봇의 카드. 하는 일이 모두 이 안에 모인다. 내가 한 말을 눌렀으면(picked) 그 말로 이어지지 않은 일은 흐려진다. 봇이 많은 그룹(compact)에서는 누르기 전까지 한 줄로 접혀 있다. */
export const botCard = ({ id, jobs }: Solo, color: string, compact: boolean, state: State, now: number, drawn: (work: Work) => boolean, picked: Related | null, order = 0): string => {
  const where = whereOf(id), open = esc(t.openChat(nameOf(id))), off = (work: Work) => !!picked && !picked.own.includes(work.id) && !picked.handed.includes(work.id), dim = !!picked && jobs.every(off), shown = !compact || isOpen({ id, jobs }, state), fresh = !shown && jobs.some((work) => isFresh(work, state.sights, now))
  return `<section class="bot fade ${compact ? `slim ${shown ? '' : 'lean'}` : ''} ${dim ? 'dim' : ''}" data-key="bot-${esc(id)}" data-lane="${esc(id)}" style="--tone:${color};--i:${order}"><h3>${compact ? cover(id, nameOf(id), jobs, shown) : ''}${avatar(id)}<span>${esc(nameOf(id))}</span>${where == null ? '' : hostIcon(where)}${fresh ? newMark() : ''}${shown ? `<button class="icon-button talk" ${talkTo(state, id)} aria-label="${open}" title="${open}">${icon('chat')}</button>` : brief(jobs, id)}</h3>${shown ? jobs.map((work) => jobNow(work, id, state, now, drawn(work), !dim && off(work))).join('') : ''}</section>`
}
/** 멈추거나 막힌 작업 한 줄. 멈춘 봇을 펼친 자리에서는 누구의 일인지 이미 적혀 있어 얼굴(face)을 두지 않는다. */
export const stillRow = (work: Work, face: string | null, bot: string, state: State, now: number): string => {
  const open = state.job === work.id
  return `<article class="rest fade ${blocked(work) ? 'blocked' : ''}" data-key="rest-${esc(work.id)}"><button data-job="${esc(work.id)}" aria-expanded="${open}">${heading(work, face, now)}</button>${open ? story(work, bot, state, now) : ''}</article>`
}
