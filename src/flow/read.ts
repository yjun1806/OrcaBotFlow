import * as z from 'zod/mini'
import { readRoster } from '../bots/roster.ts'
import { reach } from '../orca/reach.ts'
import { knock } from '../orca/reads.ts'
import type { Bot, Finished, Flow, Lang, Work } from '../types.ts'
import { put } from '../util/maps.ts'
import { messageOf, once, pool, within } from '../util/run.ts'
import type { LiveTalk } from '../work/chats.ts'
import { endedNow, readEnded } from '../work/ended.ts'
import { type Heard, linkedIn, toldFor } from '../work/heard.ts'
import { itemsFor, liveWith, numbered } from '../work/items.ts'
import type { LiveJob } from '../work/jobs.ts'
import type { BotLists } from '../work/lists.ts'
import { chainOf } from './chain.ts'
import { type HostFlow, readHost } from './host.ts'
import { outsideOf } from './outside.ts'
import { todayOf } from './today.ts'
import { heardNow, readHeard } from './told.ts'
import { trace } from './trace.ts'
import { offlineIn, unreadIn } from './unread.ts'

const GROUPS = z.object({ groups: z.array(z.object({ id: z.string(), bots: z.array(z.string()).check(z.maxLength(1_000)) })).check(z.maxLength(30)), lang: z._default(z.enum(['ko', 'en']), 'ko') })

const HEARD_MS = 500 // 사람이 한 말은 이만큼만 기다리고, 늦는 봇은 앞서 기억한 것을 쓴다
const heardBy = async (hosts: readonly HostFlow[], linked: ReadonlySet<string>): Promise<ReadonlyMap<string, readonly Heard[]>> => {
  const from = hosts.flatMap(({ bots, planned, letters }) => bots.filter((bot) => linked.has(bot.id)).map((bot) => ({ bot, planned, letters }))), late = new Promise<void>((done) => { setTimeout(done, HEARD_MS).unref() })
  return new Map(await Promise.all(from.map(async (item) => [item.bot.id, await Promise.race([readHeard(item), late.then(() => heardNow(item))])] as const)))
}

const ENDED_MS = 500 // 오늘 끝난 일도 이만큼만 기다린다. 늦으면 앞서 읽은 것을 쓰고, 읽던 것은 다음에 나온다
const endedBy = (picked: readonly Bot[], lists: ReadonlyMap<string, BotLists>): Promise<ReadonlyMap<string, readonly Finished[]>> => {
  const bots = picked.flatMap((bot) => { const list = lists.get(bot.id); return list ? [{ bot, done: list.done }] : [] })
  const reading = pool(bots, 8, async ({ bot, done }) => [bot.id, await readEnded(bot, done)] as const).then((found) => new Map(found))
  return within(reading, ENDED_MS, new Map(bots.map(({ bot }) => [bot.id, endedNow(bot.id)])))
}

const LATE_MS = 1_500, OLD_MS = 60_000
let before: ReadonlyMap<string, { asked: string; at: number; found: HostFlow }> = new Map()
/** 한 컴퓨터를 읽는다. 늦는 컴퓨터 하나 때문에 다른 컴퓨터의 봇까지 멈춰 보이지 않게, 앞서 읽은 것이 있으면 조금만 기다리고 그것을 쓴다. 읽던 것은 뒤에서 이어진다. */
const readInTime = async (host: string, picked: readonly Bot[], all: readonly Bot[], lang: Lang): Promise<HostFlow> => {
  const asked = JSON.stringify([lang, picked.map(({ id, name, paused }) => [id, name, paused])]), old = before.get(host)
  const reading = once(`flow ${host} ${asked}`, () => reach(host, () => readHost(host, picked, all, lang), () => knock(host))).then((found) => { before = put(before, host, { asked, at: Date.now(), found }); return found })
  return host && old?.asked === asked && Date.now() - old.at < OLD_MS ? within(reading, LATE_MS, old.found) : reading
}

/** 화면이 물은 봇. */
export const pickedIn = (input: unknown): string[] => GROUPS.parse(input).groups.flatMap((group) => group.bots)

/** 고른 봇들이 지금 하는 일을 그룹마다 모은다. */
export const readFlow = async (input: unknown): Promise<Flow> => {
  const { groups, lang } = GROUPS.parse(input), { bots: all, offline, off, hosts: machines } = await readRoster(), wanted = new Set(groups.flatMap((group) => group.bots))
  const picked = all.filter((bot) => wanted.has(bot.id)), hosts = [...new Set(picked.map((bot) => bot.host))]
  const readOne = (host: string): Promise<HostFlow | string> => readInTime(host, picked.filter((bot) => bot.host === host), all, lang)
    .catch((error: unknown) => { console.error('컴퓨터 하나를 읽지 못했습니다:', messageOf(error)); return host })
  const found = await Promise.all(hosts.map(readOne)), ready = found.filter((item) => typeof item !== 'string'), away = found.filter((item) => typeof item === 'string')
  if (hosts.length && !ready.length) throw new Error('읽은 컴퓨터가 없습니다')

  const work = ready.flatMap((item) => item.work), bots = new Map(ready.flatMap((item) => item.bots).map((bot) => [bot.id, bot])), next = new Map(ready.flatMap((item) => [...item.next])), limits = new Map(ready.flatMap((item) => [...item.limits]))
  const jobsIn = ({ work, past }: Pick<HostFlow, 'work' | 'past'>) => [...work.filter((item) => item.kind === 'job'), ...past]
  const linked = trace({ letters: ready.map((item) => item.letters), jobs: ready.flatMap((item) => [...jobsIn(item), ...jobsIn(item.outside)]), sessionBot: ready.flatMap((item) => item.sessionBot), all })
  const { between, toJob } = linked, names = new Map(ready.map((item) => [item.host, numbered(item.items)])), hostOf = new Map(all.map((bot) => [bot.id, bot.host]))
  const chain = chainOf({ bots: ready.flatMap((item) => [...item.bots, ...item.outside.bots]), work: ready.flatMap((item) => [...item.work, ...item.outside.work]), linked, named: (host, title) => names.get(host)?.(title) ?? null })
  /** 넘겨받은 대화는 맡긴 메시지의 제목과 때로 보여 준다. 대화의 제목은 보낸 봇의 이름을 되풀이하고, 시작한 때는 적혀 있지 않다. */
  const show = (live: LiveJob | LiveTalk): Work => {
    const origin = chain.of(live), { by } = origin, { run: _run, bot: _bot, host: _host, source: _source, ...item } = live, rest = { ...origin, got: toJob(live.id) }
    if (item.kind === 'job') return { ...item, ...rest }
    const { handed: _handed, ...talk } = item
    return by ? { ...talk, ...rest, title: by.title, at: talk.at ?? by.at, asked: null } : { ...talk, ...rest }
  }
  const seen = { read: new Set(bots.keys()), known: new Set(all.map((bot) => bot.id)), away: offline.length > 0 || away.length > 0 }
  const own = groups.map((group) => {
    const members = group.bots.filter((id) => bots.has(id)), works = work.filter((item) => members.includes(item.bot)).map((item) => ({ ...show(item), bot: item.bot, sign: item.kind === 'chat' ? item.sign : null }))
    const outside = ready.flatMap((item) => outsideOf(members, item.outside, linked)).map((bot) => ({ ...bot, work: bot.work.map((item) => ({ ...item, ...chain.above(item, hostOf.get(bot.id) ?? '') })) })), items = ready.flatMap((item) => itemsFor(members, item.items, [...works, ...outside.flatMap((bot) => bot.work)]))
    return { id: group.id, members, works, items, isLive: liveWith([...works, ...outside.flatMap((bot) => bot.work)]), handoffs: between(members, members.filter((id) => works.some((item) => item.bot === id)), new Set(works.flatMap((item) => item.by?.id ?? []))), unread: unreadIn(group.bots, seen), outside }
  })
  const [heard, ended] = await Promise.all([heardBy(ready, new Set(own.flatMap(linkedIn))), endedBy(picked, bots)]), now = Date.now(), open = new Map([...bots].map(([id, bot]) => [id, bot.items]))
  return {
    at: now, truncated: ready.some((item) => item.truncated), partial: [...bots.values()].filter((bot) => bot.partial).map((bot) => bot.id),
    offline: offlineIn(offline, away, machines), off: off.filter((host) => hosts.includes(host)), people: all.map(({ about: _about, ...bot }) => bot), hosts: machines,
    groups: own.map((group) => ({
      id: group.id, told: toldFor(group, heard, now), handoffs: group.handoffs, unread: group.unread, outside: group.outside, items: group.items, today: todayOf(group.members, ended, open, group.isLive, now),
      bots: group.members.flatMap((id) => bots.get(id) ?? []).map(({ id, seen, asks, waits, held }) => ({ id, seen, asks, waits, held, next: next.get(id) ?? null, limit: limits.get(id) ?? null, work: group.works.filter((item) => item.bot === id).map(({ bot: _bot, sign: _sign, ...item }) => item) }))
    }))
  }
}
