import { get, READS } from '../orca/reads.ts'
import type { Lang, Live } from '../types.ts'
import { put } from '../util/maps.ts'
import type { Job } from './lists.ts'
import { liveOf, unsure } from './live.ts'

const LONG = 24, SHORT = 8, RECENT_MS = 10_000 // 작업의 출력을 받는 길이
let outputs: ReadonlyMap<string, { at: number; lang: Lang; live: Live }> = new Map()

/** 작업이 지금 하는 일. 방금 읽은 작업은 새로 나온 것만 받아 앞서 읽은 말에 잇고, 그것만으로 모르는 것이 있을 때만 길게 읽는다. */
const readOutput = async (id: string, dispatch: string, { host, at }: Job, lang: Lang): Promise<Live> => {
  const kept = outputs.get(id), now = Date.now(), old = kept?.lang === lang && now - kept.at < RECENT_MS ? kept.live : null
  const whole = async () => liveOf(await get(READS.output(dispatch, LONG), host), at, lang)
  const joined = async (before: Live): Promise<Live> => {
    const latest = await get(READS.output(dispatch, SHORT), host), live = liveOf(latest, at, lang, [before.before, before.now])
    if (!unsure(latest)) return live
    return live.doing?.since === before.doing?.since ? { ...live, doing: before.doing } : whole()
  }
  const live = await (old ? joined(old) : whole())
  outputs = put(new Map([...outputs].filter(([, item]) => now - item.at < RECENT_MS)), id, { at: now, lang, live })
  return live
}

const STILL: Live = { run: null, doing: null, now: null, before: null }
export type LiveJob = Job & Live & { kind: 'job' }
export const readJob = async (job: Job, lang: Lang): Promise<LiveJob> => {
  if (job.state === 'blocked') return { ...job, ...STILL, kind: 'job', doing: { kind: 'blocked', since: null } }
  if (job.state === 'unverifiable') return { ...job, ...STILL, kind: 'job' } // Orca도 살아 있는지 모르는 작업
  const live = job.dispatch && job.state !== 'waiting' ? await readOutput(job.id, job.dispatch, job, lang).catch(() => null) : null
  return { ...job, ...(live ?? STILL), kind: 'job' }
}
