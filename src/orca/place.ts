import * as z from 'zod/mini'
import { ask } from './cli.ts'
import { call } from './link.ts'
import { get, READS } from './reads.ts'
import { type RawSession, SHAPES } from './shapes.ts'

/** 대화가 놓인 탭. on은 그 공간이 있는 곳으로, 물어본 컴퓨터 자신이면 local이다. */
export type Place = { worktreeId: string; tabId: string; leafId: string; on: string }
/** 그 대화가 놓인 탭. key는 대화의 번호나, 터미널에서 도는 에이전트의 자리 이름이다. */
export const placeIn = (agents: readonly RawSession[], key: string): Place | null => {
  const found = agents.find((agent) => agent.orcaSessionId === key || agent.paneKey === key), [tabId, leafId] = found?.paneKey?.split(':') ?? []
  return found?.worktreeId && tabId && leafId ? { worktreeId: found.worktreeId, tabId, leafId, on: found.hostId || 'local' } : null
}
/** Orca 창이 연결된 컴퓨터를 부르는 이름. 봇 목록에는 등록한 이름만 있어, 번호를 따로 찾는다. */
export const windowHost = (hosts: readonly { id: string; name: string; kind: string }[], host: string): string => {
  const found = hosts.find(({ id, name, kind }) => kind === 'environment' && (name === host || id === host))
  if (!found) throw new Error('등록된 컴퓨터를 찾지 못했습니다')
  return `runtime:${encodeURIComponent(found.id)}`
}

const SHOWN = z.object({ reveal: z.object({ navigated: z.boolean() }) })
/** 대화의 탭을 이 컴퓨터의 Orca 창에 보인다. 다른 컴퓨터의 대화도 그 컴퓨터의 화면은 건드리지 않는다. 열린 탭이 없으면 false다. */
export const showPlace = async (key: string, host: string): Promise<boolean> => {
  const [{ agents }, away] = await Promise.all([get(READS.sessions(), host), host ? ask(['host', 'list'], SHAPES.hosts, null).then(({ hosts }) => windowHost(hosts, host)) : null]), place = placeIn(agents, key)
  if (!place) return false
  const { on, ...tab } = place
  return SHOWN.parse(await call('terminal.reveal', { ...tab, executionHostId: away ?? on })).reveal.navigated
}
