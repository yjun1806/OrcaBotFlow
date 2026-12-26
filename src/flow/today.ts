import type { Finished, ItemState, Moved, Today } from '../types.ts'
import { dayOf } from '../util/day.ts'
import type { Own } from '../work/items.ts'

const LATEST = 50 // 목록으로 펼칠 수 있게 보내는 것. 나머지는 수만 센다
const OPEN: ReadonlySet<ItemState> = new Set<ItemState>(['working', 'waiting', 'needs_you'])
type One = { id: string; bot: string; state: ItemState; at: number }
/** 맡은 봇이 바뀌어 두 봇에게서 읽힌 일은 한 번만 센다. */
const once = <T extends { id: string }>(list: readonly T[]): T[] => [...new Map(list.toReversed().map((item) => [item.id, item])).values()]

/** 한 그룹의 할 일 가운데 오늘 움직인 것. 오늘 끝났거나 오늘 지금 상태가 된 것, 그리고 어제부터 이어서 하는 것이다. 하나도 없으면 없다. */
export const todayOf = (members: readonly string[], ended: ReadonlyMap<string, readonly Finished[]>, open: ReadonlyMap<string, readonly Own[]>, isLive: (item: Own) => boolean, now: number): Today | null => {
  const day = dayOf(now), done = once(members.flatMap((id) => ended.get(id) ?? [])).sort((a, b) => b.at - a.at), closed = new Set(done.map(({ id }) => id)) // 방금 끝난 일이 앞서 읽은 목록에는 아직 하는 중으로 남아 있을 수 있다
  const going = once(members.flatMap((bot) => (open.get(bot) ?? []).flatMap((item): One[] => {
    const at = item.at ?? now
    return OPEN.has(item.state) && !closed.has(item.id) && (at >= day || (item.state === 'working' && isLive(item))) ? [{ id: item.id, bot, state: item.state, at }] : []
  })))
  const all: One[] = [...done.map((item) => ({ ...item, state: 'done' as const })), ...going]
  if (!all.length) return null
  const cells = Map.groupBy(all.map(({ at, state, bot }): Omit<Moved, 'count'> => ({ hour: at < day ? -1 : new Date(at).getHours(), state, bot })), ({ hour, state, bot }) => `${hour} ${state} ${bot}`)
  return { moved: [...cells.values()].flatMap(([cell, ...more]) => (cell ? [{ ...cell, count: more.length + 1 }] : [])).sort((a, b) => a.hour - b.hour), latest: done.slice(0, LATEST) }
}
