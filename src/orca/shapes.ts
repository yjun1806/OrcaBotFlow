import * as z from 'zod/mini'

// zod/mini를 써서 작업자의 크기와 메모리를 줄인다. 모양에 없는 칸은 버린다.
const s = z.string(), n = z.nullish(z.number()), text = z.nullish(s)
/** 목록에서 모양이 다른 항목은 그것만 버린다. 모두 다르면 Orca가 바뀐 것이라 실패로 둔다. */
const list = <T extends z.core.$ZodLooseShape>(shape: T) => z.pipe(
  z.array(z.catch(z.nullable(z.object(shape)), null)).check(z.refine((items) => !items.length || items.some((item) => item !== null), '목록의 모양이 달라졌습니다')),
  z.transform((items) => items.filter((item) => item !== null))
)
const maybe = <T extends z.core.$ZodLooseShape>(shape: T) => z.nullish(z.object(shape))
/** 할 일. 어떤 상태의 것을 물어도 모양은 같다. */
const items = z.object({
  items: list({
    uid: s, number: n, title: text, status: s, description: z.catch(text, null), doneMeans: z.catch(text, null), closeNote: z.catch(text, null), snoozedUntil: n, createdAt: n, updatedAt: n, closedAt: n, chat: maybe({ id: text }), wait: maybe({ text, at: n }),
    question: maybe({ gist: text, text, decisions: z.catch(z.nullish(list({ question: text })), null) }), links: z.catch(z.nullish(list({ kind: text, ref: text, latest: z.catch(text, null), startedAt: z.catch(n, null), active: z.nullish(z.boolean()), wakesAt: n })), null)
  }),
  counts: z.catch(z.nullish(z.record(s, z.number())), null), nextCursor: z.catch(text, null)
})

export const SHAPES = {
  bots: z.object({
    bots: list({ id: s, name: s, agent: text, specialty: text, paused: z.catch(z.nullish(z.boolean()), null), server: maybe({ name: s, on: s }) }),
    unreachable: z.nullish(list({ name: s }))
  }),
  chats: z.object({ chats: list({ id: s, title: text, home: z.optional(z.boolean()), homeOf: z.catch(text, null), closed: z.optional(z.boolean()), lastActivityAt: z.nullish(z.union([s, z.number()])), lastAsked: text }) }),
  jobs: z.object({ items: list({ id: s, title: text, agent: text, workspace: text, state: text, startedAt: n, dispatchId: text, progressNote: text, progressUpdatedAt: n, source: z.catch(maybe({ title: text }), null) }) }),
  items,
  spaces: z.object({ worktrees: list({ worktreeId: s, bot: text, botHome: z.nullish(z.boolean()) }) }),
  sessions: z.object({ agents: list({ orcaSessionId: text, paneKey: text, title: text, worktreeId: text, hostId: text, agent: text, state: s, updatedAt: n }), truncated: z.optional(z.boolean()) }),
  hosts: z.object({ hosts: list({ id: s, name: s, kind: s }) }),
  // 에이전트의 줄은 무엇이든 달라졌는지만 보므로, 모르는 칸도 그대로 둔다.
  states: z.object({ worktrees: z.array(z.object({ agents: z.catch(z.array(z.looseObject({ paneKey: text, orcaSessionId: text })), []) })) }),
  worker: z.object({ dispatch: z.object({ assigneePaneKey: text }) }),
  plans: z.object({ automations: list({ id: s, name: text, prompt: text, bot: maybe({ botId: text }), enabled: z.nullish(z.boolean()), nextRunAt: n, precheck: z.optional(z.unknown()) }) }),
  runs: z.object({ runs: list({ automationId: s, chatSessionId: text, startedAt: n }) }),
  // 메시지는 요청한 수만큼 왔는지로 더 있는지를 가리므로, 버릴 것도 자리를 남긴다.
  inbox: z.object({ messages: z.array(z.catch(z.nullable(z.object({ id: s, type: s, from_handle: s, to_handle: s, run_id: text, thread_id: z.catch(text, null), subject: text, body: text, created_at: s })), null)) }),
  output: z.object({
    projection: z.object({
      runId: text, liveness: z.catch(maybe({ verdict: text }), null), attention: z.catch(maybe({ categories: z.nullish(z.array(s)) }), null),
      stage: z.object({ activity: text, backgroundWait: z.catch(maybe({ since: n, commands: z.nullish(z.array(s)) }), null) })
    }),
    transcript: maybe({ messages: list({
      role: s, timestamp: n, completedAt: n,
      blocks: list({ type: s, text, name: text, state: text, callId: z.catch(text, null), input: z.catch(maybe({ description: text }), null), failure: z.catch(maybe({ kind: text, usageLimit: z.catch(maybe({ resetsAt: n }), null) }), null) })
    }) })
  }),
  chat: z.object({ entries: list({ kind: s, role: text, text, name: text, state: text, tools: z.catch(z.nullish(list({ name: text, state: text })), null) }) })
}

type Shapes = { [K in keyof typeof SHAPES]: z.infer<(typeof SHAPES)[K]> }
export type RawBots = Shapes['bots']
export type RawChat = Shapes['chats']['chats'][number]
export type RawJob = Shapes['jobs']['items'][number]
export type RawItems = Shapes['items']
export type RawItem = RawItems['items'][number]
export type RawSession = Shapes['sessions']['agents'][number]
export type RawPlan = Shapes['plans']['automations'][number]
export type RawLetter = NonNullable<Shapes['inbox']['messages'][number]>
export type RawOutput = Shapes['output']
export type RawTalk = Shapes['chat']
