import { get, type Reader, READS } from '../orca/reads.ts'
import { roomNow } from '../orca/room.ts'
import { quiet, type Signal } from '../orca/signal.ts'
import type { Helper, Lang, Live } from '../types.ts'
import { only, put } from '../util/maps.ts'
import { helpersOf, waitingOn } from './helpers.ts'
import type { Job } from './lists.ts'
import { liveOf, settled, unsure } from './live.ts'
import { workerOf } from './workers.ts'

const LONG = 24, SHORT = 8, RECENT_MS = 10_000 // 작업의 출력을 받는 길이
const KEEP_MS = 120_000 // 이만큼 아무도 찾지 않은 출력은 버린다. 수로 자르면 그보다 많은 작업이 돌 때 넣자마자 밀려나, 매번 모두 다시 읽는다
/** at은 읽은 때, seen은 그 뒤로 달라지지 않았음을 마지막으로 확인한 때다. */
type Output = { at: number; seen: number; mark: number | null; lang: Lang; live: Live }
let outputs: ReadonlyMap<string, Output> = new Map()
const keep = (id: string, output: Output): Live => {
  outputs = put(outputs, id, output)
  return output.live
}

/** 작업이 지금 하는 일. 맡은 에이전트가 달라지지 않았으면 앞서 읽은 것을 쓴다. 방금 읽은 작업은 새로 나온 것만 받아 앞서 읽은 말에 잇고, 그것만으로 모르는 것이 있을 때만 길게 읽는다. */
const readOutput = async (id: string, dispatch: string, { host, at }: Job, lang: Lang, signal: Signal | null, read: Reader): Promise<Live> => {
  const mark = signal && signal.of(await workerOf(dispatch, host, read)), kept = outputs.get(id), now = Date.now()
  if (kept?.lang === lang && quiet(kept, mark, now)) return keep(id, { ...kept, seen: now })
  const old = kept?.lang === lang && now - kept.seen < RECENT_MS ? kept.live : null
  const whole = async () => liveOf(await read(READS.output(dispatch, LONG), host), at, lang)
  const joined = async (before: Live): Promise<Live> => {
    const latest = await read(READS.output(dispatch, SHORT), host), live = liveOf(latest, at, lang, [before.before, before.now])
    if (!unsure(latest)) return live
    return live.doing?.since === before.doing?.since ? { ...live, doing: before.doing } : whole()
  }
  return keep(id, { at: now, seen: now, mark: mark?.rev ?? null, lang, live: await (old ? joined(old) : whole()) })
}

/** 끝난 작업의 출력을 버린다. */
export const forgetOutputs = (now = Date.now()): void => { outputs = only(outputs, ({ seen }) => now - seen < KEEP_MS) }

const STILL: Live = { run: null, doing: null, now: null, before: null }
export type LiveJob = Job & Live & { kind: 'job'; helpers?: Helper[] }
export const readJob = async (job: Job, lang: Lang, signal: Signal | null = null, { read = get, room = roomNow }: { read?: Reader; room?: typeof roomNow } = {}): Promise<LiveJob> => {
  if (job.state === 'unverifiable') return { ...job, ...STILL, kind: 'job' } // Orca도 살아 있는지 모르는 작업
  const { dispatch, host } = job, live = (dispatch && job.state !== 'waiting' ? await readOutput(job.id, dispatch, job, lang, signal, read).catch(() => null) : null) ?? STILL
  const key = signal && dispatch ? await workerOf(dispatch, host, read) : null, now = Date.now()
  const helpers = helpersOf(signal, key), doing = waitingOn(settled(live.doing, { limit: signal?.limit(key, now) ?? null, lifted: !!signal?.lifted(key, now), busy: !!signal?.busy(key), at: signal?.at(key) ?? null }, now), helpers, !!signal?.behind(key)), limit = doing?.kind === 'limit' ? doing.limit : null
  return { ...job, ...live, doing: doing && limit && room({ host, session: key, limit, since: doing.since }, now) ? { ...doing, limit: { ...limit, open: true } } : doing, helpers, kind: 'job' }
}
