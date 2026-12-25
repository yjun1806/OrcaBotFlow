import type { RawLetter } from '../orca/shapes.ts'
import type { Bot, Letter, LetterKind, Pass } from '../types.ts'
import { bodyOf, subject } from '../util/text.ts'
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
  return { id: message.id, from: message.from_handle, to: message.to_handle, run: message.run_id ?? null, kind: kindOf(message), at: Date.parse(message.created_at), ...(limited === null ? { title: subject(message.subject), body: message.body ?? null } : { title: limited, body: null, limited: true }) }
}

type Sessions = ReadonlyMap<string, string>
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
/** 메시지의 본문은 바뀌지 않으므로, 화면에 낼 모양은 한 번만 만든다. */
const shown = new WeakMap<Pass, Pass>()
const show = (item: Pass): Pass => {
  const old = shown.get(item)
  if (old) return old
  const made = { ...item, body: bodyOf(item.body) }
  shown.set(item, made)
  return made
}
const passOf = (item: Letter, from: string, to: string): Pass => ({ ...item, from, to, job: null })
export type Handoffs = { between(group: readonly string[], active: readonly string[]): Pass[]; byJob(id: string): Pass | null; toJob(id: string): Pass[]; byChat(id: string): { pass: Pass; answered: boolean } | null }
const REPLY = new Set<LetterKind>(['answer', 'done']) // 앞서 한 말에 대한 답이라 새로 맡긴 일이 아니다
/** 메시지에서 봇끼리 넘긴 맥락과, 작업마다 그 일을 시킨 메시지를 찾는다. */
export const handoffs = ({ messages, jobs, sessionBot, aliases, now }: Known): Handoffs => {
  const resolve = resolver(messages, jobs, sessionBot)
  // 한도에 걸렸다는 안내는 그 작업에 이미 표시되므로, 봇이 넘긴 맥락으로도 일을 시킨 메시지로도 보지 않는다.
  const all = messages.flatMap((message): Pass[] => {
    const from = resolve(message.from, message.run), to = resolve(message.to, message.run)
    return from.bot && to.bot && message.title && !message.limited ? [{ ...message, from: from.bot, to: to.bot, job: to.job }] : []
  }).sort((a, b) => a.at - b.at)
  const origins = originsOf(jobs, all, aliases), started = new Set([...origins.values()].map((item) => item.id))
  const between = newestPer(all.filter((item) => !started.has(item.id) && item.from !== item.to && now - item.at < HOUR), (item) => `${[item.from, item.to].sort().join()} ${item.title}`)
  const got = new Map([...Map.groupBy(all.filter((item) => item.job && !started.has(item.id)), (item) => item.job)].map(([job, items]) => [job, newestPer(items, (item) => item.title).sort((a, b) => a.at - b.at).slice(-2)]))
  return {
    /** 한 그룹 안에서 지금 일하는 봇이 마지막으로 넘겨받은 것만 시간 순으로 고른다. */
    between: (group, active) => active.flatMap((bot) => between.filter((item) => item.to === bot && group.includes(item.from)).sort((a, b) => a.at - b.at).slice(-2)).sort((a, b) => a.at - b.at).slice(-6).map(show),
    byJob: (id) => { const found = origins.get(id); return found ? show(found) : null },
    toJob: (id) => (got.get(id) ?? []).map(show),
    /** 대화 하나가 다른 봇에게 마지막으로 받은 일. answered는 그 뒤에 답을 보냈다는 뜻이다. 어느 봇인지 모르는 대화에서 온 것이 더 새것이면, 지금은 그 일을 하는 중일 수 있어 비운다. */
    byChat: (id) => {
      const own = sessionBot.get(id), address = `orca_session_id:${id}`, sender = (item: Letter) => resolve(item.from, item.run).bot
      const last = own ? messages.filter((item) => item.to === address && item.title && !item.limited && !REPLY.has(item.kind) && (item.from.startsWith('orca_session_id:') || sender(item)) && sender(item) !== own).reduce<Letter | null>((a, b) => (a && a.at >= b.at ? a : b), null) : null, from = last && sender(last)
      return own && last && from ? { pass: show(passOf(last, from, own)), answered: messages.some((item) => item.from === address && item.to === last.from && item.at > last.at) } : null
    }
  }
}
