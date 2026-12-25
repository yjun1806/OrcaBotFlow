import * as z from 'zod/mini'
import type { Limit } from '../types.ts'
import { put, tail } from '../util/maps.ts'
import { once } from '../util/run.ts'
import { offsetOf, shifted } from './clock.ts'
import { call } from './link.ts'

// 계정을 바꾸면 한도는 풀리지만, Orca에는 앞 계정이 풀리는 때로 잡아 둔 예약이 한동안 남는다.
// 그래서 한도에 걸린 대화가 지금 쓰는 계정에 여유가 있는지 따로 묻는다. 계정의 이름과 메일은 읽지 않는다.
const USAGE = z.object({ status: z.literal('ok'), rateLimits: z.catchall(z.object({ updatedAt: z.number() }), z.unknown()) })
const WINDOW = z.object({ usedPercent: z.number(), resetsAt: z.nullish(z.number()) })
const SAME_MS = 300_000 // 같은 한도라도 풀리는 때가 조금 다르게 적힐 수 있다

/** 그 계정에 여유가 있는지. 다 쓴 한도가 있거나, 멈추게 한 그 한도가 아직 보이거나, 멈추기 전에 잰 사용량이면 없는 것으로 본다. */
export const roomIn = (value: unknown, { at }: Pick<Limit, 'at'>, since: number | null): boolean => {
  const { data } = USAGE.safeParse(value)
  if (!data || data.rateLimits.updatedAt < (since ?? 0)) return false
  const windows = Object.values(data.rateLimits).flatMap((item) => WINDOW.safeParse(item).data ?? [])
  return windows.length > 0 && windows.every(({ usedPercent, resetsAt }) => usedPercent < 100 && Math.abs((resetsAt ?? 0) - at) > SAME_MS)
}

const AGAIN_MS = 60_000, KEPT = 50
let rooms: ReadonlyMap<string, { at: number; open: boolean }> = new Map()
type Stopped = { host: string; session: string | null | undefined; limit: Limit; since: number | null }
/** 한도에 걸린 대화가 지금 이어서 할 수 있는지. 기다리지 않고 앞서 안 것을 돌려주며, 오래됐으면 뒤에서 다시 묻는다. 같은 때에 풀리는 대화는 같은 계정을 쓰던 것이라 하나만 묻는다. */
export const roomNow = ({ host, session, limit, since }: Stopped, now: number, ask: typeof call = call): boolean => {
  const key = `${host} ${limit.at}`, old = rooms.get(key)
  if (session && /^[\w-]+$/.test(session) && !(old && now - old.at < AGAIN_MS)) { // 터미널에서 도는 에이전트는 계정을 물을 수 없다
    void once(`room ${key}`, async () => {
      const open = await ask('agentSession.accountUsage', { sessionId: session }, host).then((value) => roomIn(shifted(value, offsetOf(host)), limit, since), () => false)
      rooms = tail(put(rooms, key, { at: now, open }), KEPT)
    })
  }
  return !!old?.open
}
