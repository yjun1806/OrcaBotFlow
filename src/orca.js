import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { z } from 'zod'

const exec = promisify(execFile)
// 앱에서 띄운 작업자는 PATH가 짧을 수 있어 앱 안의 명령을 먼저 찾는다.
export const CLI = [process.resourcesPath && join(process.resourcesPath, 'bin', 'orca'), '/usr/local/bin/orca', '/Applications/Orca.app/Contents/Resources/bin/orca'].find((path) => path && existsSync(path)) ?? 'orca'
const s = z.string(), n = z.number().nullish()

export const SHAPES = {
  bots: z.object({
    bots: z.array(z.object({ id: s, name: s, agent: s.nullish(), specialty: s.nullish(), server: z.object({ name: s, on: s }).nullish() })),
    unreachable: z.array(z.object({ name: s })).nullish()
  }),
  chats: z.object({ chats: z.array(z.object({ id: s, title: s.nullish(), home: z.boolean().optional(), closed: z.boolean().optional(), lastActivityAt: z.union([s, z.number()]).nullish(), lastAsked: s.nullish() })) }),
  jobs: z.object({ items: z.array(z.object({ id: s, title: s.nullish(), agent: s.nullish(), workspace: s.nullish(), state: s, startedAt: n, dispatchId: s.nullish(), progressNote: s.nullish(), progressUpdatedAt: n })) }),
  asks: z.object({ items: z.array(z.object({
    uid: s, title: s.nullish(), status: s, snoozedUntil: n, updatedAt: n, chat: z.object({ id: s.nullish() }).nullish(),
    question: z.object({ gist: s.nullish(), text: s.nullish(), decisions: z.array(z.object({ question: s.nullish() })).nullish().catch(null) }).nullish()
  })) }),
  spaces: z.object({ worktrees: z.array(z.object({ worktreeId: s, bot: s.nullish(), botHome: z.boolean().nullish() })) }),
  sessions: z.object({ agents: z.array(z.object({ orcaSessionId: s.nullish(), title: s.nullish(), agent: s.nullish(), state: s, updatedAt: n })), truncated: z.boolean().optional() }),
  plans: z.object({ automations: z.array(z.object({ id: s, name: s.nullish(), prompt: s.nullish(), bot: z.object({ botId: s.nullish() }).nullish(), enabled: z.boolean().nullish(), nextRunAt: n, precheck: z.unknown() })) }),
  runs: z.object({ runs: z.array(z.object({ automationId: s, chatSessionId: s.nullish(), startedAt: n })) }),
  inbox: z.object({ messages: z.array(z.object({ id: s, type: s, from_handle: s, to_handle: s, run_id: s.nullish(), subject: s.nullish(), body: s.nullish(), created_at: s })) }),
  output: z.object({
    projection: z.object({ runId: s.nullish(), stage: z.object({ activity: s.nullish() }) }),
    transcript: z.object({ messages: z.array(z.object({
      role: s, timestamp: n, completedAt: n,
      blocks: z.array(z.object({ type: s, text: s.nullish(), name: s.nullish(), state: s.nullish(), input: z.object({ description: s.nullish() }).nullish().catch(null) }))
    })) }).nullish()
  }),
  chat: z.object({ entries: z.array(z.object({ kind: s, role: s.nullish(), text: s.nullish(), name: s.nullish(), state: s.nullish() })) })
}

/** Orca 명령 하나를 읽기 전용으로 실행하고 모양을 확인한다. host는 연결된 컴퓨터의 이름이고, 비어 있으면 이 컴퓨터다. */
export const ask = async (args, shape, host = '') => {
  const { stdout } = await exec(CLI, [...args, '--environment', host || 'local', '--json'], { timeout: 9_000, maxBuffer: 16_777_216 })
  return z.object({ ok: z.literal(true), result: shape }).parse(JSON.parse(stdout)).result
}

/** 한 번에 size개씩만 실행한다. */
export const each = async (items, size, work) => {
  const out = []
  for (let i = 0; i < items.length; i += size) out.push(...await Promise.all(items.slice(i, i + size).map(work)))
  return out
}
