import type { Pass, Said, Work } from '../src/types.ts'
import { nameOf } from './bots.ts'
import { crewList, crewOf } from './crew.ts'
import { ASKED, DOING, icon, LETTER, type Icon } from './icons.ts'
import type { State } from './state.ts'
import { kindIn, kindOf, pictured, saying, spotOf, talkTo, who, wordsOf } from './story.ts'
import { duration, esc, past, stamp } from './text.ts'
import { t } from './words.ts'

/** 지금에 이르기까지의 한 걸음. mark는 무슨 일인지 알리는 아이콘이고, 봇이 스스로 한 말은 점으로 둔다. */
type Step = { key: string; at: number; mark: Icon | null; label: string; text: string; id?: string; body?: string | null; pictures?: number }

const LONG = 44 // 이보다 긴 말은 두 줄만 보이고, 누르면 다 나온다
const widthOf = (text: string) => [...text].reduce((sum, char) => sum + (char > '\u1100' ? 1 : 0.55), 0)
const agoOf = (at: number | null, now: number) => (at ? ` <span class="ago" data-ago="${at}">${t.ago(duration(now - at))}</span>` : '')

/** 시작: 누가 언제 무엇을 시켰는지. 넘겨받은 일이면 그 메시지, 대화면 내가 한 말이나 예약이다. */
const beginning = ({ id, by, asked, at }: Work, bot: string, now: number): Step[] => {
  if (by) return [{ key: 'by', at: by.at, mark: 'given', label: `${t.from(by.from === bot ? '' : who(by.from), t.given)}${agoOf(at ?? by.at, now)}`, text: by.title, id: by.id, body: by.body }]
  if (asked) return [{ key: 'asked', at: at ?? 0, mark: ASKED[asked.kind], label: `${t.asked[asked.kind]}${agoOf(at, now)}`, text: asked.text, pictures: asked.pictures ?? 0, ...(asked.body ? { id: `asked ${id}`, body: asked.body } : {}) }]
  return at ? [{ key: 'begin', at, mark: 'begin', label: `${t.begun}${agoOf(at, now)}`, text: '' }] : []
}
const received = (item: Pass, bot: string): Step => ({ key: item.id, at: item.at, mark: LETTER[item.kind], label: t.from(item.from === bot ? '' : who(item.from), kindOf(item)), text: item.title, id: item.id, body: item.body })
const spoken = (said: Said, key: string, note = false): Step => ({ key, at: said.at ?? 0, mark: note ? 'note' : null, label: note ? t.note : '', text: said.text })
const stepsOf = (work: Work, bot: string, now: number): Step[] => {
  const said = saying(work), { now: last, note = null, before, got } = work
  const words = [...(before ? [spoken(before, 'before')] : []), ...(last && said !== last ? [spoken(last, 'last')] : []), ...(note && said !== note ? [spoken(note, 'note', true)] : [])]
  return [...beginning(work, bot, now), ...[...got.map((item) => received(item, bot)), ...words].sort((a, b) => a.at - b.at)]
}

const lineOf = ({ key, at, mark, label, text, id, body, pictures = 0 }: Step, work: Work, state: State, now: number): string => {
  const fold = id ?? (widthOf(text) > LONG ? `${key} ${work.id}` : ''), open = !!fold && state.open === fold
  const inner = `<time${at ? ` title="${esc(past(at, now))}"` : ''}>${at ? stamp(at, now) : ''}</time><span class="what">${label ? `<span class="label">${label}</span> ` : ''}<span class="subject" dir="auto">${esc(text)}</span>${pictures ? ` ${pictured(pictures, text)}` : ''}</span>`
  return `<li data-key="step-${esc(key)}"><i class="mark">${mark ? icon(mark) : ''}</i>${fold ? `<button class="row" data-open="${esc(fold)}" aria-expanded="${open}">${inner}</button>` : `<p class="row">${inner}</p>`}${open && id ? `<p class="body fade" data-key="body" dir="auto">${esc(body) || t.noBody}</p>` : ''}</li>`
}

/** 짧은 상태만으로 무엇을 기다리는지 알 수 없는 것. 다른 상태는 제목 줄에 이미 적혀 있다. */
const TELLING = new Set(['delegate', 'background', 'wait', 'gone', 'asks', 'limit', 'unknown'])
/** 마지막 걸음은 언제나 지금이다. 마지막에 한 말과, 무엇을 돌리거나 기다리는지를 적는다. */
const present = (work: Work, now: number): string => {
  const said = saying(work), kind = kindIn(work.doing), hint = work.doing?.note ?? '', long = wordsOf(work.doing, now)[1]
  const helped = kind === 'delegate' && crewOf(work).length > 0 // 무엇을 기다리는지가 아래에 줄마다 적힌다
  const doing = !helped && (hint || !said || TELLING.has(kind)) ? `<p class="doing" data-key="doing">${long}${hint ? `: ${esc(hint)}` : ''}</p>` : ''
  return `<li class="now" data-key="now"><i class="mark">${icon(DOING[kind])}</i><div class="row"><b>${t.now}</b><div>${said ? `<p class="saying" data-key="saying" dir="auto">${esc(said.text)}</p>` : ''}${doing}${crewList(work, now)}</div></div></li>`
}

/** 시작부터 지금까지의 걸음. */
export const trail = (work: Work, bot: string, state: State, now: number): string => `<ol data-key="steps">${stepsOf(work, bot, now).map((step) => lineOf(step, work, state, now)).join('')}${present(work, now)}</ol>`
/** 펼친 작업. 누가 시켜 시작했고 그 뒤 무엇을 받았는지가 위에서 아래로 이어져 지금으로 끝난다. 그래프와 시간의 방향이 같다. */
export const story = (work: Work, bot: string, state: State, now: number): string => {
  const spot = spotOf(work), chat = spot ? `<button class="chip" data-key="talk" ${talkTo(state, bot, spot)} title="${esc(t.openChat(nameOf(bot)))}">${icon('chat')}${t.openThis}</button>` : ''
  return `<div class="story fade" data-key="story">${trail(work, bot, state, now)}<p class="tools" data-key="tools">${chat}<button class="shut" data-job="${esc(work.id)}">${t.less}${icon('chevron', 'up')}</button></p></div>`
}
