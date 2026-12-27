import type { GroupFlow, Item, ItemState } from '../src/types.ts'
import { avatar, nameOf } from './bots.ts'
import { type Bundle, bundlesOf, type Giver, type Mode, modeOf, type Part } from './bundles.ts'
import { crewMark } from './crew.ts'
import { isFresh } from './fresh.ts'
import { giverMark } from './givers.ts'
import { icon } from './icons.ts'
import { limitText } from './limits.ts'
import type { State } from './state.ts'
import { stateMark } from './states.ts'
import { story, trail } from './steps.ts'
import { labelOf, newMark, saying, talkTo } from './story.ts'
import { duration, esc, past } from './text.ts'
import { todayPart } from './today.ts'
import { tone } from './tones.ts'
import { t } from './words.ts'

const ROWS = 6, CARDS = 8, QUIET = 20, EACH = 40 // 접힌 업무에 보이는 일, 먼저 보이는 업무, 펼쳤을 때 보이는 움직임 없는 할 일, 막대를 하나씩 나눠 그리는 수
const LIVE = new Set<Mode>(['run', 'held', 'ask', 'limit'])
const live = ({ mode, works }: Part) => LIVE.has(mode) && works.length > 0

/** 얼굴을 감싸는 테두리. 일하는 봇은 줄무늬가 흐르고, 기다리는 봇은 멈춰 있다. 줄무늬의 움직임은 그래프와 같은 것을 쓴다. */
const framed = (bot: string, mode: Mode | null) => `<span class="framed ${mode ? `is-${mode}` : ''}">${avatar(bot, { named: true })}${mode ? `<i class="ring" aria-hidden="true">${mode === 'run' ? '<i class="mask"><i class="dash"></i></i>' : ''}</i>` : ''}</span>`

/** 할 일의 상태. 할 일로 적어 두지 않은 일도 같은 이름과 아이콘으로 적어, 줄마다 말이 다르지 않게 한다. */
const stateOf = (item: Item | null, modes: readonly Mode[]): ItemState => item?.state ?? (modes.includes('ask') && !modes.some((mode) => mode === 'run' || mode === 'held') ? 'needs_you' : 'working')
/** 상태만으로 알 수 없는 것. 「진행 중」이나 「확인 필요」와 같은 말은 되풀이하지 않는다. 할 일은 멈춰 있다고 적혀 있는데 봇이 움직이면 무엇을 하는지를 적는다. */
const wordOf = ({ mode, works: [work] }: Part, state: ItemState, now: number) => (!work || (mode === 'run' && state === 'working') || (mode === 'ask' && state === 'needs_you') ? '' : mode === 'limit' ? limitText(work.doing?.limit, now) : labelOf(work, now)[0])
/** 언제부터인지. 끝난 일은 끝난 때를, 예정된 일은 아무것도 적지 않는다. 언제 풀리는지가 적힌 한도도 마찬가지다. */
const whenOf = ({ mode, at }: Part, now: number) => (!at || mode === 'plan' || mode === 'limit' ? '' : mode === 'done' ? past(at, now) : t.since(past(at, now)))
const dotted = (parts: readonly string[]) => parts.filter(Boolean).join('<i class="sep">·</i>')
const titled = (item: Item | null, title: string) => esc(item?.number ? `#${item.number} ${title}` : title)
/** 일 하나. 제목이 한 줄을 다 쓰고, 아랫줄에 할 일의 상태와 맡은 봇, 언제부터인지를 적는다. from은 누가 시킨 일인지다. */
const partRow = (part: Part, from: string, state: State, now: number, whole = false) => {
  const { id, bot, title, mode, works, item } = part, [work] = works, on = live(part), open = !!work && works.some((one) => state.job === one.id), shown = works.find((one) => state.job === one.id) ?? work, said = whole && !open ? (work ? saying(work)?.text : item?.note) : ''
  const fresh = works.some((one) => isFresh(one, state.sights, now)), more = works.length > 1 ? t.jobs(works.length) : '', phase = stateOf(item, [mode]), word = wordOf(part, phase, now)
  const inner = `<span class="name">${from}<span class="title" dir="auto" title="${titled(item, title)}">${esc(title) || t.untitled}</span>${fresh ? newMark() : ''}</span><span class="act" data-key="act">${dotted([stateMark(phase), `<span class="by" dir="auto">${esc(nameOf(bot))}</span>`, word && `<b class="mode" data-key="mode-${mode}">${esc(word)}</b>`, `<span>${whenOf(part, now)}</span>`.replace('<span></span>', ''), more, work ? crewMark(work) : ''])}</span>${said ? `<span class="said" dir="auto">${esc(said)}</span>` : ''}`
  return `<article class="part fade is-${mode} ${on ? 'on' : ''}" data-key="part-${esc(id)}" style="--tone:${tone(bot)}">${framed(bot, on ? mode : null)}${shown ? `<button class="line" data-job="${esc(shown.id)}" aria-expanded="${open}">${inner}</button>${open ? story(shown, bot, state, now) : ''}` : `<div class="line">${inner}</div>`}</article>`
}

/** 누가 누구에게 언제 시켰는지. 업무마다 한 번, 글로 적는다. */
const orderOf = ({ kind, bot, at }: Giver, lead: string, now: number) => `${kind === 'bot' ? avatar(bot, { size: 'tiny' }) : `<span class="avatar tiny ${kind === 'me' ? 'me' : 'clock'}" aria-hidden="true">${icon(kind === 'me' ? 'person' : 'plan')}</span>`}<span class="gave" dir="auto">${dotted([esc(kind === 'schedule' ? t.booked1 : t.order(kind === 'me' ? '' : nameOf(bot), nameOf(lead))), at ? past(at, now) : ''])}</span>`
/** 나눠 맡은 일이 몇 개 끝났는지. 일이 아주 많으면 같은 상태끼리 이어 그린다. */
const meter = (parts: readonly Part[], label: string) => {
  const bits = parts.flatMap(({ id, item }) => (item ? [{ id, size: 1, state: item.state }] : []))
  const joined = bits.reduce<typeof bits>((all, bit) => { const last = all.at(-1); return last?.state === bit.state ? [...all.slice(0, -1), { ...last, size: last.size + 1 }] : [...all, bit] }, [])
  return `<span class="meter" data-key="meter" role="img" aria-label="${esc(label)}">${(bits.length > EACH ? joined : bits).map(({ id, size, state }) => `<i class="st-${state}" data-key="bit-${esc(id)}"${size > 1 ? ` style="flex-grow:${size}"` : ''}></i>`).join('')}</span>`
}
/** 이끄는 봇이 마지막으로 한 말. 봇의 대화가 한도에 걸렸으면 언제 풀리는지를, 하는 말이 없으면 업무에 적어 둔 것을 쓴다. */
const noteOf = ({ lead, own, item }: Bundle, group: GroupFlow, now: number): { text: string; at: number | null } | null => {
  const limit = group.bots.find((bot) => bot.id === lead)?.limit, said = own && saying(own)
  if (limit) return { text: `${nameOf(lead)} · ${limitText(limit, now)}`, at: null }
  return said ? { text: said.text, at: said.at } : item?.note ? { text: item.note, at: item.at } : null
}
const card = (bundle: Bundle, order: number, group: GroupFlow, state: State, now: number) => {
  const { id, title, said, lead, item, own, by, parts, shared } = bundle, open = state.work === id, ended = shared.filter((part) => part.item?.state === 'done').length, [before, count, after] = t.progress(shared.length, ended), note = open && own ? null : noteOf(bundle, group, now)
  const shown = open ? parts : parts.filter(live), rows = open ? shown : shown.filter((part, i) => i < ROWS || part.works.some((work) => work.id === state.job)), rest = shown.length - rows.length
  const from = ({ bot, works: [work] }: Part) => (work?.by && work.by.from !== lead ? giverMark(work, bot) : ''), chat = own?.kind === 'chat' ? own.id : item?.chat ?? null, tally = shared.length ? `<span class="ended" data-key="count">${before}<b>${count}</b>${after}</span>` : ''
  return `<section class="work fade" data-key="work-${esc(id)}" style="--i:${order};--tone:${tone(lead)}"><h3><button class="top" data-work="${esc(id)}" aria-expanded="${open}">${own ? framed(lead, modeOf(own)) : `<span class="lead">${avatar(lead, { size: 'tiny', named: true })}</span>`}<span class="name"><span class="title" dir="auto" title="${titled(item, title)}">${said ? t.quoted(esc(title)) : esc(title) || t.untitled}</span>${icon('chevron', 'chev')}</span><span class="order" data-key="order">${stateMark(stateOf(item, [...(own ? [modeOf(own)] : []), ...parts.filter(live).map((part) => part.mode)]))}${by ? orderOf(by, lead, now) : `<span class="gave" dir="auto">${esc(nameOf(lead))}</span>`}${tally}</span>${shared.length ? meter(shared, `${before}${count}${after}`) : ''}${note ? `<span class="note" data-key="note"><span class="said" dir="auto">${esc(note.text)}</span>${note.at ? `<i class="sep">·</i><time data-ago="${note.at}">${t.ago(duration(now - note.at))}</time>` : ''}</span>` : ''}</button></h3>
    ${rows.map((part) => partRow(part, from(part), state, now, open)).join('')}${rest ? `<button class="more" data-key="work-more" data-work="${esc(id)}">${t.more(rest)}</button>` : ''}
    ${open ? `<div class="about fade" data-key="about">${item?.goal ? `<h4>${t.goal}</h4><p dir="auto">${esc(item.goal)}</p>` : ''}${own ? `<h4>${t.soFar}</h4><div class="story">${trail(own, lead, state, now)}</div>` : ''}<p class="tools"><button class="chip" ${talkTo(state, lead, { chat })}>${icon('chat')}${esc(t.openChat(nameOf(lead)))}</button><button class="shut" data-work="${esc(id)}">${t.less}${icon('chevron', 'up')}</button></p></div>` : ''}</section>`
}
/** 업무로 묶이지 않은 일을 한 카드에 모은다. 이 카드 하나뿐이면 다른 것과 가를 이름이 필요 없다. */
const listCard = (key: 'single' | 'loose', parts: readonly Part[], named: boolean, order: number, state: State, now: number) => (parts.length ? `<section class="work loose fade" data-key="${key}" style="--i:${order}">${named ? `<h3 class="label" data-key="label">${t[key]}</h3>` : ''}${parts.map((part) => partRow(part, part.works[0] ? giverMark(part.works[0], part.bot) : '', state, now)).join('')}</section>` : '')
const quietRow = (item: Item, now: number) => `<p class="quiet" data-key="quiet-${esc(item.id)}">${avatar(item.bot, { size: 'tiny', named: true })}<span class="title" dir="auto" title="${titled(item, item.title)}">${esc(item.title) || t.untitled}</span>${item.at ? `<time data-ago="${item.at}">${t.ago(duration(now - item.at))}</time>` : ''}<span class="said" dir="auto"${item.note ? ` title="${esc(item.note)}"` : ''}>${dotted([stateMark(item.state), esc(item.note)])}</span></p>`
const fold = (key: string, label: string, open: boolean) => `<button class="more" data-key="${esc(key)}" data-more="${esc(key)}" aria-expanded="${open}">${label}${icon('chevron', 'chev')}</button>`

/** 업무별 보기. 봇별 보기에 나오는 움직이는 일이 모두 나오고, 묶는 기준만 다르다. */
export const worksPart = (group: GroupFlow, state: State, now: number): string => {
  const { bundles, single, loose, quiet, still } = bundlesOf(group), all = `works:${group.id}`, rest = `quiet:${group.id}`, wide = state.more.includes(all), asleep = state.more.includes(rest), first = wide || bundles.length <= CARDS + 1 ? bundles : bundles.filter(({ id, parts }, i) => i < CARDS || state.work === id || parts.some((part) => part.works.some((work) => work.id === state.job)))
  const hidden = bundles.length - first.length, lines = quiet.slice(0, QUIET)
  return `${todayPart(group, state, now)}${first.map((bundle, i) => card(bundle, i, group, state, now)).join('')}${hidden || (wide && bundles.length > CARDS + 1) ? fold(all, wide ? t.less : t.moreWorks(hidden), wide) : ''}${listCard('single', single, bundles.length + loose.length > 0, first.length, state, now)}${listCard('loose', loose, bundles.length + single.length > 0, first.length + 1, state, now)}${bundles.length + single.length + loose.length ? '' : `<p class="hint fade" data-key="nothing">${t.nothing}</p>`}
    ${still ? `${fold(rest, t.quietItems(still), asleep)}${asleep ? `<div class="quiets fade" data-key="quiets">${lines.map((item) => quietRow(item, now)).join('')}${still > lines.length ? `<p class="beyond" data-key="beyond">${t.moreHeld(still - lines.length)}</p>` : ''}</div>` : ''}` : ''}${single.length + loose.length > 1 && !bundles.some(({ shared }) => shared.length) ? `<p class="hint fade" data-key="parent">${t.parentHint[0]}<code>${t.parentHint[1]}</code>${t.parentHint[2]}</p>` : ''}`
}
/** 머리의 보기 전환. */
export const viewSwitch = (view: State['view']): string => (['bot', 'work'] as const).map((name) => `<button data-view="${name}" aria-pressed="${view === name}">${t.views[name]}</button>`).join('')
