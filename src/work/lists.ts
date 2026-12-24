import { get, isMissing, READS } from '../orca/reads.ts'
import type { RawChat, RawSession } from '../orca/shapes.ts'
import type { Ask, Bot, Said, Wait } from '../types.ts'
import { put } from '../util/maps.ts'
import { mask, spoken } from '../util/text.ts'
import { asksOf, waitsOf } from './asks.ts'

/** Orca에 적힌 작업 하나. at은 시작한 때다. */
export type Job = { id: string; bot: string; host: string; title: string; note: Said | null; agent: string; where: string; state: string; at: number | null; dispatch: string | null }
export type BotLists = { id: string; host: string; partial: boolean; asksRead: boolean; chats: RawChat[]; asks: Ask[]; waits: Wait[]; held: number; seen: number | null; jobs: Job[] }

const ENDED = new Set(['completed', 'done', 'failed', 'stopped', 'canceled', 'cancelled'])
export const ended = (job: Job): boolean => ENDED.has(job.state)

const HERE_MS = 2_500, AWAY_MS = 20_000, MOVED_MS = 5_000 // 이 컴퓨터의 목록은 매번, 다른 컴퓨터의 목록은 드물게 읽되 세션이 움직이면 곧바로 읽는다
let lists: ReadonlyMap<string, { at: number; bot: BotLists; moved: boolean }> = new Map()
let working: ReadonlyMap<string, ReadonlySet<string>> = new Map()

const timeOf = (value: string | number | null | undefined): number | null => (value == null ? null : typeof value === 'number' ? value : Date.parse(value) || null)

/** 봇 하나의 대화, 작업, 사람에게 묻는 일. */
export const readBot = async ({ id, name, host }: Pick<Bot, 'id' | 'name' | 'host'>): Promise<BotLists> => {
  const old = lists.get(id), at = Date.now(), who = { id, name }
  if (old && at - old.at < (host && !old.bot.partial ? (old.moved ? MOVED_MS : AWAY_MS) : HERE_MS)) return old.bot // 못 읽은 것은 오래 두지 않는다
  const [chats, work, asks, waiting] = await Promise.all([
    get(READS.chats(who), host).catch(() => null),
    get(READS.jobs(who), host).catch(() => null),
    get(READS.asks(who), host).then(({ items }) => asksOf(items, Date.now()), (error: unknown) => (isMissing(error) ? [] : null)), // 할 일 목록이 없는 Orca에서는 이 칸만 비운다
    get(READS.waits(who), host).then((read) => ({ waits: waitsOf(read, Date.now()), held: read.counts?.waiting ?? read.items.length }), () => null)
  ])
  const bot: BotLists = {
    id, host, partial: !chats || !work || !asks, asksRead: !!asks, chats: (chats?.chats ?? []).filter((chat) => !chat.closed),
    asks: asks ?? old?.bot.asks ?? [], // 잠깐 못 읽은 것을 「묻는 것이 없음」으로 보이지 않는다
    waits: waiting?.waits ?? old?.bot.waits ?? [], held: waiting?.held ?? old?.bot.held ?? 0,
    seen: Math.max(0, ...(chats?.chats ?? []).map((chat) => timeOf(chat.lastActivityAt) ?? 0)) || null,
    jobs: (work?.items ?? []).flatMap((job) => (job.state ? [{ // 상태가 없는 것은 아직 시작하지 않은 자리다
      id: job.id, bot: id, host, title: mask(job.title), note: job.progressNote ? { text: spoken(job.progressNote, 240), at: job.progressUpdatedAt ?? null } : null,
      agent: job.agent ?? '', where: mask(job.workspace), state: job.state, at: job.startedAt ?? null, dispatch: job.dispatchId ?? null
    }] : []))
  }
  lists = put(lists, id, { at, bot, moved: false })
  return bot
}
/** 방금 읽어 둔 것. maxAge보다 오래됐으면 없는 것으로 본다. */
export const recent = (id: string, maxAge: number): BotLists | null => { const old = lists.get(id); return old && Date.now() - old.at < maxAge ? old.bot : null }

/** 세션이 일하기를 시작하거나 멈추면, 그 봇의 목록을 다음에 곧바로 읽게 한다. 봇의 대화가 아닌 세션은 누구의 작업인지 몰라 모두 읽는다. */
export const watchLists = (host: string, agents: readonly RawSession[], bots: readonly BotLists[]): void => {
  const old = working.get(host), next = new Set(agents.flatMap((agent) => agent.orcaSessionId ?? []))
  working = put(working, host, next)
  if (!old) return
  const moved = [...new Set([...next, ...old])].filter((id) => old.has(id) !== next.has(id)), owner = new Map(bots.flatMap((bot) => bot.chats.map((chat) => [chat.id, bot.id] as const)))
  if (!moved.length) return
  const owners = new Set(moved.map((id) => owner.get(id))), all = owners.has(undefined)
  lists = new Map([...lists].map(([id, item]) => [id, item.bot.host === host && (all || owners.has(id)) ? { ...item, moved: true } : item]))
}
