import { isAway } from '../orca/reach.ts'
import { get, type Reader, READS } from '../orca/reads.ts'
import type { RawSession } from '../orca/shapes.ts'
import { SAFE_MS, type Signal } from '../orca/signal.ts'
import { add, drop, put } from '../util/maps.ts'
import { messageOf } from '../util/run.ts'
import { needsHuman } from './live.ts'

export type SessionName = { id: string | null | undefined; title: string | null | undefined; where: string | null | undefined }
/** asking은 사람이 답하거나 승인하기를 기다리는 세션이다. */
export type Sessions = { working: RawSession[]; asking: RawSession[]; names: SessionName[]; truncated: boolean }

const NAMES_MS = 20_000 // 세션 이름은 드물게 바뀐다
const BEAT_MS = 12_000 // 달라진 것이 없어도 이만큼마다 한 번은 물어, 끊긴 줄 모르는 연결을 알아챈다
type Named = { at: number; names: SessionName[]; truncated: boolean }
type Kept = { at: number; turn: number; found: Sessions }
let named: ReadonlyMap<string, Named> = new Map()
let latest: ReadonlyMap<string, Kept> = new Map()

/** 한 컴퓨터에서 지금 일하는 세션과 사람을 기다리는 세션, 모든 세션의 이름. 방금 물었고 그사이 일을 시작하거나 멈춘 것이 없으면 묻지 않는다. */
export const readSessions = async (host: string, now = Date.now(), read: Reader = get, signal: Signal | null = null): Promise<Sessions> => {
  const old = latest.get(host)
  if (old && signal && old.turn === signal.turn && now - old.at < BEAT_MS) return old.found
  const found = await receive(host, now, read, signal)
  latest = signal ? put(latest, host, { at: now, turn: signal.turn, found }) : drop(latest, host)
  return found
}
let whole: ReadonlySet<string> = new Set() // 상태로 골라 달라는 요청을 받지 않는 Orca. 모두 받아 여기서 가려낸다
const pick = async (host: string, read: Reader) => {
  try {
    const [working, ...held] = await Promise.all([read(READS.working(), host), read(READS.asking('waiting'), host), read(READS.asking('blocked'), host)])
    return { agents: working.agents, asking: held.flatMap((item) => item.agents), truncated: [working, ...held].some((item) => item.truncated) }
  } catch (error) {
    if (isAway(error)) throw error
    whole = add(whole, host)
    console.error('상태로 골라 받지 못해 세션을 모두 받습니다:', messageOf(error))
    return null
  }
}
/** 전체 목록은 커서 가끔만 받고 그 사이에는 일하는 것과 사람을 기다리는 것만 받는다. */
const receive = async (host: string, now: number, read: Reader, signal: Signal | null): Promise<Sessions> => {
  const old = named.get(host)
  if (old && !whole.has(host) && now - old.at < (signal ? SAFE_MS : NAMES_MS)) {
    const picked = await pick(host, read), known = new Set(old.names.map(({ id }) => id))
    if (picked && (now - old.at < NAMES_MS || [...picked.agents, ...picked.asking].every((agent) => known.has(agent.orcaSessionId)))) return { working: picked.agents, asking: picked.asking, names: old.names, truncated: picked.truncated || old.truncated }
  }
  const { agents, truncated } = await read(READS.sessions(), host), names = agents.map(({ orcaSessionId, title, worktreeId }) => ({ id: orcaSessionId, title, where: worktreeId }))
  named = put(named, host, { at: now, names, truncated: !!truncated })
  return { working: agents.filter((agent) => agent.state === 'working'), asking: agents.filter((agent) => needsHuman(agent.state)), names, truncated: !!truncated }
}
