import type { Doing, DoingKind, LetterKind, Said, Work } from '../src/types.ts'
import { agentIcon } from './agents.ts'
import { avatar, nameOf } from './bots.ts'
import { crewOf } from './crew.ts'
import type { State } from './state.ts'
import { DOING, icon } from './icons.ts'
import { limitLong, limitText } from './limits.ts'
import { elapsed, esc, measured, past } from './text.ts'
import { t } from './words.ts'

/** 무엇을 하는지. 플러그인을 갱신한 뒤 옛 화면이 새 작업자의 답을 받으면 모르는 이름이 올 수 있다. 그때도 나머지는 그대로 보여 준다. */
export const kindIn = (doing: Doing | null): DoingKind | 'unknown' => (doing && doing.kind in DOING ? doing.kind : 'unknown')
export const wordsOf = (doing: Doing | null, now = Date.now()): readonly [short: string, long: string] => { const words = t.doing[kindIn(doing)]; return doing?.kind === 'limit' ? [limitText(doing.limit, now), limitLong(doing.limit, now)] : words }
/** 홈 대화가 답을 읽는 중이면 그렇게 적는다. 그 답을 보낸 일과 제목이 같아, 같은 일이 둘인 것처럼 보인다. */
export const titleOf = ({ title, home, asked }: Work): string => (title ? (home && asked?.reply ? t.replied(title) : title) : home ? t.homeChat : t.untitled)
export const kindOf = (item: { kind: LetterKind }): string => t.kinds[item.kind]
export const who = (id: string): string => `<span class="who">${avatar(id, { size: 'tiny' })}<b dir="auto">${esc(nameOf(id))}</b></span>`
/** 말에 붙인 그림의 수. 글이 없으면 「그림 2장」이라고 적어 자리가 비지 않게 한다. */
export const pictured = (count: number, text: string): string => (count ? `<span class="pictures" role="img" aria-label="${t.pictures(count)}" title="${t.pictures(count)}">${icon('picture')}${text ? count : t.pictures(count)}</span>` : '')
/** 봇에게서 열 것. 비어 있으면 봇의 공간을, dispatch가 있으면 맡은 작업의 대화를 연다. */
export type Spot = { chat?: string | null; item?: number | null; dispatch?: string | null }
/** 여는 중인 자리의 이름. 같은 대화에서 나온 질문이 둘이어도 누른 것만 흐려진다. */
export const openingOf = (bot: string, { chat, item, dispatch }: Spot): string => `${bot} ${chat ?? ''} ${item ?? ''} ${dispatch ?? ''}`
/** 누르면 그 봇의 대화가 열리는 자리. 여는 동안은 그 자리만 흐려진다. */
export const talkTo = (state: State, bot: string, spot: Spot = {}): string => `data-talk="${esc(bot)}"${spot.chat ? ` data-chat="${esc(spot.chat)}"` : ''}${spot.item ? ` data-item="${spot.item}"` : ''}${spot.dispatch ? ` data-dispatch="${esc(spot.dispatch)}"` : ''} aria-busy="${state.opening === openingOf(bot, spot)}"`

/** 작업의 대화를 열 자리. 아직 맡은 에이전트가 없는 작업에는 열 대화가 없다. */
export const spotOf = ({ id, kind, dispatch }: Work): Spot | null => (kind === 'chat' ? { chat: id } : dispatch ? { dispatch } : null)

/** 마지막 말 뒤에 새 맥락을 받았으면 그 말은 지금이 아니라 지나온 일이다. */
export const saying = ({ now: said, note = null, got }: Work): Said | null => {
  const last = note && !((said?.at ?? 0) > (note.at ?? 0)) ? note : said // 봇이 남긴 진행 메모가 더 새것이면 그것을 보여 준다
  return last && !(last.at && (got.at(-1)?.at ?? 0) > last.at) ? last : null
}
/** 언제 무엇 때문에 시작했는지. 작업은 시작한 때만, 대화는 예약인지 내가 시킨 일인지도 적는다. */
export const origin = ({ at, asked }: Work, now: number): string => (asked ? [at ? past(at, now) : '', asked.kind === 'report' ? t.reported : t.asked[asked.kind]].filter(Boolean).join(' ') : at ? t.since(past(at, now)) : '')

/** 한도에 걸린 일은 얼마나 됐는지보다 언제 풀리는지가 궁금하므로, 흐른 시간을 적지 않는다. */
const timer = (doing: Doing | null, now: number) => (doing?.since && doing.kind !== 'limit' ? `<span data-since="${doing.since}">${measured(elapsed(now - doing.since))}</span>` : '')
/** 하위 에이전트가 몇이고 무엇을 하는지는 따로 적히므로, 그것을 기다리는 일의 상태에는 결과를 기다린다고만 적는다. */
export const labelOf = (work: Work, now = Date.now()): readonly [short: string, long: string] => (work.doing?.kind === 'delegate' && crewOf(work).length ? [t.doing.background[0], t.doing.delegate[1]] as const : wordsOf(work.doing, now))
const status = (work: Work, now: number, bare: boolean) => `<b class="state ${work.doing?.since ? 'timed' : ''}" data-key="state-${kindIn(work.doing)}" title="${labelOf(work, now)[1]}">${bare ? agentIcon(work.agent) : icon(DOING[kindIn(work.doing)])}<span class="do">${labelOf(work, now)[0]}</span>${timer(work.doing, now)}</b>`
/** 방금 시작한 일의 표시. */
export const newMark = (): string => `<b class="new pop" data-key="new" role="img" aria-label="${t.fresh}" title="${t.fresh}">N</b>`
/** 제목 줄. 왼쪽에 무엇을, 오른쪽 끝에 지금 어떻게를 둔다. 줄마다 상태가 같은 자리에 놓여 훑어보기 쉽다. 왼쪽 줄에 상태의 아이콘이 이미 있으면(marked) 되풀이하지 않고, 그 자리에 에이전트를 둔다. from은 누가 시킨 일인지다. 「시킨 봇 → 제목」으로 읽히게 둘 사이에는 아무것도 두지 않는다. */
export const heading = (work: Work, bot: string | null, now: number, { fresh = false, marked = false, from = '' } = {}): string => `<span class="name">${from}${bot ? avatar(bot, { size: 'tiny', named: true }) : ''}${marked ? '' : agentIcon(work.agent)}<span class="title" dir="auto" title="${esc(titleOf(work))}">${esc(titleOf(work))}</span>${fresh ? newMark() : ''}${status(work, now, marked)}</span>`
