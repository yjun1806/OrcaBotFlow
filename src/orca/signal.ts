import * as z from 'zod/mini'
import type { Limit } from '../types.ts'
import { add, drop, put } from '../util/maps.ts'
import { messageOf } from '../util/run.ts'
import { learn, offsetOf, shifted } from './clock.ts'
import { isBehind, type Kid, kidsIn, kidsMark } from './kids.ts'
import { inForce, limitIn } from './limits.ts'
import { held, stay, subscribe } from './line.ts'
import { isAway } from './reach.ts'
import { get, type Reader, READS } from './reads.ts'

// 화면에 보이는 것은 몇 초 사이에 거의 달라지지 않는다. 무엇이 달라졌는지만 먼저 알아내고, 그것만 다시 읽는다.
// 다른 컴퓨터는 Orca가 대화의 상태를 보내 주고, 이 컴퓨터는 모든 에이전트의 상태를 한 번에 묻는다.

/** 마지막으로 달라진 차례와, 그것을 안 때. */
export type Change = { rev: number; since: number }
/** 에이전트 하나가 달라진 것. at은 달라진 때로 Orca가 적은 시각이다. */
export type Moved = Change & { at?: number | null }
/** phase는 일을 시작하거나 멈췄는지를 가르는 값이다. busy는 소식으로 일하는 중임을 아는 것, limit은 걸린 적이 있는 사용 한도, kids는 지금 도는 하위 에이전트, behind는 봇은 말을 마쳤고 뒤에서 돌린 것만 도는지다. */
type Mark = Moved & { phase: string; at: number | null; busy: boolean; limit: Limit | null; kids: readonly Kid[]; behind: boolean }
/** rev는 무엇이든 달라진 차례, turn은 어느 에이전트가 일을 시작하거나 멈춘 차례다. 차례는 늘기만 하므로, 앞서 본 것과 같으면 그사이 달라진 것이 없다. */
type State = Change & { turn: number; marks: ReadonlyMap<string, Mark> }
type Key = string | null | undefined
/** limit은 지금 사용 한도에 걸려 멈춘 것만 돌려준다. 이 컴퓨터의 상태에는 한도가 적히지 않아 늘 null이다. lifted는 한도에 걸렸다가 풀렸다고 Orca가 적어 둔 것이다. */
export type Signal = Change & { turn: number; of: (key: Key) => Moved | null; at: (key: Key) => number | null; busy: (key: Key) => boolean; kids: (key: Key) => readonly Kid[]; behind: (key: Key) => boolean; limit: (key: Key, now: number) => Limit | null; lifted: (key: Key, now: number) => boolean }
let count = 0
const change = (): Change => ({ rev: count += 1, since: Date.now() })

export const signalOf = ({ rev, since, turn, marks }: State): Signal => {
  const of = (key: Key) => marks.get(key ?? '') ?? null
  return {
    rev, since, turn, of, at: (key) => of(key)?.at ?? null, busy: (key) => !!of(key)?.busy, kids: (key) => of(key)?.kids ?? [], behind: (key) => !!of(key)?.behind,
    limit: (key, now) => { const mark = of(key); return mark?.limit && !mark.busy && inForce(mark.limit, now) ? mark.limit : null },
    lifted: (key, now) => { const limit = of(key)?.limit; return !!limit && !inForce(limit, now) }
  }
}
type Row = { [field: string]: unknown; status?: unknown; state?: unknown; awaitsAnswer?: unknown; mainAgent?: unknown; children?: unknown; subagentObservation?: unknown; backgroundTasks?: unknown; updatedAt?: unknown; usageLimitContinue?: unknown }
/** 말을 마쳤어도 뒤에서 도는 명령이나 하위 에이전트가 있으면 Orca는 일하는 것으로 본다. */
const markOf = (row: Row, now: Change): Mark => ({ ...now, phase: JSON.stringify([row.status ?? row.state, row.awaitsAnswer, kidsMark(row.children), row.backgroundTasks]), at: typeof row.updatedAt === 'number' ? row.updatedAt : null, busy: row.status === 'working', limit: limitIn(row.usageLimitContinue), kids: kidsIn(row), behind: isBehind(row) })

const SESSION = z.looseObject({ sessionId: z.string() })
const NEWS = z.union([
  z.object({ type: z.literal('snapshot'), sessions: z.array(SESSION), namingActiveSessionIds: z.optional(z.unknown()) }), z.object({ type: z.literal('status'), session: SESSION }),
  z.object({ type: z.literal('removed'), sessionIds: z.array(z.string()) })
])
const KNOWN = new Set<unknown>(['snapshot', 'status', 'removed', 'end'])
const typeOf = (news: unknown): unknown => (typeof news === 'object' && news !== null && 'type' in news ? news.type : undefined)
/** 소식 하나를 반영한다. 전체 상태를 받기 전에는 old가 null이다. 더 오지 않거나 모양이 달라졌으면 undefined를 돌려준다. */
export const heard = (old: State | null, news: unknown): State | null | undefined => {
  if (typeof typeOf(news) === 'string' && !KNOWN.has(typeOf(news))) return old // 새 Orca가 더한 소식은 Orca의 앱도 무시한다
  const { success, data } = NEWS.safeParse(news)
  if (!success) return undefined
  if (data.type !== 'snapshot' && !old) return null
  if (data.type === 'snapshot' && !data.sessions.length && (old || data.namingActiveSessionIds !== undefined)) return old // 대화의 이름만 알리는 소식
  const now = change(), marks = old?.marks ?? new Map<string, Mark>()
  if (data.type === 'snapshot') return { ...now, turn: now.rev, marks: new Map([...marks, ...data.sessions.map((row) => [row.sessionId, markOf(row, now)] as const)]) }
  if (data.type === 'removed') return { ...now, turn: now.rev, marks: new Map([...marks].filter(([id]) => !data.sessionIds.includes(id))) }
  const { sessionId } = data.session, mark = markOf(data.session, now)
  return { ...now, turn: marks.get(sessionId)?.phase === mark.phase ? old?.turn ?? now.rev : now.rev, marks: put(marks, sessionId, mark) }
}

/** 이미 알던 에이전트에 새로 적힌 시각은 방금 적힌 것이라, 그 컴퓨터의 시계가 맞는지 알 수 있다. */
const tellTime = (host: string, old: State | null | undefined, next: State | null | undefined): void => {
  if (!host || !old || !next || old === next) return
  const times = [...next.marks].flatMap(([key, { at }]) => { const mark = old.marks.get(key); return mark?.at && at && at > mark.at ? [at] : [] })
  if (times.length) learn(host, Math.max(...times))
}

const FEED = 'agentSession.subscribeStatus', AGAIN_MS = 60_000
/** 받고 있는 소식. 끊긴 연결에서 뒤늦게 온 소식은 owner가 달라 버린다. */
type Feed = { owner: object; state: State | null }
let feeds: ReadonlyMap<string, Feed> = new Map()
let deaf: ReadonlyMap<string, number> = new Map() // 소식을 받지 못하는 컴퓨터와 다시 시도할 때

const follow = (host: string): void => {
  const owner = {}, mine = () => { const feed = feeds.get(host); return feed?.owner === owner ? feed : null }
  const end = () => { if (mine()) feeds = drop(feeds, host) }
  const refuse = (why: string) => { end(); deaf = put(deaf, host, Date.now() + AGAIN_MS); console.error('상태 소식을 받지 못해 직접 묻습니다:', why) }
  const on = (news: unknown) => {
    const feed = mine(), state = feed && heard(feed.state, shifted(news, offsetOf(host)))
    if (!feed) return
    tellTime(host, feed.state, state)
    if (state === undefined) refuse('더 오지 않거나 모양이 달라졌습니다')
    else feeds = put(feeds, host, { owner, state })
  }
  feeds = put(feeds, host, { owner, state: null })
  try {
    if (!subscribe(host, FEED, { on, off: () => { if (mine()?.state) end(); else if (mine()) refuse('받아들이지 않았습니다') } })) end()
  } catch (error) {
    refuse(messageOf(error))
  }
}

type Asked = State & { rows: ReadonlyMap<string, string> }
let asked: ReadonlyMap<string, Asked> = new Map()
let met: ReadonlySet<string> = new Set()
type AskedRow = Row & { orcaSessionId?: string | null | undefined; paneKey?: string | null | undefined }
/** 한 번에 물은 상태를 앞의 것과 견준다. */
export const compare = (old: Asked | undefined, agents: readonly AskedRow[]): Asked => {
  const rows = new Map(agents.flatMap((agent) => { const text = JSON.stringify(agent); return [agent.orcaSessionId, agent.paneKey].flatMap((key) => (key ? [[key, { agent, text }] as const] : [])) }))
  if (old && rows.size === old.rows.size && [...rows].every(([key, { text }]) => old.rows.get(key) === text)) return old
  const now = change(), marks = new Map([...rows].map(([key, { agent, text }]) => { const mark = old?.marks.get(key); return [key, mark && old?.rows.get(key) === text ? mark : markOf(agent, now)] }))
  const same = !!old && marks.size === old.marks.size && [...marks].every(([key, { phase }]) => old.marks.get(key)?.phase === phase)
  return { ...now, turn: same ? old.turn : now.rev, marks, rows: new Map([...rows].map(([key, { text }]) => [key, text])) }
}

/** 한 컴퓨터에서 무엇이 달라졌는지. 알 수 없으면 null이고, 그때는 모두 다시 읽는다. */
export const readSignal = async (host: string, read: Reader = get): Promise<Signal | null> => {
  if (host && held(host) && (deaf.get(host) ?? 0) < Date.now()) {
    if (!feeds.has(host)) follow(host)
    const feed = feeds.get(host)
    stay(host)
    if (feed) return feed.state && signalOf(feed.state)
  }
  if (host && !met.has(host)) { met = add(met, host); return null } // 처음에는 어차피 모두 읽어야 하고, 그사이 연결이 열린다
  try {
    const { agents } = await read(READS.working(), host), rows = agents.length ? (await read(READS.states(), host)).worktrees.flatMap((item) => item.agents) : [], next = compare(asked.get(host), rows) // 아무도 일하지 않으면 달라질 것도 없다
    tellTime(host, asked.get(host), next)
    asked = put(asked, host, next)
    return signalOf(next)
  } catch (error) {
    asked = drop(asked, host)
    if (isAway(error)) throw error
    console.error('무엇이 달라졌는지 알지 못해 모두 읽습니다:', messageOf(error))
    return null
  }
}

export const SAFE_MS = 60_000
const LIVE_MS = 10_000
const SETTLE_MS = 1_500 // 상태가 바뀐 소식은 대화의 기록보다 조금 먼저 온다. 이만큼 지난 뒤에 읽은 것만 믿는다
/** 에이전트 여럿이 마지막으로 달라진 차례를 하나로 묶는다. */
export const marksOf = (signal: Signal, keys: readonly (string | null | undefined)[]): string => keys.map((key) => signal.of(key)?.rev ?? '').join()
export type Kept = { at: number; mark: number | null }
/** 앞서 읽은 뒤로 달라진 것이 없는지. 달라진 직후에 서둘러 읽은 것은 믿지 않는다. 놓친 것이 있어도 바로잡히도록, 읽은 지 오래된 것도 쓰지 않는다. */
export const still = (kept: Kept | undefined, now: Change | null, time: number, limit = SAFE_MS): boolean => !!kept && !!now && kept.mark === now.rev && kept.at - now.since >= SETTLE_MS && time - kept.at < limit
/** 지금 하는 말을 그대로 써도 되는지. 상태가 그대로여도 새 말이 나올 수 있어 더 자주 확인하되, 조용한 지 오래된 에이전트일수록 뜸하게 본다. */
export const quiet = (kept: Kept | undefined, now: Moved | null, time: number): boolean => !!kept && !!now && still(kept, now, time, Math.min(SAFE_MS, Math.max(LIVE_MS, kept.at - Math.min(now.since, now.at ?? now.since))))
