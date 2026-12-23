import * as z from 'zod/mini'
import { ask } from './cli.js'
import { call } from './link.js'

// zod/mini를 써서 작업자의 크기와 메모리를 줄인다. 모양에 없는 칸은 버린다.
const s = z.string(), n = z.nullish(z.number()), text = z.nullish(s), list = (shape) => z.array(z.object(shape)), maybe = (shape) => z.nullish(z.object(shape))

export const SHAPES = {
  bots: z.object({
    bots: list({ id: s, name: s, agent: text, specialty: text, server: maybe({ name: s, on: s }) }),
    unreachable: z.nullish(list({ name: s }))
  }),
  chats: z.object({ chats: list({ id: s, title: text, home: z.optional(z.boolean()), closed: z.optional(z.boolean()), lastActivityAt: z.nullish(z.union([s, z.number()])), lastAsked: text }) }),
  jobs: z.object({ items: list({ id: s, title: text, agent: text, workspace: text, state: s, startedAt: n, dispatchId: text, progressNote: text, progressUpdatedAt: n }) }),
  asks: z.object({ items: list({
    uid: s, title: text, status: s, snoozedUntil: n, updatedAt: n, chat: maybe({ id: text }),
    question: maybe({ gist: text, text, decisions: z.catch(z.nullish(list({ question: text })), null) })
  }) }),
  spaces: z.object({ worktrees: list({ worktreeId: s, bot: text, botHome: z.nullish(z.boolean()) }) }),
  sessions: z.object({ agents: list({ orcaSessionId: text, title: text, agent: text, state: s, updatedAt: n }), truncated: z.optional(z.boolean()) }),
  plans: z.object({ automations: list({ id: s, name: text, prompt: text, bot: maybe({ botId: text }), enabled: z.nullish(z.boolean()), nextRunAt: n, precheck: z.optional(z.unknown()) }) }),
  runs: z.object({ runs: list({ automationId: s, chatSessionId: text, startedAt: n }) }),
  inbox: z.object({ messages: list({ id: s, type: s, from_handle: s, to_handle: s, run_id: text, subject: text, body: text, created_at: s }) }),
  output: z.object({
    projection: z.object({ runId: text, stage: z.object({ activity: text }) }),
    transcript: maybe({ messages: list({
      role: s, timestamp: n, completedAt: n,
      blocks: list({ type: s, text, name: text, state: text, input: z.catch(maybe({ description: text }), null) })
    }) })
  }),
  chat: z.object({ entries: list({ kind: s, role: text, text, name: text, state: text }) })
}

/** 읽기마다 바로 묻는 요청과, 그 길이 막혔을 때 쓸 orca 명령. 둘은 같은 것을 돌려준다. */
export const READS = {
  bots: () => ({ method: 'bots.roster', params: { allComputers: true }, args: ['bot', 'list'], shape: SHAPES.bots }),
  chats: ({ id, name }) => ({ method: 'bots.chats', params: { excludeWorkers: true, botId: id }, args: ['bot', 'chats', '--bot', name], shape: SHAPES.chats }),
  jobs: ({ id, name }) => ({ method: 'bots.work.list', params: { botId: id }, args: ['bot', 'work', 'list', '--bot', name], shape: SHAPES.jobs }),
  asks: ({ id, name }) => ({ method: 'bots.items.list', params: { botId: id, statuses: ['needs_you'], limit: 20 }, args: ['bot', 'item', 'list', '--bot', name, '--status', 'needs_you', '--limit', '20'], shape: SHAPES.asks }),
  sessions: () => ({ method: 'agent.list', params: {}, args: ['agent', 'list'], shape: SHAPES.sessions }),
  working: () => ({ method: 'agent.list', params: { state: 'working' }, args: ['agent', 'list', '--state', 'working'], shape: SHAPES.sessions }),
  inbox: (limit) => ({ method: 'orchestration.inbox', params: { limit }, args: ['orchestration', 'inbox', '--full', '--limit', String(limit)], shape: SHAPES.inbox }),
  output: (dispatch, limit) => ({ method: 'orchestration.workerRead', params: { dispatch, limit }, args: ['orchestration', 'worker-read', '--dispatch', dispatch, '--limit', String(limit)], shape: SHAPES.output }),
  chat: (id) => ({ method: 'agent.read', params: { id: `orca_session_id:${id}`, limit: 12 }, args: ['agent', 'read', `orca_session_id:${id}`, '--limit', '12'], shape: SHAPES.chat }),
  plans: () => ({ method: 'automation.list', params: undefined, args: ['automations', 'list'], shape: SHAPES.plans }),
  runs: () => ({ method: 'automation.runs', params: { limit: 100 }, args: ['automations', 'runs', '--limit', '100'], shape: SHAPES.runs })
}

const RETRY_MS = 300_000 // 막힌 길을 다시 시도하기까지
const AWAY = new Set(['remote_runtime_unavailable', 'remote_runtime_busy', 'runtime_unavailable', 'runtime_timeout']) // 컴퓨터가 꺼졌거나 바쁜 것이라 명령으로 물어도 같다
let blocked = new Map()

/** 하나를 읽는다. 바로 묻는 길이 실패했는데 명령은 되면, 그 요청은 한동안 명령으로 읽는다. */
export const get = async ({ method, params, args, shape }, host = '', { direct = call, command = ask, now = Date.now() } = {}) => {
  const key = `${host} ${method}`
  if (blocked.get(key) > now) return command(args, shape, host)
  try {
    return shape.parse(await direct(method, params, host))
  } catch (error) {
    if (AWAY.has(error?.code)) throw error
    const found = await command(args, shape, host)
    console.error(`${method}를 바로 읽지 못해 orca 명령으로 읽습니다:`, error?.message)
    blocked = new Map([...blocked, [key, now + RETRY_MS]])
    return found
  }
}

/** 한 번에 size개까지만 함께 실행하고, 하나가 끝나면 바로 다음을 시작한다. */
export const pool = async (items, size, work) => {
  const queue = items.entries(), done = []
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => { for (const [i, item] of queue) done.push([i, await work(item)]) }))
  return done.sort(([a], [b]) => a - b).map(([, value]) => value)
}
