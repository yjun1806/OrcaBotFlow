import { mailOf, reachBack, readMail } from '../mail/box.ts'
import type { Traced } from '../mail/handoffs.ts'
import { WINDOW } from '../mail/origin.ts'
import { isAway } from '../orca/reach.ts'
import { roomNow } from '../orca/room.ts'
import { type Kept, readSignal, type Signal, still } from '../orca/signal.ts'
import { get } from '../orca/reads.ts'
import type { Bot, BotFlow, Lang, Letter, Next } from '../types.ts'
import { drop, put } from '../util/maps.ts'
import { messageOf, pool } from '../util/run.ts'
import { nextOf } from '../work/asked.ts'
import { type LiveTalk, readChat, watchOf } from '../work/chats.ts'
import { type LiveJob, readJob } from '../work/jobs.ts'
import { type BotLists, ended, readBot, watchLists } from '../work/lists.ts'
import { type Plans, readPlans } from '../work/plans.ts'
import { readSessions } from '../work/sessions.ts'
import { noteTail } from './told.ts'

export type HostFlow = { host: string; planned: Plans; bots: BotLists[]; next: ReadonlyMap<string, Next | null>; limits: ReadonlyMap<string, NonNullable<BotFlow['limit']> | null>; letters: Letter[]; sessionBot: (readonly [string, string])[]; truncated: boolean; work: (LiveJob | LiveTalk)[]; past: Traced[] }

const activeOf = (bots: readonly BotLists[]) => bots.flatMap((bot) => bot.jobs.filter((job) => !ended(job)))
/** 지금 하는 작업을 누가 시켰는지 찾을 수 있는 데까지 메시지를 읽는다. 처음에만 기다리고, 그 뒤로는 뒤에서 채운다. */
const readLetters = async (host: string, lists: Promise<BotLists[]>, signal: Signal | null): Promise<Letter[]> => {
  // 메시지를 못 읽으면 누가 시켰는지만 비고, 봇이 지금 하는 일은 그대로 보여 준다.
  const first = !mailOf(host).length, letters = readMail(host, get, signal).catch((error: unknown) => { if (isAway(error)) throw error; console.error('메시지를 읽지 못했습니다:', messageOf(error)) })
  const [bots] = await Promise.all([lists, letters]), since = Math.min(Date.now(), ...activeOf(bots).map((job) => job.at ?? Infinity)) - WINDOW
  const back = reachBack(host, since).catch((error: unknown) => console.error('오래된 메시지를 읽지 못했습니다:', messageOf(error)))
  if (first) await back
  return mailOf(host)
}

/** 자기 대화가 사용 한도에 걸려 멈춘 봇. 대화 여럿이 걸렸으면 지금 이어서 할 수 있는 것을, 없으면 Orca의 앱처럼 가장 먼저 풀리는 것을 고른다. */
export const limitsOf = (bots: readonly Pick<BotLists, 'id' | 'host' | 'chats'>[], signal: Signal | null, now: number, room = roomNow) => new Map(bots.map(({ id, host, chats }) => {
  const found = chats.flatMap((chat) => { const limit = signal?.limit(chat.id, now), since = signal?.at(chat.id) ?? null; return limit ? [{ ...limit, since, ...(room({ host, session: chat.id, limit, since }, now) ? { open: true } : {}) }] : [] })
  return [id, found.sort((a, b) => Number(!!b.open) - Number(!!a.open) || a.at - b.at)[0] ?? null] as const
}))

const REST_MS = 12_000 // 달라진 것이 없어도 이만큼마다 한 번은 모두 살펴본다
let latest: ReadonlyMap<string, Kept & { asked: string; found: HostFlow }> = new Map()
/** 한 컴퓨터에서 고른 봇들이 지금 하는 일. 아무 에이전트도 달라지지 않았으면 앞서 읽은 것을 그대로 돌려준다. */
export const readHost = async (host: string, picked: readonly Bot[], all: readonly Bot[], lang: Lang): Promise<HostFlow> => {
  const signal = await readSignal(host) // 이것을 본 뒤에 읽어야, 읽는 사이에 달라진 것을 다음에 다시 읽는다
  const old = latest.get(host), at = Date.now(), asked = JSON.stringify([lang, picked.map(({ id, name }) => [id, name])])
  if (old?.asked === asked && still(old, signal, at) && at - old.at < REST_MS) return old.found
  const found = await readAll(host, picked, all, lang, signal)
  latest = signal && !found.bots.some((bot) => bot.partial || bot.asks.length) ? put(latest, host, { at, mark: signal.rev, asked, found }) : drop(latest, host) // 못 읽은 것이나 사람에게 묻는 일이 있으면 다음에 다시 살펴본다
  return found
}
/** 작업, 대화, 메시지를 읽는다. 서로 기다릴 필요가 없는 것은 함께 읽는다. */
const readAll = async (host: string, picked: readonly Bot[], all: readonly Bot[], lang: Lang, signal: Signal | null): Promise<HostFlow> => {
  const reading = pool(picked, 8, (bot) => readBot(bot, signal)), sessions = readSessions(host, Date.now(), get, signal), known = readPlans(host, signal)
  const readTalks = async () => {
    const [bots, { working }, plans] = await Promise.all([reading, sessions, known]), byId = new Map(working.map((agent) => [agent.orcaSessionId, agent]))
    const talks = bots.flatMap((bot) => bot.chats.flatMap((chat) => { const session = byId.get(chat.id); return session ? [{ bot, chat, session }] : [] }))
    return pool(talks, 6, (talk) => readChat(talk, plans, lang, noteTail, signal))
  }
  const [bots, { working, names, truncated }, letters, planned, jobs, chats] = await Promise.all([
    reading, sessions, readLetters(host, reading, signal), known, reading.then((found) => pool(activeOf(found), 8, (job) => readJob(job, lang, signal))), readTalks()
  ])
  watchLists(host, { working, names }, bots)
  const now = Date.now(), byName = new Map(all.filter((bot) => bot.host === host).map((bot) => [bot.name, bot.id]))
  watchOf(host).done(bots.map((bot) => bot.id), new Set(chats.map((chat) => chat.id)), now)
  return {
    host, planned, bots, letters, truncated, work: [...jobs, ...chats], next: new Map(bots.map((bot) => [bot.id, nextOf(planned.plans, bot.id, now)])), limits: limitsOf(bots, signal, now),
    sessionBot: [...names.flatMap(({ id, title }) => { const bot = byName.get(title ?? ''); return id && bot ? [[id, bot] as const] : [] }), ...bots.flatMap((bot) => bot.chats.map((chat) => [chat.id, bot.id] as const))],
    past: bots.flatMap((bot) => bot.jobs.filter(ended)).map((job) => ({ ...job, run: null }))
  }
}
