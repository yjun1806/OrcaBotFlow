import { get, READS } from '../orca/reads.ts'
import type { Bot, Roster } from '../types.ts'
import { mask } from '../util/text.ts'
import { looksOf } from './faces.ts'

const KEEP_MS = 30_000
let kept: { until: number; roster: Roster } | null = null

/** 이 컴퓨터와 연결된 컴퓨터의 모든 봇. 이름과 얼굴은 사용자가 정한 그대로다. */
export const readRoster = async (): Promise<Roster> => {
  if (kept && Date.now() < kept.until) return kept.roster
  const { bots, unreachable } = await get(READS.bots())
  const servers = new Map(bots.flatMap(({ server }) => (server ? [[server.on, server.name] as const] : []))), hosts = [...new Set(bots.map((bot) => bot.server?.on ?? ''))]
  const looks = new Map((await Promise.all(hosts.map(looksOf))).flatMap((found) => [...found]))
  const roster: Roster = {
    offline: (unreachable ?? []).map((server) => server.name),
    // 연결된 컴퓨터는 Orca에 등록된 이름을, 이 컴퓨터는 화면이 Orca와 같은 말로 적도록 종류만 보낸다.
    hosts: hosts.map((id) => (id ? { id, name: servers.get(id) ?? id } : { id, os: process.platform })),
    bots: bots.map(({ id, name, specialty, server }): Bot => ({ id, name, about: mask((specialty ?? '').split('\n')[0], 80), host: server?.on ?? '', look: Object.values(looks.get(id) ?? {}).join('|') }))
  }
  kept = { until: Date.now() + KEEP_MS, roster }
  return roster
}
