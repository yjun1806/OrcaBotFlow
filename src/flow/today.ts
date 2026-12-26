import type { Finished, Today } from '../types.ts'

const LATEST = 50 // 목록으로 펼칠 수 있게 보내는 것. 나머지는 수만 센다
/** 한 그룹이 오늘 끝낸 일. 시간마다 몇 개인지, 봇마다 몇 개인지와 새것 몇 건이다. 끝난 것이 없으면 없다. */
export const todayOf = (members: readonly string[], ended: ReadonlyMap<string, readonly Finished[]>): Today | null => {
  const all = [...new Map(members.flatMap((id) => ended.get(id) ?? []).toReversed().map((item) => [item.id, item])).values()].sort((a, b) => b.at - a.at) // 맡은 봇이 바뀌어 두 봇에게서 읽힌 일은 한 번만 센다
  if (!all.length) return null
  const hours = Map.groupBy(all, (item) => new Date(item.at).getHours()), bots = Map.groupBy(all, (item) => item.bot), countOf = (id: string) => bots.get(id)?.length ?? 0
  return {
    hours: Array.from({ length: 24 }, (_, hour) => hours.get(hour)?.length ?? 0), latest: all.slice(0, LATEST),
    bots: members.flatMap((id) => (countOf(id) ? [{ id, count: countOf(id) }] : [])).sort((a, b) => b.count - a.count)
  }
}
