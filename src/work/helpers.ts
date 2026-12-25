import type { Signal } from '../orca/signal.ts'
import type { Doing, DoingKind, Helper } from '../types.ts'
import { mask } from '../util/text.ts'
import { toolKind } from './live.ts'

const STOPPED: Readonly<Record<string, DoingKind>> = { waiting: 'wait', blocked: 'blocked' }
/** 이 에이전트가 부른 하위 에이전트가 맡은 일과 지금 하는 동작. 동작은 도구의 종류만 내보내고, 명령의 내용은 내보내지 않는다. */
export const helpersOf = (signal: Signal | null, key: string | null | undefined): Helper[] =>
  (signal?.kids(key) ?? []).map(({ id, state, description, name, agentType, operation, firstObservedAt }) => ({
    id, title: mask([description, name, agentType].find((text) => text?.trim())), doing: STOPPED[state] ?? (operation?.toolName ? toolKind(operation.toolName) : null), since: firstObservedAt ?? null
  }))

const HELD = new Set<DoingKind>(['wait', 'background'])
/** 하위 에이전트가 도는 동안 말을 멈춘 일은, 다음 지시나 명령이 아니라 하위 에이전트를 기다린다. 이름을 아는 명령도 함께 기다리면 그 이름을 그대로 보여 준다.
 * behind는 봇이 말을 마쳤고 뒤에서 돌린 것만 돈다고 Orca가 적은 것이다. 이때는 생각하는 중이 아니다. */
export const waitingOn = (doing: Doing | null, helpers: readonly Helper[], behind: boolean): Doing | null => {
  if (!doing) return null
  if (doing.kind === 'think' && behind) return { ...doing, kind: helpers.length ? 'delegate' : 'background' }
  return helpers.length && HELD.has(doing.kind) && !doing.note ? { ...doing, kind: 'delegate' } : doing
}
