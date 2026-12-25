import { get, isClosed, isMissing, READS } from '../orca/reads.ts'
import type { RawChat } from '../orca/shapes.ts'
import { marksOf, SAFE_MS, type Signal } from '../orca/signal.ts'
import type { Ask, Bot, Said, Wait } from '../types.ts'
import { put } from '../util/maps.ts'
import { mask, spoken } from '../util/text.ts'
import { asksOf, waitsOf } from './asks.ts'
import type { Sessions } from './sessions.ts'
import { workerNow } from './workers.ts'

/** Orca에 적힌 작업 하나. at은 시작한 때, source는 작업을 나눠 준 대화의 제목이다. */
export type Job = { id: string; bot: string; host: string; title: string; note: Said | null; agent: string; where: string; state: string; at: number | null; dispatch: string | null; source?: string | null }
export type BotLists = { id: string; host: string; partial: boolean; asksRead: boolean; chats: RawChat[]; asks: Ask[]; waits: Wait[]; held: number; seen: number | null; jobs: Job[] }

const ENDED = new Set(['completed', 'done', 'failed', 'stopped', 'canceled', 'cancelled'])
export const ended = (job: Job): boolean => ENDED.has(job.state)

const HERE_MS = 2_500, AWAY_MS = 20_000, MOVED_MS = 5_000 // 이 컴퓨터의 목록은 자주, 다른 컴퓨터의 목록은 드물게 읽되 세션이 움직이면 곧바로 읽는다
const BUSY_MS = 8_000 // 이 컴퓨터에서 하던 일을 계속하는 봇
/** 다시 읽어야 할 만큼 움직인 것. jobs는 새 작업이 생겼을 수 있다는 뜻이다. */
type Moved = 'all' | 'jobs' | null
/** at은 모두, worked는 작업 목록을 읽은 때다. marks는 읽을 때 본 그 봇의 대화와 작업이 달라진 차례다. */
type Kept = { at: number; worked: number; marks: string | null; moved: Moved; bot: BotLists; counted: { counts: string | null; at: number } }
let lists: ReadonlyMap<string, Kept> = new Map()
let working: ReadonlyMap<string, ReadonlySet<string>> = new Map()

const marked = (signal: Signal | null, { chats, jobs }: BotLists): string | null => signal && marksOf(signal, [...chats.map((chat) => chat.id), ...jobs.filter((job) => !ended(job)).map((job) => job.dispatch && workerNow(job.dispatch))])
/** 지금 읽을 것. 사람이 할 일을 지우는 것은 에이전트의 상태로 드러나지 않아, 묻는 일이 있는 봇은 더 자주 읽는다. */
const dueOf = ({ at, worked, marks, moved, bot }: Kept, signal: Signal | null, now: number): Moved => {
  const age = now - at, soon = bot.host ? MOVED_MS : HERE_MS
  if (bot.partial) return age < HERE_MS ? null : 'all' // 못 읽은 것은 오래 두지 않는다
  if (moved === 'all' && age >= soon) return 'all'
  if (age >= (!signal ? (bot.host ? AWAY_MS : HERE_MS) : marks !== marked(signal, bot) ? (bot.host ? AWAY_MS : BUSY_MS) : bot.asks.length ? (bot.host ? AWAY_MS : MOVED_MS) : SAFE_MS)) return 'all'
  return moved === 'jobs' && now - worked >= soon ? 'jobs' : null
}
/** 봇을 함께 쓰는 다른 사람의 홈 대화인지. 거기에서 한 말은 내가 시킨 것이 아니다. */
export const isMates = ({ homeOf }: Pick<RawChat, 'homeOf'>): boolean => !!homeOf && homeOf !== 'owner'
export const timeOf = (value: string | number | null | undefined): number | null => (value == null ? null : typeof value === 'number' ? value : Date.parse(value) || null)

type Who = Pick<Bot, 'id' | 'name' | 'host'>
const readJobs = async ({ id, name, host }: Who): Promise<Job[] | null> => {
  const work = await get(READS.jobs({ id, name }), host).catch((error: unknown) => (isClosed(error) ? { items: [] } : null)) // 봇 기능이 꺼져 있으면 맡긴 일도 없는 것으로 본다. 꺼져 있다는 말은 화면 위에 따로 나온다
  return work && work.items.flatMap((job) => (job.state ? [{ // 상태가 없는 것은 아직 시작하지 않은 자리다
    id: job.id, bot: id, host, title: mask(job.title), note: job.progressNote ? { text: spoken(job.progressNote, 240), at: job.progressUpdatedAt ?? null } : null,
    agent: job.agent ?? '', where: mask(job.workspace), state: job.state, at: job.startedAt ?? null, dispatch: job.dispatchId ?? null, source: job.source?.title ?? null
  }] : []))
}
/** 사람에게 묻는 일과 기다리는 일. 묻는 일을 읽으면 상태마다 몇 건인지도 함께 오므로, 그 수가 그대로면 기다리는 일은 다시 읽지 않는다. */
const readItems = async ({ id, name, host }: Who, old: Kept | undefined, now: number) => {
  const read = () => get(READS.waits({ id, name }), host).then((found) => ({ waits: waitsOf(found, now), held: found.counts?.waiting ?? found.items.length }), () => null)
  const asked = get(READS.asks({ id, name }), host).catch((error: unknown) => (isMissing(error) || isClosed(error) ? { items: [], counts: null, closed: isClosed(error) } : null)) // 할 일 목록이 없는 Orca에서는 이 칸만 비운다
  const [found, first] = await Promise.all([asked, old ? null : read()]), counts = found?.counts ? JSON.stringify(found.counts) : null
  if (found?.counts && !found.counts.waiting) return { found, waiting: { waits: [], held: 0 }, counted: { counts, at: now } }
  if (old && counts !== null && counts === old.counted.counts && now - old.counted.at < SAFE_MS) return { found, waiting: null, counted: old.counted }
  const waiting = first ?? await read()
  return { found, waiting, counted: { counts: waiting && counts, at: now } }
}

/** 봇 하나의 대화, 작업, 사람에게 묻는 일. */
export const readBot = async (who: Who, signal: Signal | null = null): Promise<BotLists> => {
  const { id, name, host } = who, old = lists.get(id), at = Date.now(), due = old ? dueOf(old, signal, at) : 'all'
  if (old && !due) return old.bot
  if (old && due === 'jobs') {
    const jobs = await readJobs(who), bot = { ...old.bot, jobs: jobs ?? old.bot.jobs }
    lists = put(lists, id, { ...old, worked: at, moved: jobs ? null : 'jobs', bot })
    return bot
  }
  const [chats, jobs, { found, waiting, counted }] = await Promise.all([get(READS.chats({ id, name }), host).catch(() => null), readJobs(who), readItems(who, old, at)])
  const bot: BotLists = {
    id, host, partial: !chats || !jobs || !found, asksRead: !!found && !('closed' in found && found.closed), chats: (chats?.chats ?? []).filter((chat) => !chat.closed),
    asks: found ? asksOf(found.items, at) : old?.bot.asks ?? [], // 잠깐 못 읽은 것을 「묻는 것이 없음」으로 보이지 않는다
    waits: waiting?.waits ?? old?.bot.waits ?? [], held: waiting?.held ?? old?.bot.held ?? 0,
    seen: Math.max(0, ...(chats?.chats ?? []).map((chat) => timeOf(chat.lastActivityAt) ?? 0)) || null, jobs: jobs ?? []
  }
  lists = put(lists, id, { at, worked: at, marks: marked(signal, bot), moved: null, bot, counted })
  return bot
}
/** 방금 읽어 둔 것. maxAge보다 오래됐으면 없는 것으로 본다. */
export const recent = (id: string, maxAge: number): BotLists | null => { const old = lists.get(id); return old && Date.now() - old.at < maxAge ? old.bot : null }

/** 세션이 일하기를 시작하거나 멈추면, 그 봇의 목록을 다음에 곧바로 읽게 한다. 대화라면 같은 작업 공간을 쓰는 봇의 것이고, 봇을 모르는 세션은 새로 맡긴 작업일 수 있어, 일하는 봇들의 작업 목록만 읽는다. */
export const watchLists = (host: string, { working: agents, names }: Pick<Sessions, 'working' | 'names'>, bots: readonly BotLists[]): void => {
  const old = working.get(host), next = new Set(agents.flatMap((agent) => agent.orcaSessionId ?? []))
  working = put(working, host, next)
  if (!old) return
  const moved = [...new Set([...next, ...old])].filter((id) => old.has(id) !== next.has(id))
  if (!moved.length) return
  const chats = new Map(bots.flatMap((bot) => bot.chats.map((chat) => [chat.id, bot.id] as const))), spaces = new Map(names.flatMap(({ id, where }) => (id && where ? [[id, where] as const] : [])))
  const homes = new Map([...chats].flatMap(([chat, bot]) => { const where = spaces.get(chat); return where ? [[where, bot] as const] : [] }))
  const workers = new Map(bots.flatMap((bot) => bot.jobs.flatMap((job) => { const key = job.dispatch && workerNow(job.dispatch); return key ? [[key, bot.id] as const] : [] })))
  const owners = new Set(moved.map((id) => chats.get(id) ?? workers.get(id) ?? homes.get(spaces.get(id) ?? ''))), busy = new Set(owners.has(undefined) ? bots.filter((bot) => bot.chats.some((chat) => next.has(chat.id) || old.has(chat.id)) || bot.jobs.some((job) => !ended(job))).map((bot) => bot.id) : [])
  lists = new Map([...lists].map(([id, item]) => [id, item.bot.host !== host ? item : owners.has(id) ? { ...item, moved: 'all' } : busy.has(id) ? { ...item, moved: item.moved ?? 'jobs' } : item]))
}
