import { chatIn } from '../orca/place.ts'
import { get, type Reader, READS } from '../orca/reads.ts'
import { put, tail } from '../util/maps.ts'
import { once } from '../util/run.ts'

// 작업을 맡은 에이전트가 누구인지. 정해지면 바뀌지 않으므로 작업마다 한 번만 묻는다.
const KEPT = 5_000, AGAIN_MS = 60_000
/** Orca가 직접 여는 대화는 자리의 이름에 대화 번호가 들어 있고, 터미널에서 도는 에이전트는 자리의 이름으로 찾는다. */
export const agentIn = (pane: string | null | undefined): string | null => (pane ? chatIn(pane) ?? pane : null)
let keys: ReadonlyMap<string, { key: string | null; at: number }> = new Map()

/** 이미 아는 에이전트. 기다리지 않는다. */
export const workerNow = (dispatch: string): string | null => keys.get(dispatch)?.key ?? null
/** 그 작업을 맡은 에이전트. 알아내지 못하면 한동안 다시 묻지 않는다. */
export const workerOf = async (dispatch: string, host: string, read: Reader = get, now = Date.now()): Promise<string | null> => {
  const old = keys.get(dispatch)
  if (old && (old.key || now - old.at < AGAIN_MS)) return old.key
  return once(`worker ${dispatch}`, async () => {
    const key = await read(READS.worker(dispatch), host).then(({ dispatch: item }) => agentIn(item.assigneePaneKey), () => null)
    keys = tail(put(keys, dispatch, { key, at: now }), KEPT)
    return key
  })
}
