import type { RawOutput, RawTalk } from '../orca/shapes.ts'
import type { Doing, DoingKind, Lang, Limit, Live, Said } from '../types.ts'
import { korean, mask, spoken } from '../util/text.ts'

type Message = NonNullable<RawOutput['transcript']>['messages'][number]
type Text = string | null | undefined

// 같은 도구도 에이전트마다 이름이 다르다. 대소문자와 이음표를 떼고 맞춰 본다.
const NAMES: Partial<Record<DoingKind, string>> = {
  command: 'bash shell localshell powershell terminal execute execcommand runcommand runshellcommand runterminalcmd runterminalcommand',
  edit: 'edit write diff patch replace multiedit notebookedit editfile writefile createfile applypatch strreplace strreplaceeditor searchreplace',
  read: 'read view grep glob ls list find search readfile readmanyfiles viewimage listdir listdirectory grepsearch filesearch codebasesearch searchfilecontent',
  delegate: 'task agent spawnagent', web: 'websearch webfetch googlewebsearch fetch'
}
const TOOLS = new Map(Object.entries(NAMES).flatMap(([kind, names]) => names.split(' ').map((name) => [name, kind as DoingKind] as const)))
/** 한국어로 볼 때는 봇이 섞어 쓰는 영어 혼잣말을 빼고, 다른 언어로 볼 때는 모두 보여 준다. */
const readable = (text: Text, lang: Lang) => (lang === 'ko' ? korean(text) : !!text?.trim())
export const toolKind = (name: Text): DoingKind => TOOLS.get((name ?? '').toLowerCase().replace(/[^a-z]/g, '')) ?? 'tool'

const talks = (message: Message | undefined) => message?.role === 'assistant' && message.blocks.every((block) => block.type === 'text')
const behind = (messages: readonly Message[]) => messages.some((message) => message.blocks.some((block) => block.type === 'background-task' && block.state === 'working'))
type Stage = RawOutput['projection']['stage']
/** 말을 마치고 멈춘 것이 생각 중인지, 뒤에서 돌린 명령을 기다리는 것인지는 Orca가 알려 주거나 더 앞의 출력을 봐야 안다. */
export const unsure = ({ projection, transcript }: Pick<RawOutput, 'transcript'> & Partial<Pick<RawOutput, 'projection'>>): boolean => !projection?.stage.backgroundWait && talks(transcript?.messages.at(-1)) && !behind(transcript?.messages ?? [])

/** 뒤에서 돌리고 기다리는 명령에 봇이 붙인 이름. */
const waitedFor = (held: NonNullable<Stage['backgroundWait']>, lang: Lang) => { const name = held.commands?.find((command) => readable(command, lang)); return name ? mask(name, 60) : '' }
/** 사람이 답하거나 승인해야 이어지는 상태. 둘 중 어느 것으로 적는지는 에이전트마다 다르다. */
const HUMAN = new Set(['waiting', 'blocked'])
export const needsHuman = (state: Text): boolean => HUMAN.has(state ?? '')
/** 작업이 자기를 맡긴 봇에게 물은 것. Orca도 이것을 사람을 기다리는 것보다 먼저 본다. */
const ASKING = new Set(['input', 'approval'])
const doingOf = ({ stage, liveness, attention }: RawOutput['projection'], messages: readonly Message[], lang: Lang): Doing | null => {
  const last = messages.at(-1), { activity, backgroundWait: held } = stage, since = last?.completedAt ?? last?.timestamp ?? null
  if (liveness?.verdict === 'exited') return { kind: 'gone', since } // Orca의 목록에는 아직 실행 중으로 남아 있다
  if (attention?.categories?.some((item) => ASKING.has(item))) return { kind: 'asks', since }
  if (needsHuman(activity)) return { kind: 'blocked', since }
  if (!last) return null
  const stop = last.blocks.find(({ failure }) => failure?.kind === 'usageLimitReached')?.failure, resets = stop?.usageLimit?.resetsAt
  if (stop) return { kind: 'limit', since, ...(resets ? { limit: { at: resets, auto: false } } : {}) } // Orca는 한도에 걸린 작업도 일하는 중으로 적는다
  if (activity && activity !== 'working' && activity !== 'unknown') return { kind: 'wait', since } // 모른다고 적힌 것은 출력을 보고 가린다
  const tool = last.blocks.find((block) => block.type === 'tool-call' && block.state === 'running')
  if (tool) return { kind: toolKind(tool.name), since: last.timestamp ?? null, note: readable(tool.input?.description, lang) ? mask(tool.input?.description, 60) : '' }
  if (held) return { kind: 'background', since: held.since ?? since, note: waitedFor(held, lang) }
  return { kind: talks(last) && behind(messages) ? 'background' : 'think', since }
}

/** 앞서 읽은 상태를 지금에 맞춘다. 한도에 걸린 것은 출력이 그대로여도 시간이 지나면 풀리고, 이어서 일하기 시작하면 곧바로 사라져야 한다. 출력에는 처음 알린 시각만 남으므로, Orca가 그보다 먼저 풀렸다고 적었으면(lifted) 그쪽을 따른다. */
export const settled = (doing: Doing | null, { limit, lifted, busy, at }: { limit: Limit | null; lifted: boolean; busy: boolean; at: number | null }, now: number): Doing | null => {
  if (limit && doing?.kind !== 'gone') return { kind: 'limit', since: doing?.since ?? at, limit }
  if (doing?.kind !== 'limit') return doing
  if (busy) return { kind: 'think', since: at }
  return lifted || (doing.limit && doing.limit.at <= now) ? { kind: 'wait', since: doing.since } : doing
}

/** 작업의 최근 출력에서 지금 하는 일과 바로 앞의 말을 고른다. 명령과 그 결과는 내보내지 않는다. earlier는 앞서 읽은 말이라, 출력을 조금만 받아도 이어진다. */
export const liveOf = ({ projection, transcript }: RawOutput, startedAt: number | null = 0, lang: Lang = 'ko', earlier: readonly (Said | null)[] = []): Live => {
  const messages = transcript?.messages ?? []
  const heard = messages
    .filter((message) => message.role === 'assistant' || message.role === 'reasoning')
    .flatMap((message) => message.blocks.filter((block) => block.type === 'text' && readable(block.text, lang)).map((block) => ({ text: spoken(block.text), at: message.timestamp ?? null })))
  const from = heard.find((item) => item.at)?.at
  const said = [...earlier.filter((item) => item !== null).filter((item) => item.at && (from == null || item.at < from)), ...heard]
    // 같은 세션이 이어서 맡은 작업이면 앞 작업에서 한 말이 섞여 있다.
    .filter((item) => !item.at || item.at >= (startedAt ?? 0))
    .filter((item, i, all) => item.text && item.text !== all[i - 1]?.text)
  return { run: projection.runId ?? null, doing: doingOf(projection, messages, lang), now: said.at(-1) ?? null, before: said.at(-2) ?? null }
}

/** 봇과 사람이 나누는 대화는 시각 없이 순서만 온다. */
export const askedIn = ({ entries }: RawTalk): Text[] => entries.filter((entry) => entry.role === 'user').map((entry) => entry.text).reverse()
export const liveChat = ({ entries }: RawTalk, updatedAt: number | null | undefined, lang: Lang = 'ko'): Live => {
  const asked = entries.findLastIndex((entry) => entry.role === 'user')
  const said = entries.slice(asked + 1).findLast((entry) => entry.role === 'assistant' && readable(entry.text, lang))
  const last = entries.at(-1), tool = last?.kind === 'tool' && last.state === 'running' ? last : null
  return { run: null, doing: { kind: tool ? toolKind(tool.name) : 'think', since: updatedAt ?? null }, now: said ? { text: spoken(said.text), at: null } : null, before: null }
}
