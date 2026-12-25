import * as z from 'zod/mini'
import { ask } from './cli.ts'
import { call } from './link.ts'
import { get, READS } from './reads.ts'
import { type RawSession, SHAPES } from './shapes.ts'

/** Orca가 직접 여는 대화의 번호. 자리 이름에 들어 있고, 터미널에서 도는 에이전트의 자리면 null이다. */
export const chatIn = (pane: string | null | undefined): string | null => /^structured-agent-session-([\w-]+):/.exec(pane ?? '')?.[1] ?? null

/** 에이전트가 놓인 곳. Orca가 직접 여는 대화이거나 터미널의 한 칸이다. on은 그 공간이 있는 곳으로, 물어본 컴퓨터 자신이면 local이다. */
export type Place = { worktreeId: string; on: string } & ({ chat: string } | { tabId: string; leafId: string })
/** 그 대화가 놓인 곳. key는 대화의 번호나, 터미널에서 도는 에이전트의 자리 이름이다. */
export const placeIn = (agents: readonly RawSession[], key: string): Place | null => {
  const found = agents.find((agent) => agent.orcaSessionId === key || agent.paneKey === key), chat = chatIn(found?.paneKey), [tabId, leafId] = found?.paneKey?.split(':') ?? []
  if (!found?.worktreeId) return null
  const space = { worktreeId: found.worktreeId, on: found.hostId || 'local' }
  return chat ? { ...space, chat } : tabId && leafId ? { ...space, tabId, leafId } : null
}
/** Orca 창이 연결된 컴퓨터를 부르는 이름. 봇 목록에는 등록한 이름만 있어, 번호를 따로 찾는다. */
export const windowHost = (hosts: readonly { id: string; name: string; kind: string }[], host: string): string => {
  const found = hosts.find(({ id, name, kind }) => kind === 'environment' && (name === host || id === host))
  if (!found) throw new Error('등록된 컴퓨터를 찾지 못했습니다')
  return `runtime:${encodeURIComponent(found.id)}`
}

const SHOWN = z.object({ reveal: z.object({ navigated: z.boolean() }) })
const TABS = z.object({ tabs: z.array(z.looseObject({ type: z.string(), id: z.string(), sessionId: z.nullish(z.string()) })) })
/** 그 자리를 이 컴퓨터의 Orca 창에 보인다. away는 창이 그 컴퓨터를 부르는 이름이고, 이 컴퓨터면 null이다. 열린 탭이 없으면 false다. */
export const reveal = async (place: Place, host: string, away: string | null, send: typeof call = call): Promise<boolean> => {
  const { worktreeId, on } = place, worktree = `id:${worktreeId}`
  const show = async (tab: { tabId: string; leafId?: string }) => SHOWN.parse(await send('terminal.reveal', { worktreeId, ...tab, executionHostId: away ?? on })).reveal.navigated
  if (!('chat' in place)) return show({ tabId: place.tabId, leafId: place.leafId })
  // 대화의 탭 번호는 자리 이름과 달라 공간의 탭 목록에서 찾는다. 칸(leafId)을 함께 보내면 Orca가 터미널에서만 찾으므로 보내지 않는다.
  const tabId = TABS.parse(await send('session.tabs.list', { worktree }, host)).tabs.find(({ type, sessionId }) => type === 'agent-session' && sessionId === place.chat)?.id
  if (!tabId || !await show({ tabId })) return false
  // 여기까지는 공간만 열린다. 대화는 그것이 있는 컴퓨터가 고르고, 다른 컴퓨터면 연결된 창(clients)이 따라가게 해 그 컴퓨터의 화면은 그대로 둔다.
  await send('session.tabs.activate', { worktree, tabId, navigation: away ? 'clients' : 'host' }, host)
  return true
}
/** 대화의 탭을 이 컴퓨터의 Orca 창에 보인다. 다른 컴퓨터의 대화도 그 컴퓨터의 화면은 건드리지 않는다. 열린 탭이 없으면 false다. */
export const showPlace = async (key: string, host: string): Promise<boolean> => {
  const [{ agents }, away] = await Promise.all([get(READS.sessions(), host), host ? ask(['host', 'list'], SHAPES.hosts, null).then(({ hosts }) => windowHost(hosts, host)) : null]), place = placeIn(agents, key)
  return !!place && reveal(place, host, away)
}
