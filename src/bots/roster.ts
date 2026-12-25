import { get, READS } from '../orca/reads.ts'
import type { RawBots } from '../orca/shapes.ts'
import type { Bot, Roster } from '../types.ts'
import { once, within } from '../util/run.ts'
import { mask } from '../util/text.ts'
import { isOff, looksNow, looksOf } from './faces.ts'

const KEEP_MS = 30_000
const LATE_MS = 1_000 // 연결되지 않는 컴퓨터가 있으면 Orca의 명단이 몇 초 늦는다. 읽어 둔 것이 있으면 이만큼만 기다리고, 새 명단은 다음에 쓴다
const FACES_MS = 1_500 // 처음 한 번만, 얼굴을 이만큼만 기다린다. 더 느린 컴퓨터의 얼굴은 다음에 읽을 때 붙는다
let kept: { at: number; raw: RawBots } | null = null
let waited: ReadonlySet<string> = new Set() // 얼굴을 한 번 기다려 본 컴퓨터

/** Orca의 명단에 적힌 봇 하나. */
export const botOf = ({ id, name, specialty, server, paused }: RawBots['bots'][number], look: string): Bot => ({ id, name, about: mask((specialty ?? '').split('\n')[0], 80), host: server?.on ?? '', look, ...(paused ? { paused } : {}) })
const refresh = () => once('roster', async () => { const raw = await get(READS.bots()), now = { at: Date.now(), raw }; kept = now; return now })
/** 이 컴퓨터와 연결된 컴퓨터의 모든 봇. 이름과 얼굴은 사용자가 정한 그대로다. maxAge 안에 읽어 둔 것이 있으면 그것을 쓴다. */
export const readRoster = async (maxAge = KEEP_MS): Promise<Roster> => {
  const old = kept, now = old && Date.now() - old.at < maxAge ? old : await (old && maxAge >= KEEP_MS ? within(refresh(), LATE_MS, old) : refresh()), { bots, unreachable } = now.raw
  const servers = new Map(bots.flatMap(({ server }) => (server ? [[server.on, server.name] as const] : []))), hosts = [...new Set(bots.map((bot) => bot.server?.on ?? ''))]
  const faces = Promise.all(hosts.map(looksOf)), fresh = hosts.some((host) => !waited.has(host))
  if (fresh) await Promise.race([faces, new Promise((done) => { setTimeout(done, FACES_MS).unref() })])
  waited = new Set(hosts)
  const looks = new Map(hosts.flatMap((host) => [...looksNow(host)]))
  return {
    offline: (unreachable ?? []).map((server) => server.name), off: hosts.filter(isOff),
    // 연결된 컴퓨터는 Orca에 등록된 이름을, 이 컴퓨터는 화면이 Orca와 같은 말로 적도록 종류만 보낸다.
    hosts: hosts.map((id) => (id ? { id, name: servers.get(id) ?? id } : { id, os: process.platform })),
    bots: bots.map((bot) => botOf(bot, Object.values(looks.get(bot.id) ?? {}).join('|')))
  }
}
