import type { Flow, Work } from '../src/types.ts'
import { everyone, moving } from './layout.ts'

/** 작업을 언제부터 보았는지. since는 시작하는 것을 본 때이고, 처음부터 돌고 있던 것은 null이다. seen은 도는 것을 마지막으로 본 때다. */
export type Sight = { since: number | null; seen: number }
export type Sights = ReadonlyMap<string, Sight>

const FRESH_MS = 60_000
/** 읽을 때마다 새로 시작한 작업을 가려낸다. 잠깐 멈췄다 이어서 도는 것은 시작으로 보지 않는다. last는 앞서 읽은 때다. 처음이거나 오래 멈춰 두었다 읽은 것이면 무엇이 새것인지 알 수 없다. */
export const sightsOf = (old: Sights, { groups, at }: Pick<Flow, 'groups' | 'at'>, last: number | null): Sights => {
  const blind = last === null || at - last >= FRESH_MS
  const kept = [...old].filter(([, { seen }]) => at - seen < FRESH_MS), held = new Map(kept), works = groups.flatMap((group) => everyone(group).flatMap((bot) => bot.work.filter(moving)))
  return new Map([...kept, ...works.map(({ id }) => [id, { since: held.has(id) ? held.get(id)?.since ?? null : blind ? null : at, seen: at }] as const)])
}
/** 시작한 때가 적혀 있으면 그것을, 없으면 시작하는 것을 본 때를 쓴다. */
const startOf = ({ id, at }: Pick<Work, 'id' | 'at'>, sights: Sights) => Math.max(at ?? 0, sights.get(id)?.since ?? 0)
export const isFresh = (work: Work, sights: Sights, now: number): boolean => moving(work) && now - startOf(work, sights) < FRESH_MS
/** 다음에 N을 떼야 할 때. 붙은 것이 없으면 끝이 없는 때다. */
export const nextStale = ({ groups }: Pick<Flow, 'groups'>, sights: Sights, now: number): number => Math.min(...groups.flatMap((group) => everyone(group).flatMap((bot) => bot.work.filter((work) => isFresh(work, sights, now)).map((work) => startOf(work, sights) + FRESH_MS))), Infinity)
