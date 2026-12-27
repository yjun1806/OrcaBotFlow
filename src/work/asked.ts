import type { Asked, AskedKind, Bot, Next } from '../types.ts'
import { limitNotice } from '../mail/notices.ts'
import { put } from '../util/maps.ts'
import { bodyOf, mask, spoken, subject } from '../util/text.ts'
import { channelOf } from './channel.ts'

export type Plan = { id: string; bot: string; name: string; prompt: string; enabled: boolean; checks: boolean; next: number }
export type Run = { plan: string; chat: string; at: number }

// 봇의 대화가 무엇 때문에 움직이는지 가른다. 예약, 사람이 직접 시킨 일, 맡긴 작업의 보고, 다른 곳에서 온 메시지.
const MAIL = /^─+ From: [^\n]*?\((\w+)\) ─+\s*Subject: ([^\n]*)/gm
const BUNDLE = /^\[Orca: \d+ messages?\b[^\]\n]*\]\s*/ // 메시지 여럿을 한 번에 받은 것
const AUTO = /^(?:\/[^\s\/]+\s*$|\/(?:model|compact|effort|config|resume|rename|add-dir|permissions|agents|mcp|plugin|memory|export|theme|color)\s|Orca: |Continue where you left off\.|This session is being continued from|\[Request interrupted|\[Orca: [^\]\n]*\]\s*$|<(?:task-notification|system-reminder|local-command|command-)[\w-]*>)/ // 덧붙인 말이 없는 명령과 에이전트의 설정을 바꾸는 명령, Orca와 에이전트의 자동 안내, 끊긴 뒤 이어 하라는 말. 누가 시킨 일이 아니다
const ITEM = /^─+ From: ORCA:ITEMS [\s\S]*?\(item \d+ "(.+?)"\)/ // 할 일이 바뀌었다고 Orca가 보내는 안내. 정해진 영어 문장이라 할 일의 이름만 쓴다
const PICTURE = /\[image(?: #\d+)?\]/gi // 글 안의 자리는 번호와 함께, 붙인 그림은 번호 없이 끝에 한 번 더 적힌다
/** 붙인 그림의 수. Orca는 그림 대신 자리만 알려 준다. */
const picturesIn = (text: string): number => { const found = text.match(PICTURE) ?? [], numbered = new Set(found.filter((item) => item.includes('#')).map((item) => item.toLowerCase())).size; return Math.max(numbered, found.filter((item) => !item.includes('#')).length) }
const NOTE = /^(?:\[Orca: [^\]\n]*\]\s*)+/, MATE = /teammates? your owner shared you with/, OWNER = 'this message is from your owner, in ' // 말 앞에 붙는 Orca의 안내. 봇을 함께 쓰는 사람의 대화이면 그렇게 적혀 있고, 거기에 내가 한 말도 따로 적혀 있다
const GIVEN = /^\[Orca: your owner just handed you the workspace ([^\n]+?) \(id:/, WORDS = "Your owner's words:" // 공간을 봇에게 넘길 때 Orca가 대신 보내는 안내. 목표를 적었으면 맨 끝에 있다
const LONG = 250 // 사람이 채팅에 직접 쓰는 말은 대부분 이보다 짧다
const SIGN = 180 // Orca가 목록에 적어 주는 마지막 말은 줄바꿈 없이 앞 200자뿐이다
const HEAD = 60 // Orca가 앞부분만 주는 때가 있어 예약의 지시문은 앞머리로 맞춰 본다
const flat = (text: string) => text.replace(/\s+/g, ' ').trim()

const heads = new WeakMap<Plan, string>()
/** 예약의 지시문은 길어서, 앞머리는 예약마다 한 번만 뽑는다. */
const headOf = (plan: Plan): string => {
  const head = heads.get(plan) ?? flat(plan.prompt).slice(0, HEAD)
  heads.set(plan, head)
  return head
}
/** 첫 문단에 다 담기지 않은 말의 전문. 다 담겼으면 없다. */
export const moreOf = ({ text, body }: Pick<Asked, 'text' | 'body'>): string | null => (body && body.replace(/\s+/g, ' ') !== text ? body : null)
const firstLine = (text: string) => mask(text.trim().split('\n')[0], 60)
const said = (kind: AskedKind, text: string): Omit<Asked, 'sign'> => ({ kind, title: firstLine(text), text: spoken(text), at: null, ...(kind === 'direct' ? { body: bodyOf(text) } : {}) })

/** 사람이 입력 칸에 쓴 말. 그림을 붙인 것은 길어도 사람이 쓴 것이 분명하다. */
const typed = (text: string): Omit<Asked, 'sign'> => { const pictures = picturesIn(text), words = text.replace(PICTURE, ' ').trim(); return { ...said('direct', words), ...(pictures ? { pictures } : words.length > LONG ? { long: true } : {}) } }

type Heard = { texts: readonly (string | null | undefined)[]; bot: string; chat: string; plans: readonly Plan[]; runs: readonly Run[] }
/** texts는 봇이 받은 말로, 새것이 앞이다. 누가 시킨 일이 아닌 것은 건너뛴다. */
export const askedOf = ({ texts, ...where }: Heard): Asked | null => {
  const text = texts.find((item) => item?.trim() && !AUTO.test(item.trim()))
  return text ? { ...sortOut(text, where), sign: flat(text).slice(0, SIGN) } : null
}
/** 넘겨받은 공간. 적은 목표가 있으면 그 말을, 없으면 공간의 이름을 쓴다. */
const givenIn = (text: string): string | null => { const name = GIVEN.exec(text.trimStart())?.[1], at = text.indexOf(WORDS); return name === undefined ? null : at < 0 ? name : text.slice(at + WORDS.length).trim() || name }
const sortOut = (text: string, { bot, chat, plans, runs }: Omit<Heard, 'texts'>): Omit<Asked, 'sign'> => {
  const line = flat(text), plan = plans.find((item) => { const head = item.bot === bot ? headOf(item) : ''; return head && line.startsWith(head) })
  if (plan) return { kind: 'schedule', title: mask(plan.name, 60), text: spoken(text), at: Math.max(0, ...runs.filter((run) => run.plan === plan.id && run.chat === chat).map((run) => run.at)) || null }
  const letter = text.replace(BUNDLE, ''), mail = letter.startsWith('─') ? [...letter.matchAll(MAIL)].at(-1) : null
  if (mail) { const title = limitNotice(mail[2], letter.slice(mail.index)) ?? subject(ITEM.exec(mail[0])?.[1] ?? mail[2]); return { kind: mail[1] === 'worker_done' ? 'report' : 'message', title, text: title, at: null, ...(/^\s*Re:/i.test(mail[2] ?? '') ? { reply: true } : {}) } }
  const given = givenIn(text)
  if (given) return said('direct', given)
  const channel = channelOf(text), note = text.match(NOTE)?.[0] ?? '', words = text.slice(note.length)
  return channel ? said(channel.mine ? 'direct' : 'message', channel.text) : note.includes(OWNER) ? { ...typed(words), mine: true } : MATE.test(note) ? said('message', words) : typed(words)
}

/** 다른 대화가 맡긴 일의 머리말. Orca가 보낸 대화의 번호를 함께 적는다. */
export type Handed = { chat: string; title: string }
const SENT = /^─+ From: [^\n]*?\(orca_session_id:([\w-]+)\) \((\w+)\) ─+\s*Subject: ([^\n]*)/gm
/** 받은 말 가운데 다른 대화가 맡긴 마지막 일. 답과 보고는 새로 맡긴 일이 아니다. */
export const handedIn = (texts: readonly (string | null | undefined)[]): Handed | null => texts.flatMap((text) => [...(text ?? '').replace(BUNDLE, '').matchAll(SENT)].reverse().flatMap(([, chat = '', kind, title = '']) => (kind === 'worker_done' || /^\s*Re:/i.test(title) || !title.trim() ? [] : [{ chat, title: subject(title) }])))[0] ?? null

/** 다음 예약. 조건을 먼저 확인하는 예약은 대부분 건너뛰고, 일시정지한 봇의 예약은 실행되지 않으므로 알리지 않는다. */
export const nextOf = (plans: readonly Omit<Plan, 'id' | 'prompt'>[], { id, paused }: Pick<Bot, 'id' | 'paused'>, now: number): Next | null => plans.filter((plan) => !paused && plan.bot === id && plan.enabled && !plan.checks && plan.next > now)
  .map((plan) => ({ at: plan.next, title: mask(plan.name, 60) })).sort((a, b) => a.at - b.at)[0] ?? null

const WATCH_MS = 15_000
/** 직접 시킨 일은 시작한 때가 기록에 없다. 계속 지켜보던 봇이 새로 움직인 때만 시각을 안다. */
export const watcher = () => {
  let bots: ReadonlyMap<string, number> = new Map(), asks: ReadonlyMap<string, { asked: Asked; at: number | null }> = new Map(), tasks: ReadonlyMap<string, Handed> = new Map()
  return {
    /** 맡은 일의 머리말. 대화가 길어져 읽는 범위를 벗어나도 앞서 본 것을 기억한다. */
    task: (chat: string, found: Handed | null): Handed | null => { if (found) tasks = put(tasks, chat, found); return found ?? tasks.get(chat) ?? null },
    /** 앞부분만 받은 말을, 앞서 온전히 받은 적이 있으면 그것으로 바꾼다. */
    recall: (chat: string, asked: Asked | null): Asked | null => { const old = asks.get(chat)?.asked; return old && asked && old.sign === asked.sign ? old : asked },
    startOf: ({ bot, chat, asked }: { bot: string; chat: string; asked: Asked }, now: number): number | null => {
      const old = asks.get(chat), at = old && old.asked.sign === asked.sign ? old.at : now - (bots.get(bot) ?? 0) < WATCH_MS ? now : null
      asks = put(asks, chat, { asked, at })
      return at
    },
    done: (seen: readonly string[], working: ReadonlySet<string>, now: number): void => {
      bots = new Map([...bots, ...seen.map((bot) => [bot, now] as const)])
      asks = new Map([...asks].filter(([chat]) => working.has(chat)))
      tasks = new Map([...tasks].filter(([chat]) => working.has(chat)))
    }
  }
}
