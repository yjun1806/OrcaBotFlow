import type { Handoffs, Traced } from '../mail/handoffs.ts'
import { resolver } from '../mail/handoffs.ts'
import { get, type Reader, READS } from '../orca/reads.ts'
import type { Signal } from '../orca/signal.ts'
import type { Bot, BotFlow, Lang, Letter, Pass, Work } from '../types.ts'
import { put, tail } from '../util/maps.ts'
import { messageOf, pool } from '../util/run.ts'
import { type LiveTalk, readChat } from '../work/chats.ts'
import { type LiveJob, readJob } from '../work/jobs.ts'
import { type BotLists, ended, readBot } from '../work/lists.ts'
import type { Plans } from '../work/plans.ts'
import type { Sessions } from '../work/sessions.ts'
import { limitsOf } from './limits.ts'

// 고른 봇이 어느 그룹에도 없는 봇에게 맡긴 일. 맡긴 메시지가 있을 때만, 그것을 받은 봇만 읽는다.
type Limits = ReadonlyMap<string, NonNullable<BotFlow['limit']> | null>
/** 그룹에 없지만 고른 봇의 메시지를 받은 봇. limits는 대화마다, links는 작업과 그것을 나눠 준 대화다. */
export type Outside = { bots: BotLists[]; work: (LiveJob | LiveTalk)[]; past: Traced[]; limits: Limits; links: ReadonlyMap<string, string> }
export const NOBODY: Outside = { bots: [], work: [], past: [], limits: new Map(), links: new Map() }

const FAR = 12 * 3_600_000 // 이보다 오래된 메시지는 지금 하는 일과 이어졌다고 보기 어렵다
const LATE = 60_000, SESSION = 'orca_session_id:'
type Sent = { letters: readonly Letter[]; jobs: readonly Traced[]; sessionBot: readonly (readonly [string, string])[]; picked: ReadonlySet<string>; now: number }
/** 고른 봇이 고르지 않은 쪽에 보낸 메시지를 받은 대화와, 처음 받은 때. */
export const sentOut = ({ letters, jobs, sessionBot, picked, now }: Sent): ReadonlyMap<string, number> => {
  const resolve = resolver(letters, jobs, new Map(sessionBot)), mine = ({ bot }: { bot: string | null }) => !!bot && picked.has(bot)
  const out = letters.filter((item) => now - item.at < FAR && item.to.startsWith(SESSION) && !mine(resolve(item.to, null)) && mine(resolve(item.from, item.run)))
  return new Map(out.toSorted((a, b) => b.at - a.at).map((item) => [item.to.slice(SESSION.length), item.at])) // 뒤에 넣은 이른 때가 남는다
}

let owners: ReadonlyMap<string, string | null> = new Map() // 대화의 주인은 바뀌지 않는다. 봇의 것이 아니면 null이다
/** 대화가 어느 봇의 것인지. 봇의 대화는 그 봇의 공간에 놓이므로, 처음 보는 대화가 있을 때만 공간의 목록을 한 번 읽는다. */
const ownersOf = async (host: string, chats: readonly string[], { working, asking, names }: Pick<Sessions, 'working' | 'asking' | 'names'>, all: readonly Bot[], read: Reader): Promise<Map<string, string>> => {
  const where = new Map([...names.map(({ id, where }) => [id, where] as const), ...[...working, ...asking].map((agent) => [agent.orcaSessionId, agent.worktreeId] as const)]), fresh = chats.filter((chat) => !owners.has(chat) && where.get(chat))
  if (fresh.length) {
    const { worktrees } = await read(READS.spaces(), host), homes = new Map(worktrees.flatMap(({ worktreeId, bot, botHome }) => (bot && botHome ? [[worktreeId, bot] as const] : []))), byName = new Map(all.filter((bot) => bot.host === host).map((bot) => [bot.name, bot.id]))
    owners = tail(fresh.reduce((map, chat) => put(map, chat, byName.get(homes.get(where.get(chat) ?? '') ?? '') ?? null), owners), 500)
  }
  return new Map(chats.flatMap((chat) => { const bot = owners.get(chat); return bot ? [[chat, bot] as const] : [] }))
}
/** 작업을 나눠 준 대화. 작업에는 대화의 제목만 적혀 있어, 같은 제목이 하나뿐일 때만 안다. 홈 대화는 여러 일을 함께 다뤄 어느 메시지에서 나온 작업인지 알 수 없다. */
const chatOf = ({ chats }: Pick<BotLists, 'chats'>, title: string | null | undefined): string | null => {
  const [chat, other] = title ? chats.filter((item) => item.title === title) : []
  return chat && !other && !chat.home ? chat.id : null
}

type Where = Sent & { host: string; all: readonly Bot[]; sessions: Pick<Sessions, 'working' | 'asking' | 'names'>; planned: Plans; lang: Lang; signal: Signal | null }
/** 메시지를 받은 봇의 대화와, 받은 뒤에 시작한 작업을 읽는다. 읽지 못해도 고른 봇은 그대로 보인다. */
export const readOutside = async ({ host, all, sessions, planned, lang, signal, ...sent }: Where, read: Reader = get): Promise<Outside> => {
  const since = sentOut(sent)
  if (!since.size) return NOBODY
  try {
    const owned = await ownersOf(host, [...since.keys()], sessions, all, read), ids = new Set(owned.values()), byId = new Map([...sessions.working, ...sessions.asking].map((agent) => [agent.orcaSessionId, agent]))
    const bots = await pool(all.filter((bot) => ids.has(bot.id) && !sent.picked.has(bot.id)), 4, (bot) => readBot(bot, signal)), first = (bot: BotLists) => Math.min(...bot.chats.map((chat) => since.get(chat.id) ?? Infinity))
    const talks = bots.flatMap((bot) => bot.chats.flatMap((chat) => { const session = since.has(chat.id) && byId.get(chat.id); return session ? [{ bot, chat, session }] : [] })), jobs = bots.flatMap((bot) => bot.jobs.filter((job) => !ended(job) && (job.at ?? 0) >= first(bot) - LATE))
    const [chats, works] = await Promise.all([pool(talks, 4, (talk) => readChat(talk, planned, lang, undefined, signal)), pool(jobs, 4, (job) => readJob(job, lang, signal))])
    return {
      bots, work: [...works, ...chats], past: bots.flatMap((bot) => bot.jobs.filter(ended)).map((job) => ({ ...job, run: null })),
      limits: limitsOf(bots.flatMap((bot) => bot.chats.filter((chat) => since.has(chat.id)).map((chat) => ({ id: chat.id, host, chats: [chat] }))), signal, sent.now),
      links: new Map(bots.flatMap((bot) => bot.jobs.flatMap((job) => { const chat = chatOf(bot, job.source); return chat ? [[job.id, chat] as const] : [] })))
    }
  } catch (error) {
    console.error('그룹 밖의 봇을 읽지 못했습니다:', messageOf(error))
    return NOBODY
  }
}

/** 대화가 지금 하는 일이 그 메시지로 맡긴 것인지. 사람이 시킨 일이나 예약이면 아니다. 답을 보낸 뒤이거나 여러 일을 함께 다루는 홈 대화라면, 그 메시지를 다루고 있을 때만 맞다. */
const onIt = ({ asked, home }: Pick<Work, 'asked' | 'home'>, { pass, answered }: { pass: Pass; answered: boolean }) => asked?.kind !== 'direct' && asked?.kind !== 'schedule' && ((!answered && !home) || (asked?.kind === 'message' && asked.text.startsWith(pass.title.replace(/…$/, ''))))
const DONE = new Set(['wait', 'gone']) // 맡은 일을 마치고 다음 지시를 기다리는 것
const running = ({ doing }: Pick<Work, 'doing'>) => !!doing && !DONE.has(doing.kind)

/** 그룹의 봇이 그룹 밖에 맡긴 일을 하는 봇. 맡긴 일만 남기고, 그 봇이 따로 하는 일은 넣지 않는다. */
export const outsideOf = (members: readonly string[], { bots, work, limits, links }: Outside, { byJob, byChat, toJob }: Pick<Handoffs, 'byJob' | 'byChat' | 'toJob'>): BotFlow[] => {
  const handed = (chat: string | null | undefined) => { const found = chat ? byChat(chat) : null; return found && members.includes(found.pass.from) ? found : null }
  const given = (item: LiveJob | LiveTalk): Work[] => {
    if (!running(item)) return []
    if (item.kind === 'chat') { const { run: _run, bot: _bot, host: _host, source: _source, sign: _sign, ...rest } = item, found = handed(item.id); return found && onIt(item, found) ? [{ ...rest, title: found.pass.title, at: found.pass.at, asked: null, by: found.pass, got: [] }] : [] } // 대화의 제목은 보낸 봇의 이름을 되풀이한다
    const { run: _run, bot: _bot, host: _host, source: _source, ...rest } = item, known = byJob(item.id), from = handed(links.get(item.id))?.pass, by = known ?? (from && from.at <= (item.at ?? 0) + LATE ? from : null)
    return by && members.includes(by.from) ? [{ ...rest, by, got: toJob(item.id) }] : []
  }
  return bots.flatMap(({ id, seen, asks, chats }): BotFlow[] => {
    const open = new Set(chats.filter((chat) => !chat.home && handed(chat.id)?.answered === false).map((chat) => chat.id)), works = work.filter((item) => item.bot === id).flatMap(given), mine = asks.filter((ask) => ask.chat && open.has(ask.chat)), limit = [...open].flatMap((chat) => limits.get(chat) ?? [])[0] ?? null
    return works.length || mine.length || limit ? [{ id, seen, asks: mine, waits: [], held: 0, next: null, limit, work: works }] : []
  })
}
