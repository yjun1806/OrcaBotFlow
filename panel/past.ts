import type { GroupFlow, Pass } from '../src/types.ts'
import { nameOf } from './bots.ts'
import type { Layout, Past, Row } from './layout.ts'
import { botKey, relatedTo } from './related.ts'
import type { State } from './state.ts'
import { kindOf, pictured, who } from './story.ts'
import { icon, LETTER } from './icons.ts'
import { esc, past, stamp } from './text.ts'
import { t } from './words.ts'

/** 앞줄과 같은 시각은 비운다. 언제 한 말인지 모르면 시각 없이 순서만 지킨다. */
const timesOf = (rows: readonly Row[], now: number) => rows.reduce<{ times: readonly string[]; last: string }>(({ times, last }, { at, events: [first] }) => {
  const time = first.type === 'told' && !first.exact ? '' : stamp(at, now)
  return { times: [...times, time === last ? '' : time], last: time || last }
}, { times: [], last: '' }).times

/** 내가 봇에게 한 말. 평소에는 받은 봇의 줄 위에 작은 표시로 접혀 있고, 손을 대면 그 자리에서 마지막 말이 펼쳐진다. 누르면 펼친 채로 전문이 나온다.
    lead는 누를 때 고를 말이다. 이어진 일이 있는 말 가운데 가장 나중 것을 고른다. */
const toldRow = (row: Row, time: string, layout: Layout, group: GroupFlow, state: State, picked: boolean, now: number) => {
  const all = row.events.filter((event) => event.type === 'told'), last = all.at(-1), lead = all.find((item) => item.id === state.open) ?? all.findLast((item) => relatedTo(group, item.id)) ?? last
  if (!last || !lead) return ''
  const open = state.open === lead.id, many = all.length > 1, dim = picked && !open && state.open !== botKey(last.bot)
  const lines = open && many ? all.map((item) => `<span class="line">${item.exact ? `<i>${past(item.at, now)}</i>` : ''}<span class="subject" dir="auto">${esc(item.body ?? item.text)}</span>${pictured(item.pictures, item.text)}</span>`).join('') : `<span class="subject" dir="auto">${esc(open ? last.body ?? last.text : last.text)}</span>${pictured(last.pictures, last.text)}`
  return `<article class="told fade ${many ? 'many' : ''} ${dim ? 'dim' : ''}" data-told="${esc(all.map((item) => item.id).join(' '))}" data-key="told-${esc(row.id)}" style="--to:${layout.lane(last.bot)?.x ?? 0}px${many ? `;--digits:${String(all.length).length}` : ''}"><time>${time}</time><button data-open="${esc(lead.id)}" data-pass="${esc(lead.id)}" aria-expanded="${open}" aria-label="${esc(`${t.told(nameOf(last.bot))}: ${all.map((item) => item.text || t.pictures(item.pictures)).join(' / ')}`)}">${icon('person')}${many ? `<b class="count pop" data-key="count-${all.length}">${all.length}</b>` : ''}${lines}</button></article>`
}

const passed = (pass: Pass) => `<p class="route">${who(pass.from)}<i>→</i>${who(pass.to)}<i>${icon(LETTER[pass.kind])}${kindOf(pass)}</i></p><p dir="auto"><b>${esc(pass.title)}</b></p>${pass.body && pass.body !== pass.title ? `<p class="text" dir="auto">${esc(pass.body)}</p>` : ''}`
const labelOf = ({ type, bot, pass }: Past) => (type !== 'start' && pass ? `${nameOf(pass.from)} → ${nameOf(bot)}: ${pass.title}` : pass ? t.startedBy(nameOf(pass.from), nameOf(bot)) : t.started(nameOf(bot)))
/** 여러 건을 모은 줄을 펼치면 나오는 목록. 누르면 아래 카드에서 그 작업이 펼쳐진다. */
const began = (event: Extract<Past, { type: 'start' }>, now: number) => `<button class="began" data-job="${esc(event.id)}"><time>${stamp(event.at, now)}</time><span class="route">${event.pass ? `${who(event.pass.from)}<i>→</i>` : ''}${who(event.bot)}</span><span class="subject" dir="auto">${esc(event.title || event.pass?.title || t.untitled)}</span></button>`
/** 지난 일 한 줄. 언제 누구에게서 갈라졌는지만 그림으로 보이고, 내용은 누르거나 손을 대면 나온다. 같은 때에 같은 봇이 보낸 것은 한 줄에 모인다. */
const eventRow = ({ type, id, events }: Row, time: string, state: State, now: number) => {
  const starts = events.filter((event) => event.type === 'start'), one = starts.length === 1, open = events.some((event) => (one ? state.job : state.open) === event.id), passes = events.flatMap((event) => event.pass ?? []), label = events.map((event) => `${past(event.at, now)} ${labelOf(event)}`)
  const dots = new Set(starts.map((event) => event.bot)).size, gives = new Set(events.filter((event) => event.pass).map((event) => event.bot)).size
  return `<article class="event fade" data-key="${type}-${esc(id)}" data-row="${esc(id)}" data-dots="${dots}" data-gives="${gives}" ${passes.length ? `data-pass="${esc(passes.map((pass) => pass.id).join(' '))}"` : ''}><button ${one ? 'data-job' : 'data-open'}="${esc(id)}" aria-expanded="${open}" aria-label="${esc(label.join(', '))}" title="${esc(label.join('\n'))}"><time>${time}</time></button>
    ${!one && open ? `<div class="passed fade" data-key="passed"><button class="icon-button" data-open="${esc(id)}" aria-label="${t.less}" title="${t.less}">${icon('close')}</button>${starts.length ? starts.map((event) => began(event, now)).join('') : passes.map(passed).join('')}</div>` : ''}</article>`
}

export const pastRows = (layout: Layout, group: GroupFlow, state: State, picked: boolean, now: number): string => {
  const times = timesOf(layout.rows, now)
  return layout.rows.map((row, i) => (row.type === 'told' ? toldRow(row, times[i] ?? '', layout, group, state, picked, now) : eventRow(row, times[i] ?? '', state, now))).join('')
}
