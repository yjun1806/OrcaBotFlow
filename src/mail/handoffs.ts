import type { RawLetter } from '../orca/shapes.ts'
import type { Bot, Letter, LetterKind, Pass } from '../types.ts'
import { bodyOf, subject } from '../util/text.ts'
import type { Handed } from '../work/asked.ts'
import { limitNotice } from './notices.ts'
import { type Aliases, type Origin, originsOf } from './origin.ts'

/** 메시지의 주소를 봇으로 바꾸는 데 쓰는 작업. */
export type Traced = Origin & { dispatch?: string | null; run?: string | null }

const HOUR = 3_600_000
const KINDS: Readonly<Record<string, LetterKind>> = { question: 'question', decision_gate: 'question', handoff: 'handoff', escalation: 'trouble', worker_done: 'done' }
const kindOf = (message: RawLetter): LetterKind => (/^\s*Re:/i.test(message.subject ?? '') ? 'answer' : KINDS[message.type] ?? 'news')

/** 메시지 하나에서 달라지지 않는 것은 받을 때 한 번만 뽑아 둔다. */
export const letterOf = (message: RawLetter): Letter => {
  const limited = limitNotice(message.subject, message.body)
  return { id: message.id, from: message.from_handle, to: message.to_handle, run: message.run_id ?? null, kind: kindOf(message), at: Date.parse(message.created_at), ...(message.thread_id ? { thread: message.thread_id } : {}), ...(limited === null ? { title: subject(message.subject), body: message.body ?? null } : { title: limited, body: null, limited: true }) }
}

type Sessions = ReadonlyMap<string, string>
const SESSION = 'orca_session_id:'
/** 주소가 대화이면 그 번호. */
const chatIn = (handle: string): string | null => (handle.startsWith(SESSION) ? handle.slice(SESSION.length) : null)
/** 보낸 쪽과 받은 쪽 주소를 봇과 작업으로 바꾼다. */
export const resolver = (messages: readonly Letter[], jobs: readonly Traced[], sessionBot: Sessions) => {
  const byDispatch = new Map(jobs.flatMap((job) => (job.dispatch ? [[job.dispatch, job] as const] : [])))
  const runs = new Map(jobs.flatMap((job) => (job.run ? [[job.run, job.bot] as const] : [])))
  for (const message of messages) {
    const job = message.run ? byDispatch.get(message.to.replace(/^dispatch:/, '')) : undefined
    if (message.run && job) runs.set(message.run, job.bot)
  }
  return (handle: string, run: string | null): { bot: string | null; job: string | null } => {
    const [kind, id = ''] = handle.split(':'), job = kind === 'dispatch' ? byDispatch.get(id) : undefined
    if (kind === 'orca_session_id') return { bot: sessionBot.get(id) ?? null, job: null }
    if (job) return { bot: job.bot, job: job.id }
    return { bot: runs.get(kind === 'run' ? id : run ?? '') ?? null, job: null }
  }
}

const newestPer = <T>(items: readonly T[], keyOf: (item: T) => string): T[] => [...new Map(items.map((item) => [keyOf(item), item])).values()]

/** 봇을 부르는 이름들. 여러 봇이 「팀 이름 + 역할」로 지어졌으면 역할만으로도 부른다. */
export const aliasesOf = (bots: readonly Pick<Bot, 'id' | 'name'>[]): Map<string, string[]> => {
  const heads = bots.map((bot) => bot.name.split(' ')[0] ?? '')
  return new Map(bots.map(({ id, name }, i) => [id, name.includes(' ') && heads.filter((head) => head === heads[i]).length > 1 ? [name, name.slice((heads[i] ?? '').length + 1)] : [name]]))
}

type Known = { messages: readonly Letter[]; jobs: readonly Traced[]; sessionBot: Sessions; aliases: Aliases; now: number }
type Sent = Letter & Pick<Pass, 'job' | 'work'>
/** 메시지의 본문은 바뀌지 않으므로, 화면에 낼 모양은 한 번만 만든다. */
const shown = new WeakMap<Sent, Pass>()
const show = (item: Sent): Pass => {
  const old = shown.get(item)
  if (old) return old
  const { thread: _thread, ...rest } = item, made = { ...rest, body: bodyOf(item.body) }
  shown.set(item, made)
  return made
}
/** hint는 받은 대화에 적혀 있는 머리말, until은 언제까지 받은 것을 볼지다. */
type Asking = { hint?: Handed | null; until?: number }
export type Handoffs = { between(group: readonly string[], active: readonly string[], shown?: ReadonlySet<string>): Pass[]; byJob(id: string): Pass | null; toJob(id: string): Pass[]; byChat(id: string): { pass: Pass; answered: boolean } | null; taskOf(id: string, asking?: Asking): Pass | null }
const REPLY = new Set<LetterKind>(['answer', 'done']) // 앞서 한 말에 대한 답이라 새로 맡긴 일이 아니다
const TASK = new Set<LetterKind>(['handoff', 'question']) // Orca에서 봇이 다른 대화에 일을 맡기는 두 가지 메시지
/** 대화에 적힌 머리말은 제목 뒤에 본문이 이어지거나 중간에 잘릴 수 있어 앞머리로 맞춘다. */
const alike = (a: string, b: string) => { const [short = '', long = ''] = [a, b].map((text) => text.replace(/…$/, '').trimEnd()).toSorted((x, y) => x.length - y.length); return long.startsWith(short) }
const newest = (items: readonly Letter[]): Letter | null => items.reduce<Letter | null>((a, b) => (a && a.at >= b.at ? a : b), null)
/** 메시지에서 봇끼리 넘긴 맥락과, 작업마다 그 일을 시킨 메시지를 찾는다. */
export const handoffs = ({ messages, jobs, sessionBot, aliases, now }: Known): Handoffs => {
  const resolve = resolver(messages, jobs, sessionBot)
  // 한도에 걸렸다는 안내는 그 작업에 이미 표시되므로, 봇이 넘긴 맥락으로도 일을 시킨 메시지로도 보지 않는다.
  const all = messages.flatMap((message): Sent[] => {
    const from = resolve(message.from, message.run), to = resolve(message.to, message.run)
    return from.bot && to.bot && message.title && !message.limited ? [{ ...message, from: from.bot, to: to.bot, job: to.job, work: from.job ?? chatIn(message.from) }] : []
  }).sort((a, b) => a.at - b.at)
  const origins = originsOf(jobs, all, aliases), started = new Set([...origins.values()].map((item) => item.id))
  const between = newestPer(all.filter((item) => !started.has(item.id) && item.from !== item.to && now - item.at < HOUR), (item) => `${[item.from, item.to].sort().join()} ${item.title}`)
  const got = new Map([...Map.groupBy(all.filter((item) => item.job && !started.has(item.id)), (item) => item.job)].map(([job, items]) => [job, newestPer(items, (item) => item.title).sort((a, b) => a.at - b.at).slice(-2)]))
  // 받는 쪽 주소가 대화가 아니면, 그 메시지에 답한 대화가 받은 것이다. 답은 어느 메시지의 답인지를 함께 적는다.
  const tasks = messages.filter((item) => TASK.has(item.kind) && item.title && !item.limited && chatIn(item.from)), sent = new Map(tasks.map((item) => [item.id, item])), answerer = new Map(messages.flatMap((item) => { const chat = chatIn(item.from), task = item.thread ? sent.get(item.thread) : undefined; return chat && task && item.from !== task.from ? [[task.id, chat] as const] : [] }))
  const taker = (item: Letter) => chatIn(item.to) ?? answerer.get(item.id) ?? null, taken = Map.groupBy(tasks, taker), given = Map.groupBy(tasks, (item) => chatIn(item.from))
  const passes = new Map<string, Sent>()
  /** 메시지 하나를 봇끼리 넘긴 일로 바꾼다. 같은 메시지는 늘 같은 것을 돌려준다. */
  const passOf = (item: Letter, from: string, to: string): Sent => {
    const key = `${item.id} ${to}`, old = passes.get(key), made = old ?? { ...item, from, to, job: null, work: chatIn(item.from) }
    if (!old) passes.set(key, made)
    return made
  }
  return {
    /** 한 그룹 안에서 지금 일하는 봇이 마지막으로 넘겨받은 것만 시간 순으로 고른다. shown은 하는 일에 이미 적힌 메시지다. */
    between: (group, active, shown = new Set()) => active.flatMap((bot) => between.filter((item) => item.to === bot && !shown.has(item.id) && group.includes(item.from)).sort((a, b) => a.at - b.at).slice(-2)).sort((a, b) => a.at - b.at).slice(-6).map(show),
    byJob: (id) => { const found = origins.get(id); return found ? show(found) : null },
    toJob: (id) => (got.get(id) ?? []).map(show),
    /** 대화 하나가 다른 봇에게 마지막으로 받은 일. answered는 그 뒤에 답을 보냈다는 뜻이다. 어느 봇인지 모르는 대화에서 온 것이 더 새것이면, 지금은 그 일을 하는 중일 수 있어 비운다. */
    byChat: (id) => {
      const own = sessionBot.get(id), address = `${SESSION}${id}`, sender = (item: Letter) => resolve(item.from, item.run).bot
      const last = own ? newest(messages.filter((item) => item.to === address && item.title && !item.limited && !REPLY.has(item.kind) && (chatIn(item.from) || sender(item)) && sender(item) !== own)) : null, from = last && sender(last)
      return own && last && from ? { pass: show(passOf(last, from, own)), answered: messages.some((item) => item.from === address && item.to === last.from && item.at > last.at) } : null
    },
    /** 대화 하나가 맡은 일. 같은 봇의 다른 대화가 나눠 준 것도 본다. 대화에 머리말이 적혀 있으면 그 메시지를, 없으면 마지막으로 받은 것을 고른다. 이 대화가 먼저 일을 맡긴 대화에서 온 것은 되물은 것이라 뺀다. */
    taskOf: (id, { hint = null, until = Infinity } = {}) => {
      const own = sessionBot.get(id), noted = hint ? newest((given.get(hint.chat) ?? []).filter((item) => (taker(item) ?? id) === id && alike(item.title, hint.title))) : null
      const mine = given.get(id) ?? [], back = (item: Letter) => mine.some((other) => other.at < item.at && taker(other) === chatIn(item.from))
      const last = noted ?? newest((taken.get(id) ?? []).filter((item) => item.at <= until && item.from !== `${SESSION}${id}` && !back(item))), from = last && resolve(last.from, last.run).bot
      return own && last && from ? show(passOf(last, from, own)) : null
    }
  }
}
