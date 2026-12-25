import { mailOf, reachBack, readMail } from '../mail/box.ts'
import type { Traced } from '../mail/handoffs.ts'
import { WINDOW } from '../mail/origin.ts'
import { type Kept, readSignal, type Signal, still } from '../orca/signal.ts'
import { get } from '../orca/reads.ts'
import type { Bot, BotFlow, Item, Lang, Letter, Next } from '../types.ts'
import { drop, put } from '../util/maps.ts'
import { messageOf, pause, pool } from '../util/run.ts'
import { nextOf } from '../work/asked.ts'
import { type LiveTalk, readChat, watchOf } from '../work/chats.ts'
import { forgetOutputs, type LiveJob, readJob } from '../work/jobs.ts'
import { linkItems } from '../work/items.ts'
import { type BotLists, ended, readAside, readBots, watchLists } from '../work/lists.ts'
import { type Plans, readPlans } from '../work/plans.ts'
import { readSessions } from '../work/sessions.ts'
import { limitsOf } from './limits.ts'
import { NOBODY, type Outside, readOutside } from './outside.ts'
import { noteTail } from './told.ts'

export type HostFlow = { host: string; planned: Plans; bots: BotLists[]; next: ReadonlyMap<string, Next | null>; limits: ReadonlyMap<string, NonNullable<BotFlow['limit']> | null>; letters: Letter[]; sessionBot: (readonly [string, string])[]; truncated: boolean; work: (LiveJob | LiveTalk)[]; past: Traced[]; outside: Outside; items: Item[] }

const BACK_MS = 2_000 // 처음에도 오래된 메시지는 이만큼만 기다린다
const activeOf = (bots: readonly BotLists[]) => bots.flatMap((bot) => bot.jobs.filter((job) => !ended(job)))
/** 지금 하는 작업을 누가 시켰는지 찾을 수 있는 데까지 메시지를 읽는다. 처음에만 기다리고, 그 뒤로는 뒤에서 채운다. */
const readLetters = async (host: string, lists: Promise<BotLists[]>, signal: Signal | null): Promise<Letter[]> => {
  // 메시지를 못 읽으면 누가 시켰는지만 비고, 봇이 지금 하는 일은 그대로 보여 준다. 컴퓨터가 꺼진 것이면 다른 읽기도 실패해 알 수 있다.
  const first = !mailOf(host).length, letters = readMail(host, get, signal).catch((error: unknown) => { console.error('메시지를 읽지 못했습니다:', messageOf(error)) })
  const [bots] = await Promise.all([lists, letters]), since = Math.min(Date.now(), ...activeOf(bots).map((job) => job.at ?? Infinity)) - WINDOW
  const back = reachBack(host, since).catch((error: unknown) => console.error('오래된 메시지를 읽지 못했습니다:', messageOf(error)))
  if (first) await Promise.race([back, pause(BACK_MS)])
  return mailOf(host)
}

const REST_MS = 12_000 // 달라진 것이 없어도 이만큼마다 한 번은 모두 살펴본다
let latest: ReadonlyMap<string, Kept & { asked: string; found: HostFlow }> = new Map()
/** 한 컴퓨터에서 고른 봇들이 지금 하는 일. 아무 에이전트도 달라지지 않았으면 앞서 읽은 것을 그대로 돌려준다. */
export const readHost = async (host: string, picked: readonly Bot[], all: readonly Bot[], lang: Lang): Promise<HostFlow> => {
  const signal = await readSignal(host) // 이것을 본 뒤에 읽어야, 읽는 사이에 달라진 것을 다음에 다시 읽는다
  const old = latest.get(host), at = Date.now(), asked = JSON.stringify([lang, picked.map(({ id, name, paused }) => [id, name, paused])])
  if (old?.asked === asked && still(old, signal, at) && at - old.at < REST_MS) return old.found
  const found = await readAll(host, picked, all, lang, signal)
  latest = signal && ![...found.bots, ...found.outside.bots].some((bot) => bot.partial || bot.asks.length) ? put(latest, host, { at, mark: signal.rev, asked, found }) : drop(latest, host) // 못 읽은 것이나 사람에게 묻는 일이 있으면 다음에 다시 살펴본다
  return found
}
/** 작업, 대화, 메시지를 읽는다. 서로 기다릴 필요가 없는 것은 함께 읽는다. */
const readAll = async (host: string, picked: readonly Bot[], all: readonly Bot[], lang: Lang, signal: Signal | null): Promise<HostFlow> => {
  const reading = readBots(host, picked, signal), sessions = readSessions(host, Date.now(), get, signal), known = readPlans(host, signal)
  const readTalks = async () => {
    const [bots, { working, asking }, plans] = await Promise.all([reading, sessions, known]), byId = new Map([...working, ...asking].map((agent) => [agent.orcaSessionId, agent]))
    const talks = bots.flatMap((bot) => bot.chats.flatMap((chat) => { const session = byId.get(chat.id); return session ? [{ bot, chat, session }] : [] }))
    return pool(talks, 6, (talk) => readChat(talk, plans, lang, noteTail, signal))
  }
  const [bots, { working, asking, names, truncated }, letters, planned, jobs, chats] = await Promise.all([
    reading, sessions, readLetters(host, reading, signal), known, reading.then((found) => pool(activeOf(found), 8, (job) => readJob(job, lang, signal))), readTalks()
  ])
  const now = Date.now(), byName = new Map(all.filter((bot) => bot.host === host).map((bot) => [bot.name, bot.id]))
  const past = bots.flatMap((bot) => bot.jobs.filter(ended)).map((job) => ({ ...job, run: null })), chatsOf = (list: readonly BotLists[]) => list.flatMap((bot) => bot.chats.map((chat) => [chat.id, bot.id] as const))
  const sessionBot = [...names.flatMap(({ id, title }) => { const bot = byName.get(title ?? ''); return id && bot ? [[id, bot] as const] : [] }), ...chatsOf(bots)]
  const outside = picked.length ? await readOutside({ host, all, sessions: { working, asking, names }, planned, lang, signal, letters, jobs: [...jobs, ...past], sessionBot, picked: new Set(picked.map((bot) => bot.id)), now }) : NOBODY, read = [...bots, ...outside.bots], seen = new Set(read.map((bot) => bot.id))
  const aside = await readAside(host, all.filter((bot) => bot.host === host && !seen.has(bot.id)))
  forgetOutputs(now)
  watchLists(host, { working, names }, read)
  watchOf(host).done(read.map((bot) => bot.id), new Set([...chats, ...outside.work].map((item) => item.id)), now)
  return {
    host, planned, bots, letters, truncated, outside, past, work: [...jobs, ...chats], next: new Map(picked.map((bot) => [bot.id, nextOf(planned.plans, bot, now)])), limits: limitsOf(bots, signal, now), items: linkItems([...read, ...aside]),
    sessionBot: [...sessionBot, ...chatsOf(outside.bots)]
  }
}
