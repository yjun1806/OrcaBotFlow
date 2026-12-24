import type { BotFlow, Flow, Limit, Work } from '../src/types.ts'

// 예시 팀의 일부가 사용 한도에 걸린 화면. 주소에 &limit을 붙이면 나오고, &limit=open이면 계정을 바꾸어 일부가 풀린 화면이 나온다.
const MIN = 60_000, DAY = 1_440 * MIN
const stopped = (work: Work, since: number, limit: Limit): Work => ({ ...work, doing: { kind: 'limit', since, limit } })

export const limited = (flow: Flow, now: number, open = false): Flow => {
  const soon = Math.ceil((now + 70 * MIN) / (10 * MIN)) * 10 * MIN, auto = { at: soon, auto: true }, own = { at: soon, auto: false }, week = { at: soon + 3 * DAY, auto: false }
  const jobs: Readonly<Record<string, Limit>> = { w1: auto, w3: open ? { ...auto, open } : auto, w4: own }, bots: Readonly<Record<string, BotFlow['limit']>> = { maple: { ...auto, ...(open ? { open } : {}), since: now - 12 * MIN }, otto: { ...week, since: now - 190 * MIN } }
  const show = (bot: BotFlow): BotFlow => ({ ...bot, waits: [], held: 0, limit: bots[bot.id] ?? null, work: bot.work.map((work) => { const limit = jobs[work.id]; return limit ? stopped(work, now - 9 * MIN, limit) : work }) })
  return { ...flow, groups: flow.groups.map((group) => ({ ...group, bots: group.bots.map(show) })) }
}
