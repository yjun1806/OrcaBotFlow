import type { z } from 'zod/mini'
import { put } from '../util/maps.ts'
import { codeOf, messageOf } from '../util/run.ts'
import { ask, type Shape } from './cli.ts'
import { offsetOf, shifted } from './clock.ts'
import { call } from './link.ts'
import { downError, isAway, isDown } from './reach.ts'
import { SHAPES } from './shapes.ts'

/** 읽기 하나. 바로 묻는 요청과, 그 길이 막혔을 때 쓸 orca 명령을 함께 담는다. 둘은 같은 것을 돌려준다. */
export type Read<T> = { method: string; params: unknown; args: readonly string[]; shape: Shape<T> }
export type Reader = <T>(read: Read<T>, host?: string) => Promise<T>
type Who = { id: string; name: string }
/** 「--」로 시작하는 이름도 옵션으로 읽히지 않게 붙여 쓴다. */
export const botArg = (name: string): string => `--bot=${name}`

const read = <S extends z.ZodMiniType>(shape: S, method: string, params: unknown, ...args: string[]): Read<z.infer<S>> => ({ method, params, args, shape: shape as unknown as Shape<z.infer<S>> })
export const MOST = 100 // 한 번에 읽을 수 있는 할 일
/** 하는 중인 할 일을 바로 물을 때는 working, orca 명령에서는 in_progress라고 부른다. */
const items = ({ id, name }: Who, statuses: readonly string[], limit: number, cursor?: string) => read(SHAPES.items, 'bots.items.list', { botId: id, statuses, limit, ...(cursor ? { cursor } : {}) }, 'bot', 'item', 'list', botArg(name), '--status', statuses.join().replace('working', 'in_progress'), '--limit', String(limit), ...(cursor ? ['--cursor', cursor] : []))
export const READS = {
  bots: () => read(SHAPES.bots, 'bots.roster', { allComputers: true }, 'bot', 'list'),
  chats: ({ id, name }: Who) => read(SHAPES.chats, 'bots.chats', { excludeWorkers: true, botId: id }, 'bot', 'chats', botArg(name)),
  jobs: ({ id, name }: Who) => read(SHAPES.jobs, 'bots.work.list', { botId: id }, 'bot', 'work', 'list', botArg(name)),
  asks: (who: Who) => items(who, ['needs_you'], MOST),
  /** 내 답을 기다리거나 하는 중인 할 일. */
  doing: (who: Who) => items(who, ['needs_you', 'working'], MOST),
  waits: (who: Who, limit = 20) => items(who, ['waiting'], limit),
  /** 여러 봇의 할 일을 한 업무로 묶을 때만 읽는 것. */
  planned: (who: Who) => items(who, ['planned'], MOST),
  closed: (who: Who, cursor?: string) => items(who, ['done'], MOST, cursor),
  sessions: () => read(SHAPES.sessions, 'agent.list', {}, 'agent', 'list'),
  working: () => read(SHAPES.sessions, 'agent.list', { state: 'working' }, 'agent', 'list', '--state', 'working'),
  /** 사람을 기다리는 세션. 에이전트마다 둘 중 하나로 적혀 둘 다 물어야 한다. */
  asking: (state: 'waiting' | 'blocked') => read(SHAPES.sessions, 'agent.list', { state }, 'agent', 'list', '--state', state),
  states: () => read(SHAPES.states, 'worktree.ps', { limit: 10_000 }, 'worktree', 'ps', '--limit', '10000'),
  spaces: () => read(SHAPES.spaces, 'worktree.ps', { limit: 10_000 }, 'worktree', 'ps', '--limit', '10000'),
  worker: (dispatch: string) => read(SHAPES.worker, 'orchestration.workerShow', { dispatch }, 'orchestration', 'worker-show', '--dispatch', dispatch, '--full'),
  inbox: (limit: number) => read(SHAPES.inbox, 'orchestration.inbox', { limit }, 'orchestration', 'inbox', '--full', '--limit', String(limit)),
  output: (dispatch: string, limit: number) => read(SHAPES.output, 'orchestration.workerRead', { dispatch, limit }, 'orchestration', 'worker-read', '--dispatch', dispatch, '--limit', String(limit)),
  chat: (id: string, limit = 12) => read(SHAPES.chat, 'agent.read', { id: `orca_session_id:${id}`, limit }, 'agent', 'read', `orca_session_id:${id}`, '--limit', String(limit)), // 100까지
  plans: () => read(SHAPES.plans, 'automation.list', undefined, 'automations', 'list'),
  runs: () => read(SHAPES.runs, 'automation.runs', { limit: 100 }, 'automations', 'runs', '--limit', '100')
}

const RETRY_MS = 300_000, AGAIN_MS = 60_000 // 막힌 길을 다시 시도하기까지
const MISSING = 'method_not_found'
/** command: 명령으로만 읽는다. direct: 명령도 안 되니 띄우지 않는다. missing: 그 Orca에 없는 기능이라 묻지 않는다. */
let blocked: ReadonlyMap<string, { until: number; way: 'command' | 'direct' | 'missing' }> = new Map()
/** 봇 기능을 꺼 둔 Orca인지. 이름과 대화는 그대로 주지만 맡긴 일과 묻는 일은 거절한다. */
export const isClosed = (error: unknown): boolean => codeOf(error) === 'bots_disabled'
/** 그 컴퓨터의 Orca에 아직 없는 기능인지. */
export const isMissing = (error: unknown): boolean => codeOf(error) === MISSING

type Ways = { direct?: typeof call; command?: typeof ask; now?: number; knock?: boolean }
/** 하나를 읽는다. 바로 묻는 길이 실패했는데 명령은 되면, 그 요청은 한동안 명령으로 읽는다. 둘 다 모르는 요청이면 한동안 묻지 않는다. */
export const get = async <T>({ method, params, args, shape }: Read<T>, host = '', { direct = call, command = ask, now = Date.now(), knock = false }: Ways = {}): Promise<T> => {
  if (host && !knock && isDown(host, now)) throw downError()
  const key = `${host} ${method}`, old = blocked.get(key), way = old && old.until > now ? old.way : null, missing = (cause?: unknown) => Object.assign(new Error(`이 Orca에는 ${method}가 없습니다`, { cause }), { code: MISSING })
  if (way === 'missing') throw missing()
  if (way === 'command') return shifted(await command(args, shape, host), offsetOf(host))
  try {
    return shifted(shape.parse(await direct(method, params, host)), offsetOf(host))
  } catch (error) {
    if (isAway(error) || isClosed(error) || way === 'direct') throw error // 명령으로 물어도 같다
    const found = await command(args, shape, host).catch((other: unknown) => {
      const gone = isMissing(error)
      blocked = put(blocked, key, gone ? { until: now + RETRY_MS, way: 'missing' } : { until: now + AGAIN_MS, way: 'direct' })
      if (!gone) console.error(`${method}를 읽지 못했습니다. 바로 물은 결과:`, messageOf(error), '/ 명령으로 물은 결과:', messageOf(other))
      throw gone ? missing(other) : isAway(other) ? error : other // 바로 물었을 때 답은 왔으므로, 명령이 늦은 것을 컴퓨터가 꺼진 것으로 보지 않는다
    })
    console.error(`${method}를 바로 읽지 못해 orca 명령으로 읽습니다:`, messageOf(error))
    blocked = put(blocked, key, { until: now + RETRY_MS, way: 'command' })
    return shifted(found, offsetOf(host))
  }
}
/** 꺼진 것으로 본 컴퓨터가 돌아왔는지 확인한다. */
export const knock = (host: string): Promise<unknown> => get(READS.working(), host, { knock: true })
