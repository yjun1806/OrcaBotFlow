import { get, isMissing, READS } from '../orca/reads.ts'
import type { RawPlan } from '../orca/shapes.ts'
import { SAFE_MS, type Signal } from '../orca/signal.ts'
import { put } from '../util/maps.ts'
import type { Plan, Run } from './asked.ts'

const KEEP_MS = 17_000
const REMEMBER = 100
const NEVER = Date.UTC(9000, 0) // 손으로만 돌리는 예약은 다음 시각이 9999년으로 온다
/** known에는 이제 없는 예약도 있다. 한 번만 도는 예약은 봇이 시작하면서 지우므로, 기억해 두지 않으면 사람이 시킨 일로 보인다. */
/** ok가 아니면 예약을 읽지 못해, 새로 온 말이 예약인지 사람의 말인지 가를 수 없다. */
export type Plans = { ok: boolean; plans: Plan[]; known: Plan[]; runs: Run[] }
let kept: ReadonlyMap<string, { at: number; mark: number | null; found: Plans }> = new Map()

/** Orca가 준 예약에서 쓸 것만 고른다. */
export const planOf = (raw: RawPlan): Plan[] => (raw.bot?.botId ? [{
  id: raw.id, bot: raw.bot.botId, name: raw.name ?? '', prompt: raw.prompt ?? '', enabled: raw.enabled !== false, checks: !!raw.precheck, next: raw.nextRunAt && raw.nextRunAt < NEVER ? raw.nextRunAt : 0
}] : [])

/** 예약과 그 실행 기록. 읽지 못하면 예약인지 가르지 못할 뿐 나머지는 그대로 나온다. */
export const readPlans = async (host: string, signal: Signal | null = null): Promise<Plans> => {
  const old = kept.get(host), now = Date.now(), mark = signal?.turn ?? null
  if (old && now - old.at < (mark !== null && mark === old.mark ? SAFE_MS : KEEP_MS)) return old.found
  const [listed, ran] = await Promise.all([get(READS.plans(), host).catch((error: unknown) => (isMissing(error) ? { automations: [] } : null)), get(READS.runs(), host).catch(() => null)])
  const plans = listed ? listed.automations.flatMap(planOf) : old?.found.plans ?? [], ids = new Set(plans.map((plan) => plan.id))
  const found: Plans = {
    ok: !!listed, plans, known: [...plans, ...(old?.found.known ?? []).filter((plan) => !ids.has(plan.id))].slice(0, REMEMBER),
    runs: (ran?.runs ?? []).flatMap((run) => (run.chatSessionId && run.startedAt ? [{ plan: run.automationId, chat: run.chatSessionId, at: run.startedAt }] : []))
  }
  kept = put(kept, host, { at: now, mark, found })
  return found
}
