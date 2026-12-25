import * as z from 'zod/mini'

// 에이전트가 부른 하위 에이전트. Orca는 뒤에서 돌린 명령도 같은 목록에 적으므로 에이전트만 고른다.
const text = z.nullish(z.string())
const KID = z.object({
  id: z.string(), kind: z.literal('agent'), membership: z.literal('live'), state: z.enum(['working', 'waiting', 'blocked']),
  name: text, description: text, agentType: text, firstObservedAt: z.nullish(z.number()), operation: z.catch(z.nullish(z.object({ toolName: text })), null)
})
export type Kid = z.infer<typeof KID>
const NONE: readonly Kid[] = []

/** 다른 컴퓨터는 봇 자신의 상태를 status에, 이 컴퓨터는 mainAgent에 적는다. */
type Row = { status?: unknown; mainAgent?: unknown; children?: unknown; subagentObservation?: unknown }
/** 살아 있는지 Orca도 모르는(unverifiable) 것은 없는 것으로 본다. */
const childrenOf = ({ children, subagentObservation }: Row): readonly unknown[] => (Array.isArray(children) && subagentObservation !== 'unverifiable' ? children : [])

/** 지금 도는 하위 에이전트. 끝난 것은 뺀다. 먼저 시작한 것이 앞에 온다. */
export const kidsIn = (row: Row): readonly Kid[] => {
  const children = childrenOf(row)
  if (!children.length) return NONE
  const kids = children.flatMap((child) => { const { success, data } = KID.safeParse(child); return success ? [data] : [] })
  return kids.length ? kids.toSorted((a, b) => (a.firstObservedAt ?? 0) - (b.firstObservedAt ?? 0)) : NONE
}
const LIVE = z.object({ membership: z.literal('live') }), DONE = z.object({ state: z.literal('done') })
/** 봇은 말을 마쳤고, 뒤에서 돌린 명령이나 하위 에이전트만 도는지. */
export const isBehind = (row: Row): boolean => (row.status === undefined ? DONE.safeParse(row.mainAgent).success : row.status === 'idle') && childrenOf(row).some((child) => LIVE.safeParse(child).success)
/** 하위 항목이 시작하거나 끝난 것만 가르는 값. 무슨 도구를 쓰는지는 자주 바뀌고, 그것으로는 일을 시작하거나 멈춘 것이 아니다. */
export const kidsMark = (children: unknown): unknown => (Array.isArray(children) ? children.map((child: { id?: unknown; state?: unknown; membership?: unknown } | null) => [child?.id, child?.state, child?.membership]) : children)
