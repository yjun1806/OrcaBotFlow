import type { Asked, AskedKind, Doing, LetterKind, Pass, Said, Work } from '../src/types.ts'
import { agentIcon } from './agents.ts'
import { avatar, nameOf } from './bots.ts'
import type { State } from './state.ts'
import { clock, duration, elapsed, esc, icon } from './text.ts'
import { t } from './words.ts'

const wordsOf = (doing: Doing | null) => (doing ? t.doing[doing.kind] : t.doing.unknown)
export const titleOf = (work: Work): string => work.title || (work.home ? t.homeChat : t.untitled)
export const kindOf = (item: { kind: LetterKind }): string => t.kinds[item.kind]
export const who = (id: string): string => `<span class="who">${avatar(id, { size: 'tiny' })}<b>${esc(nameOf(id))}</b></span>`
/** 누르면 그 봇의 대화가 열리는 자리. 여는 동안은 그 자리만 흐려진다. */
export const talkTo = (state: State, bot: string, chat: string | null = null): string => `data-talk="${esc(bot)}"${chat ? ` data-chat="${esc(chat)}"` : ''} aria-busy="${state.opening === `${bot} ${chat ?? ''}`}"`

/** 마지막 말 뒤에 새 맥락을 받았으면 그 말은 지금이 아니라 지나온 일이다. */
export const saying = ({ now: said, note = null, got }: Work): Said | null => {
  const last = note && !((said?.at ?? 0) > (note.at ?? 0)) ? note : said // 봇이 남긴 진행 메모가 더 새것이면 그것을 보여 준다
  return last && !(last.at && (got.at(-1)?.at ?? 0) > last.at) ? last : null
}
/** 언제 무엇 때문에 시작했는지. 작업은 시작한 때만, 대화는 예약인지 내가 시킨 일인지도 적는다. */
export const origin = ({ at, asked }: Work): string => (asked ? [at ? clock(at) : '', asked.kind === 'report' ? t.reported : t.asked[asked.kind]].filter(Boolean).join(' ') : at ? t.since(clock(at)) : '')

const timer = (doing: Doing | null, now: number) => (doing?.since ? `<span data-since="${doing.since}">${elapsed(now - doing.since)}</span>` : '')
const status = (work: Work, now: number) => `<b class="state" title="${wordsOf(work.doing)[1]}">${wordsOf(work.doing)[0]} ${timer(work.doing, now)}</b>`
/** 제목 줄. 왼쪽에 무엇을, 오른쪽 끝에 지금 어떻게를 둔다. 줄마다 상태가 같은 자리에 놓여 훑어보기 쉽다. */
export const heading = (work: Work, bot: string | null, now: number): string => `<span class="name">${bot ? avatar(bot, { size: 'tiny', named: true }) : ''}${agentIcon(work.agent)}<span class="title" title="${esc(titleOf(work))}">${esc(titleOf(work))}</span>${status(work, now)}</span>`
/** 펼치면 짧은 상태 아래에 무엇을 얼마나 하고 있는지 다 적는다. */
export const doingNow = (work: Work, now: number): string => `<span class="act full" data-key="full"><b class="state">${wordsOf(work.doing)[1]}</b>${work.doing?.note ? ` <span>${esc(work.doing.note)}</span>` : ''}${work.at ? ` <span class="for" data-for="${work.at}">${t.running(duration(now - work.at))}</span>` : ''}</span>`

type Line = { at: number; html: string }
const askedLine = (asked: Pick<Asked, 'kind' | 'text'> & { kind: AskedKind }, at: number | null): Line => ({ at: at ?? 0, html: `<li data-key="asked"><p class="row"><time>${at ? clock(at) : ''}</time><span><i class="tag">${t.asked[asked.kind]}</i> <span class="subject">${esc(asked.text)}</span></span></p></li>` })
const saidLine = ({ at, text }: Said, tag: string, i: number): Line => ({ at: at ?? 0, html: `<li data-key="words-${i}"><p class="row"><time>${at ? clock(at) : ''}</time><span>${tag ? `<i class="tag">${tag}</i> ` : ''}${esc(text)}</span></p></li>` })
const passLine = (item: Pass, label: string, bot: string, open: boolean): Line => ({
  at: item.at,
  html: `<li data-key="step-${esc(item.id)}"><button class="row" data-open="${esc(item.id)}" aria-expanded="${open}"><time>${clock(item.at)}</time><span>${item.from === bot ? '' : `${who(item.from)} `}<i class="tag">${label}</i> <span class="subject">${esc(item.title)}</span></span></button>${open ? `<p class="body" data-key="body">${esc(item.body) || t.noBody}</p>` : ''}</li>`
})
/** 펼친 작업: 지금 하는 말이 먼저 나오고, 누가 시켰고 그 뒤 무엇을 받았는지가 시간순으로 이어진다. */
export const story = (work: Work, bot: string, state: State): string => {
  const { by, got, before, now: last, note, asked, at } = work, said = saying(work)
  const words = [...(before ? [{ said: before, tag: '' }] : []), ...(last && said !== last ? [{ said: last, tag: '' }] : []), ...(note && said !== note ? [{ said: note, tag: t.note }] : [])]
  const past = [
    ...(asked ? [askedLine(asked, at)] : []), ...(by ? [passLine(by, t.given, bot, state.open === by.id)] : []),
    ...got.map((item) => passLine(item, kindOf(item), bot, state.open === item.id)), ...words.map((item, i) => saidLine(item.said, item.tag, i))
  ].sort((a, b) => a.at - b.at)
  return `<div class="story fade" data-key="story">${said ? `<p class="saying" data-key="saying">${esc(said.text)}</p>` : ''}${past.length ? `<ol data-key="past">${past.map((item) => item.html).join('')}</ol>` : ''}${work.kind === 'chat' && !work.home ? `<button class="chip" data-key="talk" ${talkTo(state, bot, work.id)}>${icon('chat')}${t.openThis}</button>` : ''}</div>`
}
