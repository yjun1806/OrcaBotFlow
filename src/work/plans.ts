import { get, READS } from '../orca/reads.ts'
import type { RawPlan } from '../orca/shapes.ts'
import { put } from '../util/maps.ts'
import type { Plan, Run } from './asked.ts'

const KEEP_MS = 17_000
const REMEMBER = 100
const NEVER = Date.UTC(9000, 0) // 손으로만 돌리는 예약은 다음 시각이 9999년으로 온다
/** known에는 이제 없는 예약도 있다. 한 번만 도는 예약은 봇이 시작하면서 지우므로, 기억해 두지 않으면 사람이 시킨 일로 보인다. */
export type Plans = { plans: Plan[]; known: Plan[]; runs: Run[] }
let kept: ReadonlyMap<string, { until: number; found: Plans }> = new Map()

/** Orca가 준 예약에서 쓸 것만 고른다. */
export const planOf = (raw: RawPlan): Plan[] => (raw.bot?.botId ? [{
  id: raw.id, bot: raw.bot.botId, name: raw.name ?? '', prompt: raw.prompt ?? '', enabled: raw.enabled !== false, checks: !!raw.precheck, next: raw.nextRunAt && raw.nextRunAt < NEVER ? raw.nextRunAt : 0
}] : [])

/** 예약과 그 실행 기록. 읽지 못하면 예약인지 가르지 못할 뿐 나머지는 그대로 나온다. */
export const readPlans = async (host: string): Promise<Plans> => {
  const old = kept.get(host)
  if (old && Date.now() < old.until) return old.found
  const [listed, ran] = await Promise.all([get(READS.plans(), host).catch(() => null), get(READS.runs(), host).catch(() => null)])
  const plans = (listed?.automations ?? []).flatMap(planOf), ids = new Set(plans.map((plan) => plan.id))
  const found: Plans = {
    plans, known: [...plans, ...(old?.found.known ?? []).filter((plan) => !ids.has(plan.id))].slice(0, REMEMBER),
    runs: (ran?.runs ?? []).flatMap((run) => (run.chatSessionId && run.startedAt ? [{ plan: run.automationId, chat: run.chatSessionId, at: run.startedAt }] : []))
  }
  kept = put(kept, host, { until: Date.now() + KEEP_MS, found })
  return found
}
