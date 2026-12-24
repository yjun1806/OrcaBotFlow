import * as z from 'zod/mini'
import type { Limit } from '../types.ts'

// 규칙은 Orca의 앱과 같다. 이어서 할 시각이 따로 있으면 그 시각을, 없으면 한도가 풀리는 시각을 쓴다.
const LIMIT = z.object({ resetsAt: z.number(), continueAt: z.nullish(z.number()), state: z.nullish(z.string()) })
const LATE_MS = 600_000 // Orca가 알아서 이어서 할 때는 예정보다 조금 늦을 수 있어, 이만큼은 아직 멈춘 것으로 본다

/** 대화의 상태에 적힌 사용 한도. 걸린 적이 없으면 null이다. */
export const limitIn = (value: unknown): Limit | null => {
  const { data } = value ? LIMIT.safeParse(value) : { data: undefined }
  return data ? { at: data.continueAt ?? data.resetsAt, auto: data.state === 'scheduled' } : null
}
/** 아직 한도에 걸려 있는지. 이미 이어서 한 것도 Orca의 상태에는 지난 시각으로 남아 있다. */
export const inForce = ({ at, auto }: Limit, now: number): boolean => at + (auto ? LATE_MS : 0) > now
