import { korean, mask, spoken } from './text.js'

const TOOLS = { Bash: 'command', Edit: 'edit', Write: 'edit', MultiEdit: 'edit', NotebookEdit: 'edit', Read: 'read', Grep: 'read', Glob: 'read', Task: 'delegate', Agent: 'delegate', WebSearch: 'web', WebFetch: 'web' }
/** 한국어로 볼 때는 봇이 섞어 쓰는 영어 혼잣말을 빼고, 다른 언어로 볼 때는 모두 보여 준다. */
const readable = (text, lang) => (lang === 'ko' ? korean(text) : !!text?.trim())
const toolKind = (name) => TOOLS[name] ?? 'tool'

const talks = (message) => message?.role === 'assistant' && message.blocks.every((block) => block.type === 'text')
const behind = (messages) => messages.some((message) => message.blocks.some((block) => block.type === 'background-task' && block.state === 'working'))
/** 말을 마치고 멈춘 것이 생각 중인지, 뒤에서 돌린 명령을 기다리는 것인지는 더 앞의 출력을 봐야 안다. */
export const unsure = ({ transcript }) => talks(transcript?.messages.at(-1)) && !behind(transcript.messages)

const doingOf = (activity, messages, lang) => {
  const last = messages.at(-1)
  if (!last) return null
  const since = last.completedAt ?? last.timestamp ?? null
  if (activity && activity !== 'working') return { kind: 'wait', since }
  const tool = last.blocks.find((block) => block.type === 'tool-call' && block.state === 'running')
  if (tool) return { kind: toolKind(tool.name), since: last.timestamp ?? null, note: readable(tool.input?.description, lang) ? mask(tool.input.description, 60) : '' }
  return { kind: talks(last) && behind(messages) ? 'background' : 'think', since }
}

/** 작업의 최근 출력에서 지금 하는 일과 바로 앞의 말을 고른다. 명령과 그 결과는 내보내지 않는다. earlier는 앞서 읽은 말이라, 출력을 조금만 받아도 이어진다. */
export const liveOf = ({ projection, transcript }, startedAt = 0, lang = 'ko', earlier = []) => {
  const messages = transcript?.messages ?? []
  const heard = messages
    .filter((message) => message.role === 'assistant' || message.role === 'reasoning')
    .flatMap((message) => message.blocks.filter((block) => block.type === 'text' && readable(block.text, lang)).map((block) => ({ text: spoken(block.text), at: message.timestamp ?? null })))
  const from = heard.find((item) => item.at)?.at
  const said = [...earlier.filter((item) => item && item.at && (from == null || item.at < from)), ...heard]
    // 같은 세션이 이어서 맡은 작업이면 앞 작업에서 한 말이 섞여 있다.
    .filter((item) => !item.at || item.at >= (startedAt ?? 0))
    .filter((item, i, all) => item.text && item.text !== all[i - 1]?.text)
  return { run: projection.runId ?? null, doing: doingOf(projection.stage.activity, messages, lang), now: said.at(-1) ?? null, before: said.at(-2) ?? null }
}

/** 봇과 사람이 나누는 대화는 시각 없이 순서만 온다. */
export const askedIn = ({ entries }) => entries.filter((entry) => entry.role === 'user').map((entry) => entry.text).reverse()
export const liveChat = ({ entries }, updatedAt, lang = 'ko') => {
  const asked = entries.findLastIndex((entry) => entry.role === 'user')
  const said = entries.slice(asked + 1).findLast((entry) => entry.role === 'assistant' && readable(entry.text, lang))
  const tool = entries.at(-1)?.kind === 'tool' && entries.at(-1).state === 'running' ? entries.at(-1) : null
  return { run: null, doing: { kind: tool ? toolKind(tool.name) : 'think', since: updatedAt ?? null }, now: said ? { text: spoken(said.text), at: null } : null, before: null }
}
