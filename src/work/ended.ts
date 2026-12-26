import { get, isClosed, isMissing, type Reader, READS } from '../orca/reads.ts'
import type { Bot, Finished } from '../types.ts'
import { put } from '../util/maps.ts'
import { messageOf, once } from '../util/run.ts'
import { itemsOf } from './items.ts'

// 봇마다 오늘 끝낸 할 일. 하루에 수십 개가 끝나는 봇도 있어, 끝난 수가 달라졌을 때만 다시 읽는다.
const PAGES = 5 // 한 봇이 하루에 끝낸 일은 이만큼까지 거슬러 읽는다. 한 쪽은 100개다
const SAFE_MS = 600_000, UNSURE_MS = 60_000, AGAIN_MS = 20_000 // 수가 그대로여도 다시 읽는 때, 수를 알려 주지 않는 Orca에서 다시 읽는 때, 못 읽었을 때 다시 읽는 때
type Who = Pick<Bot, 'id' | 'name' | 'host'>
type Kept = { day: number; done: number | null; due: number; items: readonly Finished[] }
let kept: ReadonlyMap<string, Kept> = new Map()

/** 오늘이 시작된 때. */
export const dayOf = (now: number): number => new Date(now).setHours(0, 0, 0, 0)

/** 새것부터 오늘 것이 끝날 때까지 읽는다. 끝난 뒤에 글을 고친 일은 앞에 섞여 있을 수 있어, 마지막 것이 오늘 고친 것이 아닐 때 멈춘다. */
const readPages = async (who: Who, day: number, ask: Reader, pages = PAGES, cursor?: string): Promise<Finished[]> => {
  const { items, nextCursor } = await ask(READS.closed(who, cursor), who.host), last = items.at(-1)
  const found = itemsOf(items).flatMap(({ id, state, title, at }) => (state === 'done' && at !== null && at >= day ? [{ id, bot: who.id, title, at }] : []))
  if (!nextCursor || pages <= 1 || (last?.updatedAt ?? last?.closedAt ?? 0) < day) return found
  return [...found, ...await readPages(who, day, ask, pages - 1, nextCursor)]
}

/** 이미 읽어 둔 것. 기다리지 않는다. */
export const endedNow = (id: string, now = Date.now()): readonly Finished[] => { const old = kept.get(id); return old?.day === dayOf(now) ? old.items : [] }
/** 봇 하나가 오늘 끝낸 일. done은 그 봇이 이제까지 끝낸 할 일의 수로, 모르면 null이다. 못 읽으면 앞서 읽은 것을 돌려주고 조금 뒤에 다시 읽는다. */
export const readEnded = async (who: Who, done: number | null, now = Date.now(), ask: Reader = get): Promise<readonly Finished[]> => {
  const day = dayOf(now), old = kept.get(who.id), seen = endedNow(who.id, now)
  if (done === 0) return []
  if (old?.day === day && old.done === done && now < old.due) return seen
  return once(`ended ${who.id}`, async () => {
    const found = await readPages(who, day, ask).catch((error: unknown) => {
      const never = isMissing(error) || isClosed(error)
      if (!never) console.error('오늘 끝난 일을 읽지 못했습니다:', messageOf(error))
      return { due: now + (never ? SAFE_MS : AGAIN_MS) }
    })
    const next = 'due' in found ? { due: found.due, items: seen } : { due: now + (done === null ? UNSURE_MS : SAFE_MS), items: found }
    kept = put(kept, who.id, { day, done, ...next })
    return next.items
  })
}
