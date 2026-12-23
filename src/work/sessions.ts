import { get, type Reader, READS } from '../orca/reads.ts'
import type { RawSession } from '../orca/shapes.ts'
import { put } from '../util/maps.ts'

export type SessionName = { id: string | null | undefined; title: string | null | undefined }
export type Sessions = { working: RawSession[]; names: SessionName[]; truncated: boolean }

const NAMES_MS = 20_000 // 세션 이름은 드물게 바뀐다
let named: ReadonlyMap<string, { at: number; names: SessionName[]; truncated: boolean }> = new Map()

/** 한 컴퓨터에서 지금 일하는 세션과, 모든 세션의 이름. 전체 목록은 커서 가끔만 받고 그 사이에는 일하는 것만 받는다. */
export const readSessions = async (host: string, now = Date.now(), read: Reader = get): Promise<Sessions> => {
  const old = named.get(host)
  if (old && now - old.at < NAMES_MS) {
    const { agents, truncated } = await read(READS.working(), host)
    return { working: agents, names: old.names, truncated: !!truncated || old.truncated }
  }
  const { agents, truncated } = await read(READS.sessions(), host), names = agents.map(({ orcaSessionId, title }) => ({ id: orcaSessionId, title }))
  named = put(named, host, { at: now, names, truncated: !!truncated })
  return { working: agents.filter((agent) => agent.state === 'working'), names, truncated: !!truncated }
}
