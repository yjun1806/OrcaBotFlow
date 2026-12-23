import * as z from 'zod/mini'

// zod/mini를 써서 작업자의 크기와 메모리를 줄인다. 모양에 없는 칸은 버린다.
const s = z.string(), n = z.nullish(z.number()), text = z.nullish(s)
const list = <T extends z.core.$ZodLooseShape>(shape: T) => z.array(z.object(shape)), maybe = <T extends z.core.$ZodLooseShape>(shape: T) => z.nullish(z.object(shape))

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

type Shapes = { [K in keyof typeof SHAPES]: z.infer<(typeof SHAPES)[K]> }
export type RawChat = Shapes['chats']['chats'][number]
export type RawJob = Shapes['jobs']['items'][number]
export type RawAsk = Shapes['asks']['items'][number]
export type RawSession = Shapes['sessions']['agents'][number]
export type RawPlan = Shapes['plans']['automations'][number]
export type RawLetter = Shapes['inbox']['messages'][number]
export type RawOutput = Shapes['output']
export type RawTalk = Shapes['chat']
