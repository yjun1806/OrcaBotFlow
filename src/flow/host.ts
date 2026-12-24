import { mailOf, reachBack, readMail } from '../mail/box.ts'
import type { Traced } from '../mail/handoffs.ts'
import { WINDOW } from '../mail/origin.ts'
import { isAway } from '../orca/reach.ts'
import type { Bot, Lang, Letter, Next } from '../types.ts'
import { messageOf, pool } from '../util/run.ts'
import { nextOf } from '../work/asked.ts'
import { type LiveTalk, readChat, watchOf } from '../work/chats.ts'
import { type LiveJob, readJob } from '../work/jobs.ts'
import { type BotLists, ended, readBot, watchLists } from '../work/lists.ts'
import { type Plans, readPlans } from '../work/plans.ts'
import { readSessions } from '../work/sessions.ts'
import { noteTail } from './told.ts'

export type HostFlow = { host: string; planned: Plans; bots: BotLists[]; next: ReadonlyMap<string, Next | null>; letters: Letter[]; sessionBot: (readonly [string, string])[]; truncated: boolean; work: (LiveJob | LiveTalk)[]; past: Traced[] }

const activeOf = (bots: readonly BotLists[]) => bots.flatMap((bot) => bot.jobs.filter((job) => !ended(job)))
/** 지금 하는 작업을 누가 시켰는지 찾을 수 있는 데까지 메시지를 읽는다. 처음에만 기다리고, 그 뒤로는 뒤에서 채운다. */
const readLetters = async (host: string, lists: Promise<BotLists[]>): Promise<Letter[]> => {
  // 메시지를 못 읽으면 누가 시켰는지만 비고, 봇이 지금 하는 일은 그대로 보여 준다.
  const first = !mailOf(host).length, letters = readMail(host).catch((error: unknown) => { if (isAway(error)) throw error; console.error('메시지를 읽지 못했습니다:', messageOf(error)) })
  const [bots] = await Promise.all([lists, letters]), since = Math.min(Date.now(), ...activeOf(bots).map((job) => job.at ?? Infinity)) - WINDOW
  const back = reachBack(host, since).catch((error: unknown) => console.error('오래된 메시지를 읽지 못했습니다:', messageOf(error)))
  if (first) await back
  return mailOf(host)
}

/** 한 컴퓨터에서 고른 봇들의 작업, 대화, 메시지를 읽는다. 서로 기다릴 필요가 없는 것은 함께 읽는다. */
export const readHost = async (host: string, picked: readonly Bot[], all: readonly Bot[], lang: Lang): Promise<HostFlow> => {
  const reading = pool(picked, 8, readBot), sessions = readSessions(host), known = readPlans(host)
  const readTalks = async () => {
    const [bots, { working }, plans] = await Promise.all([reading, sessions, known]), byId = new Map(working.map((agent) => [agent.orcaSessionId, agent]))
    const talks = bots.flatMap((bot) => bot.chats.flatMap((chat) => { const session = byId.get(chat.id); return session ? [{ bot, chat, session }] : [] }))
    return pool(talks, 6, (talk) => readChat(talk, plans, lang, noteTail))
  }
  const [bots, { working, names, truncated }, letters, planned, jobs, chats] = await Promise.all([
    reading, sessions, readLetters(host, reading), known, reading.then((found) => pool(activeOf(found), 8, (job) => readJob(job, lang))), readTalks()
  ])
  watchLists(host, working, bots)
  const now = Date.now(), byName = new Map(all.filter((bot) => bot.host === host).map((bot) => [bot.name, bot.id]))
  watchOf(host).done(bots.map((bot) => bot.id), new Set(chats.map((chat) => chat.id)), now)
  return {
    host, planned, bots, letters, truncated, work: [...jobs, ...chats], next: new Map(bots.map((bot) => [bot.id, nextOf(planned.plans, bot.id, now)])),
    sessionBot: [...names.flatMap(({ id, title }) => { const bot = byName.get(title ?? ''); return id && bot ? [[id, bot] as const] : [] }), ...bots.flatMap((bot) => bot.chats.map((chat) => [chat.id, bot.id] as const))],
    past: bots.flatMap((bot) => bot.jobs.filter(ended)).map((job) => ({ ...job, run: null }))
  }
}
