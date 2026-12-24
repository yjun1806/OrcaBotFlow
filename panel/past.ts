import type { Pass } from '../src/types.ts'
import { nameOf } from './bots.ts'
import type { Layout, Past, Row } from './layout.ts'
import type { State } from './state.ts'
import { kindOf, pictured, who } from './story.ts'
import { icon, LETTER } from './icons.ts'
import { clock, esc } from './text.ts'
import { t } from './words.ts'

/** 앞줄과 같은 시각은 비운다. 언제 한 말인지 모르면 시각 없이 순서만 지킨다. */
const timesOf = (rows: readonly Row[]) => rows.reduce<{ times: readonly string[]; last: string }>(({ times, last }, { at, events: [first] }) => {
  const time = first.type === 'told' && !first.exact ? '' : clock(at)
  return { times: [...times, time === last ? '' : time], last: time || last }
}, { times: [], last: '' }).times

/** 내가 봇에게 한 말. 말풍선의 꼬리가 그 말을 받은 봇의 줄을 가리킨다. 누르면 전문이 나온다. */
const toldRow = ({ id, bot, text, body, pictures }: Extract<Past, { type: 'told' }>, time: string, layout: Layout, state: State, dim: boolean) => `<article class="told fade ${dim ? 'dim' : ''}" data-told="${esc(id)}" data-pass="${esc(id)}" data-key="told-${esc(id)}" style="--to:${layout.lane(bot)?.x ?? 0}px"><time>${time}</time><button data-open="${esc(id)}" aria-expanded="${state.open === id}" title="${esc(`${t.told(nameOf(bot))}: ${text || t.pictures(pictures)}`)}">${icon('person')}<span class="subject">${esc(state.open === id ? body ?? text : text)}</span>${pictured(pictures, text)}</button></article>`

const passed = (pass: Pass) => `<p class="route">${who(pass.from)}<i>→</i>${who(pass.to)}<i>${icon(LETTER[pass.kind])}${kindOf(pass)}</i></p><p><b>${esc(pass.title)}</b></p>${pass.body && pass.body !== pass.title ? `<p class="text">${esc(pass.body)}</p>` : ''}`
const labelOf = ({ type, bot, pass }: Past) => (type !== 'start' && pass ? `${nameOf(pass.from)} → ${nameOf(bot)}: ${pass.title}` : pass ? t.startedBy(nameOf(pass.from), nameOf(bot)) : t.started(nameOf(bot)))
/** 지난 일 한 줄. 언제 누구에게서 갈라졌는지만 그림으로 보이고, 내용은 누르거나 손을 대면 나온다. 같은 분에 같은 봇이 보낸 것은 한 줄에 모인다. */
const eventRow = ({ type, id, at, events }: Row, time: string, state: State) => {
  const start = type === 'start', open = events.some((event) => (start ? state.job : state.open) === event.id), passes = events.flatMap((event) => event.pass ?? []), label = events.map(labelOf).join(', ')
  const dots = start ? new Set(events.map((event) => event.bot)).size : 0, gives = new Set(events.filter((event) => event.pass).map((event) => event.bot)).size
  return `<article class="event fade" data-key="${type}-${esc(id)}" data-row="${esc(id)}" data-dots="${dots}" data-gives="${gives}" ${passes.length ? `data-pass="${esc(passes.map((pass) => pass.id).join(' '))}"` : ''}><button ${start ? 'data-job' : 'data-open'}="${esc(id)}" aria-expanded="${open}" aria-label="${esc(`${clock(at)} ${label}`)}" title="${esc(label)}"><time>${time}</time></button>
    ${!start && open ? `<div class="passed fade" data-key="passed"><button class="icon-button" data-open="${esc(id)}" aria-label="${t.less}" title="${t.less}">${icon('close')}</button>${passes.map(passed).join('')}</div>` : ''}</article>`
}

export const pastRows = (layout: Layout, state: State, picked: boolean): string => {
  const times = timesOf(layout.rows)
  return layout.rows.map((row, i) => (row.events[0].type === 'told' ? toldRow(row.events[0], times[i] ?? '', layout, state, picked && state.open !== row.id) : eventRow(row, times[i] ?? '', state))).join('')
}
