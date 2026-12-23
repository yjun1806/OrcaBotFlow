import * as z from 'zod/mini'
import { READS, get, pool } from './orca.js'
import { askedIn, liveChat, liveOf, unsure } from './live.js'
import { askedOf, nextOf, watcher } from './asked.js'
import { aliasesOf, handoffs } from './handoffs.js'
import { faceOf, looksOf } from './faces.js'
import { asksOf } from './items.js'
import { mailOf, reachBack, readMail } from './mail.js'
import { WINDOW } from './origin.js'
import { reach } from './reach.js'
import { readSessions } from './sessions.js'
import { OPEN, openChat } from './open.js'
import { mask, spoken } from './text.js'

const ENDED = new Set(['completed', 'done', 'failed', 'canceled', 'cancelled'])
const BOTS_MS = 30_000, PLANS_MS = 17_000
const HERE_MS = 2_500, AWAY_MS = 20_000, MOVED_MS = 5_000 // 이 컴퓨터의 목록은 매번, 다른 컴퓨터의 목록은 드물게 읽되 세션이 움직이면 곧바로 읽는다
const LONG = 24, SHORT = 8, RECENT_MS = 10_000 // 작업의 출력을 받는 길이
const GROUPS = z.object({ groups: z.array(z.object({ id: z.string(), bots: z.array(z.string()).check(z.maxLength(200)) })).check(z.maxLength(30)), lang: z._default(z.enum(['ko', 'en']), 'ko') })
const FACE = z.object({ id: z.string() })

let roster = { until: 0, bots: [], offline: [], hosts: [] }
let lists = new Map()
let working = new Map()
let outputs = new Map()
let plans = new Map()
let watches = new Map() // 컴퓨터마다 따로 지켜본다
const watchOf = (host) => {
  if (!watches.has(host)) watches = new Map([...watches, [host, watcher()]])
  return watches.get(host)
}
let reading = new Map()

/** 이 컴퓨터와 연결된 컴퓨터의 모든 봇. 이름과 얼굴은 사용자가 정한 그대로다. */
const readRoster = async () => {
  if (Date.now() < roster.until) return roster
  const { bots, unreachable } = await get(READS.bots())
  const hosts = [...new Set(bots.map((bot) => bot.server?.on ?? ''))]
  const looks = new Map((await Promise.all(hosts.map(looksOf))).flatMap((found) => [...found]))
  roster = {
    until: Date.now() + BOTS_MS, offline: (unreachable ?? []).map((server) => server.name),
    // 연결된 컴퓨터는 Orca에 등록된 이름을, 이 컴퓨터는 화면이 Orca와 같은 말로 적도록 종류만 보낸다.
    hosts: hosts.map((id) => (id ? { id, name: bots.find((bot) => bot.server?.on === id).server.name } : { id, os: process.platform })),
    bots: bots.map(({ id, name, specialty, server }) => ({ id, name, about: mask((specialty ?? '').split('\n')[0], 80), host: server?.on ?? '', look: Object.values(looks.get(id) ?? {}).join('|') }))
  }
  return roster
}

const timeOf = (value) => (value == null ? null : typeof value === 'number' ? value : Date.parse(value) || null)
const readBot = async ({ id, name, host }) => {
  const old = lists.get(id)
  if (old && Date.now() - old.at < (host ? (old.moved ? MOVED_MS : AWAY_MS) : HERE_MS)) return old.bot
  const bot = { id, name }, at = Date.now()
  const [chats, work, asks] = await Promise.all([
    get(READS.chats(bot), host).catch(() => null),
    get(READS.jobs(bot), host).catch(() => null),
    get(READS.asks(bot), host).catch(() => null) // 할 일 목록이 없는 Orca에서는 이 칸만 비운다
  ])
  const found = {
    id, host, partial: !chats || !work, chats: (chats?.chats ?? []).filter((chat) => !chat.closed),
    asks: asksOf(asks?.items ?? [], Date.now()),
    seen: Math.max(0, ...(chats?.chats ?? []).map((chat) => timeOf(chat.lastActivityAt) ?? 0)) || null,
    jobs: (work?.items ?? []).map((job) => ({ id: job.id, bot: id, host, title: mask(job.title), note: job.progressNote ? { text: spoken(job.progressNote, 240), at: job.progressUpdatedAt ?? null } : null, agent: job.agent ?? '', where: mask(job.workspace), state: job.state, at: job.startedAt ?? null, dispatch: job.dispatchId ?? null }))
  }
  lists = new Map([...lists, [id, { at, bot: found, moved: false }]])
  return found
}
/** 세션이 일하기를 시작하거나 멈추면, 그 봇의 목록을 다음에 곧바로 읽게 한다. 봇의 대화가 아닌 세션은 누구의 작업인지 몰라 모두 읽는다. */
const watchLists = (host, agents, bots) => {
  const old = working.get(host), next = new Set(agents.map((agent) => agent.orcaSessionId).filter(Boolean))
  working = new Map([...working, [host, next]])
  if (!old) return
  const moved = new Set([...next, ...old].filter((id) => old.has(id) !== next.has(id))), owner = new Map(bots.flatMap((bot) => bot.chats.map((chat) => [chat.id, bot.id])))
  if (!moved.size) return
  const owners = new Set([...moved].map((id) => owner.get(id))), all = owners.has(undefined)
  lists = new Map([...lists].map(([id, item]) => [id, item.bot.host === host && (all || owners.has(id)) ? { ...item, moved: true } : item]))
}
const readOutput = async ({ id, dispatch, host, at }, lang) => {
  const kept = outputs.get(id), now = Date.now(), old = kept?.lang === lang && now - kept.at < RECENT_MS ? kept.live : null
  const latest = await get(READS.output(dispatch, old ? SHORT : LONG), host), short = old && liveOf(latest, at, lang, [old.before, old.now])
  // 방금 읽은 작업은 새로 나온 것만 받아 앞서 읽은 말에 잇는다. 그것만으로 모르는 것이 있을 때만 길게 읽는다.
  const live = !short ? liveOf(latest, at, lang)
    : !unsure(latest) ? short
      : short.doing?.since === old.doing?.since ? { ...short, doing: old.doing }
        : liveOf(await get(READS.output(dispatch, LONG), host), at, lang)
  outputs = new Map([...[...outputs].filter(([, item]) => now - item.at < RECENT_MS), [id, { at: now, lang, live }]])
  return live
}
const readJob = async (job, lang) => {
  const live = job.dispatch && !['blocked', 'waiting'].includes(job.state) ? await readOutput(job, lang).catch(() => null) : null
  return { ...job, kind: 'job', ...(live ?? { run: null, doing: job.state === 'blocked' ? { kind: 'blocked', since: null } : null, now: null, before: null }) }
}
/** 예약과 그 실행 기록. 읽지 못하면 예약인지 가르지 못할 뿐 나머지는 그대로 나온다. */
const readPlans = async (host) => {
  const old = plans.get(host)
  if (old && Date.now() < old.until) return old
  const [listed, ran] = await Promise.all([get(READS.plans(), host).catch(() => null), get(READS.runs(), host).catch(() => null)])
  const found = {
    until: Date.now() + PLANS_MS,
    plans: (listed?.automations ?? []).filter((plan) => plan.bot?.botId).map((plan) => ({ id: plan.id, bot: plan.bot.botId, name: plan.name ?? '', prompt: plan.prompt ?? '', enabled: plan.enabled !== false, checks: !!plan.precheck, next: plan.nextRunAt ?? 0 })),
    runs: (ran?.runs ?? []).filter((run) => run.chatSessionId && run.startedAt).map((run) => ({ plan: run.automationId, chat: run.chatSessionId, at: run.startedAt }))
  }
  plans = new Map([...plans, [host, found]])
  return found
}

const readChat = async ({ bot, chat, session }, known, lang) => {
  const read = await get(READS.chat(chat.id), bot.host).catch(() => null)
  const asked = askedOf({ ...known, texts: [...(read ? askedIn(read) : []), chat.lastAsked], bot: bot.id, chat: chat.id })
  const at = asked && ['schedule', 'direct'].includes(asked.kind) ? asked.at ?? watchOf(bot.host).startOf({ bot: bot.id, chat: chat.id, text: asked.text }, Date.now()) : null // 메시지는 자주 와서 그때마다 새 시작으로 보지 않는다
  const named = asked && (chat.home || asked.kind === 'schedule')
  return {
    id: chat.id, bot: bot.id, host: bot.host, kind: 'chat', title: named ? asked.title : chat.home ? '' : mask(chat.title), home: !!chat.home, agent: session.agent ?? '', where: '', state: 'working', at, dispatch: null,
    asked: asked && { kind: asked.kind, text: asked.text }, ...(read ? liveChat(read, session.updatedAt, lang) : { run: null, doing: null, now: null, before: null })
  }
}

const activeOf = (bots) => bots.flatMap((bot) => bot.jobs.filter((job) => !ENDED.has(job.state)))
/** 지금 하는 작업을 누가 시켰는지 찾을 수 있는 데까지 메시지를 읽는다. 처음에만 기다리고, 그 뒤로는 뒤에서 채운다. */
const readLetters = async (host, lists) => {
  const first = !mailOf(host).length, letters = readMail(host)
  const [bots] = await Promise.all([lists, letters]), back = reachBack(host, Math.min(Date.now(), ...activeOf(bots).map((job) => job.at ?? Infinity)) - WINDOW).catch((error) => console.error('오래된 메시지를 읽지 못했습니다:', error?.message))
  if (first) await back
  return mailOf(host)
}

/** 한 컴퓨터에서 고른 봇들의 작업, 대화, 메시지를 읽는다. */
const readHost = async (host, picked, all, lang) => {
  const lists = pool(picked, 8, readBot), sessions = readSessions(host), known = readPlans(host)
  const talkingNow = async () => {
    const [bots, { working: agents }, plans] = await Promise.all([lists, sessions, known]), byId = new Map(agents.map((agent) => [agent.orcaSessionId, agent]))
    return pool(bots.flatMap((bot) => bot.chats.map((chat) => ({ bot, chat, session: byId.get(chat.id) }))).filter(({ session }) => session), 6, (item) => readChat(item, plans, lang))
  }
  // 서로 기다릴 필요가 없는 것은 함께 읽는다.
  const [bots, { working: agents, names, truncated }, messages, { plans }, jobs, chats] = await Promise.all([
    lists, sessions, readLetters(host, lists), known, lists.then((bots) => pool(activeOf(bots), 8, (job) => readJob(job, lang))), talkingNow()
  ])
  watchLists(host, agents, bots)
  const named = new Map(all.filter((bot) => bot.host === host).map((bot) => [bot.name, bot.id]))
  const sessionBot = [...names.filter((session) => named.has(session.title)).map((session) => [session.id, named.get(session.title)]), ...bots.flatMap((bot) => bot.chats.map((chat) => [chat.id, bot.id]))]
  watchOf(host).done(bots.map((bot) => bot.id), new Set(chats.map((chat) => chat.id)), Date.now())
  const next = new Map(bots.map((bot) => [bot.id, nextOf(plans, bot.id, Date.now())]))
  return { bots, next, messages, sessionBot, truncated, work: [...jobs, ...chats], ended: bots.flatMap((bot) => bot.jobs.filter((job) => ENDED.has(job.state))).map((job) => ({ ...job, run: null })) }
}

let traced = { key: '', found: null }
/** 메시지, 작업, 세션이 그대로면 앞서 찾은 연결을 다시 쓴다. 한 시간 안의 메시지만 고르므로 1분마다는 다시 찾는다. */
const trace = ({ letters, jobs, sessionBot, all }) => {
  const now = Date.now(), key = JSON.stringify([Math.floor(now / 60_000), letters.map((box) => [box.length, box[0]?.id, box.at(-1)?.id]), jobs.map(({ id, bot, dispatch, run, title, at }) => [id, bot, dispatch, run, title, at]), sessionBot, all.map(({ id, name }) => [id, name])])
  if (traced.key !== key) traced = { key, found: handoffs({ messages: letters.flat(), jobs, sessionBot: new Map(sessionBot), aliases: aliasesOf(all), now }) }
  return traced.found
}

const read = async (input) => {
  const { groups, lang } = GROUPS.parse(input), { bots: all, offline, hosts: machines } = await readRoster(), wanted = new Set(groups.flatMap((group) => group.bots))
  const picked = all.filter((bot) => wanted.has(bot.id)), hosts = [...new Set(picked.map((bot) => bot.host))]
  const found = await Promise.all(hosts.map((host) => reach(host, () => readHost(host, picked.filter((bot) => bot.host === host), all, lang), () => get(READS.working(), host)).catch((error) => { console.error('컴퓨터 하나를 읽지 못했습니다:', error?.message); return { host } })))
  const ready = found.filter((item) => item.bots)
  if (hosts.length && !ready.length) throw new Error('읽은 컴퓨터가 없습니다')
  const work = ready.flatMap((item) => item.work), bots = new Map(ready.flatMap((item) => item.bots).map((bot) => [bot.id, bot])), next = new Map(ready.flatMap((item) => [...item.next]))
  const { between, byJob, toJob } = trace({
    letters: ready.map((item) => item.messages), jobs: [...work.filter((item) => item.kind === 'job'), ...ready.flatMap((item) => item.ended)], sessionBot: ready.flatMap((item) => item.sessionBot), all
  })
  const show = ({ run, dispatch, bot, host, ...item }) => ({ ...item, by: byJob(item.id), got: toJob(item.id) })
  return {
    at: Date.now(), truncated: ready.some((item) => item.truncated), partial: [...bots.values()].filter((bot) => bot.partial).map((bot) => bot.id),
    offline: [...new Set([...offline, ...found.filter((item) => !item.bots).map((item) => item.host)])],
    people: all.map(({ id, name, look, host }) => ({ id, name, look, host })), hosts: machines,
    groups: groups.map((group) => {
      const own = group.bots.filter((id) => bots.has(id)), active = own.filter((id) => work.some((item) => item.bot === id))
      return { id: group.id, handoffs: between(own, active), bots: own.map((id) => ({ id, seen: bots.get(id).seen, asks: bots.get(id).asks, next: next.get(id) ?? null, work: work.filter((item) => item.bot === id).map(show) })) }
    })
  }
}

/** 같은 것을 동시에 두 번 읽지 않는다. */
const once = (key, run) => {
  if (!reading.has(key)) reading = new Map([...reading, [key, run().finally(() => { reading = new Map([...reading].filter(([item]) => item !== key)) })]])
  return reading.get(key)
}
const failing = (label) => (error) => { console.error(label, error?.message); throw new Error(label) }

export { read, readRoster }
export default (orca) => {
  orca.panels.handle('bots.list', () => once('bots', readRoster).then(({ bots, offline, hosts }) => ({ bots, offline, hosts })).catch(failing('봇 목록 조회 실패')))
  orca.panels.handle('bots.face', async (input) => {
    const { id } = FACE.parse(input), bot = (await once('bots', readRoster)).bots.find((item) => item.id === id)
    return bot ? once(`face ${id}`, () => faceOf(id, bot.host)).catch(failing('봇 얼굴 조회 실패')) : { image: null, emoji: null }
  })
  orca.panels.handle('chat.open', async (input) => {
    const { bot: id, chat } = OPEN.parse(input), bot = (await once('bots', readRoster)).bots.find((item) => item.id === id)
    return bot ? once(`open ${id} ${chat ?? ''}`, () => openChat(orca.host, bot, chat)).catch(failing('봇 대화 열기 실패')) : { opened: false }
  })
  orca.panels.handle('flow.read', (input) => once(`flow ${JSON.stringify(input)}`, () => read(input)).catch(failing('Orca 상태 조회 실패')))
}
