import type { BotFlow, Limit, Work } from '../src/types.ts'
import { moment } from './text.ts'
import { t } from './words.ts'

/** 「사용 한도 · 16:20에 이어서 함」. Orca가 알아서 이어서 하지 않으면 한도가 풀리는 때를, 그때도 모르면 한도에 걸렸다는 것만 적는다. 계정을 바꾸어 풀렸으면 「한도 풀림 · 지금 이어서 할 수 있음」이라고 적는다. */
export const limitText = (limit: Limit | null | undefined, now: number, name = limit?.open ? t.lifted : t.doing.limit[0]): string => (limit ? `${name} · ${limit.open ? t.ready : (limit.auto ? t.resumes : t.resets)(moment(limit.at, now))}` : name)
/** 펼쳤을 때의 긴 글. 지금 이어서 할 수 있어도 Orca에 예약이 남아 있으면, 그대로 두었을 때 언제 이어지는지도 적는다. */
export const limitLong = (limit: Limit | null | undefined, now: number): string => `${limitText(limit, now, t.doing.limit[1])}${limit?.open && limit.auto ? ` · ${t.booked(moment(limit.at, now))}` : ''}`
export const isLimited = (work: Work): boolean => work.doing?.kind === 'limit'
/** 가장 먼저 풀리는 것이 앞이다. */
const when = ({ doing }: Work) => (doing?.limit?.open ? 0 : doing?.limit?.at ?? Infinity)
const bySoon = (a: Work, b: Work) => when(a) - when(b) || 0
export const soonest = (works: readonly Work[]): Work | undefined => works.filter(isLimited).sort(bySoon)[0]

/** 움직이는 일이 없는 봇이 사용 한도 때문에 멈춘 것. jobs는 봇의 대화는 괜찮고 맡은 작업만 걸렸을 때 그 수다. */
export type Limited = { limit: Limit | null; since: number | null; jobs: number }
export const limitedBy = ({ limit, work }: BotFlow): Limited | null => {
  if (limit) return { limit, since: limit.since, jobs: 0 }
  const first = soonest(work)?.doing
  return first ? { limit: first.limit ?? null, since: first.since, jobs: work.filter(isLimited).length } : null
}
