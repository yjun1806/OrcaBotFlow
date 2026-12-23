import { READS, get } from './orca.js'

const NAMES_MS = 20_000 // 세션 이름은 드물게 바뀐다
let named = new Map()

/** 한 컴퓨터에서 지금 일하는 세션과, 모든 세션의 이름. 전체 목록은 커서 가끔만 받고 그 사이에는 일하는 것만 받는다. */
export const readSessions = async (host, now = Date.now(), read = get) => {
  const old = named.get(host)
  if (old && now - old.at < NAMES_MS) {
    const { agents, truncated } = await read(READS.working(), host)
    return { working: agents, names: old.names, truncated: !!truncated || old.truncated }
  }
  const { agents, truncated } = await read(READS.sessions(), host), names = agents.map(({ orcaSessionId, title }) => ({ id: orcaSessionId, title }))
  named = new Map([...named, [host, { at: now, names, truncated: !!truncated }]])
  return { working: agents.filter((agent) => agent.state === 'working'), names, truncated: !!truncated }
}
