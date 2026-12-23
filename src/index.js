import { z } from 'zod'
import { SHAPES, ask, each } from './orca.js'
import { askedIn, liveChat, liveOf } from './live.js'
import { askedOf, nextOf, watcher } from './asked.js'
import { aliasesOf, handoffs } from './handoffs.js'
import { faceOf, looksOf } from './faces.js'
import { mask } from './text.js'

const ENDED = new Set(['completed', 'done', 'failed', 'canceled', 'cancelled'])
const BOTS_MS = 30_000, LIST_MS = 17_000, KEEP = 3_000 // 몇 시간 된 작업을 누가 시켰는지 찾을 만큼
const GROUPS = z.object({ groups: z.array(z.object({ id: z.string(), bots: z.array(z.string()).max(200) })).max(30) })
const FACE = z.object({ id: z.string() })

let roster = { until: 0, bots: [], offline: [], hosts: [] }
let lists = new Map()
let mail = new Map()
let plans = new Map()
let watches = new Map() // 컴퓨터마다 따로 지켜본다
const watchOf = (host) => {
  if (!watches.has(host)) watches = new Map([...watches, [host, watcher()]])
  return watches.get(host)
}
let reading = new Map()

// 실행 환경의 이름은 Orca가 쓰는 그대로다. 이 컴퓨터는 「로컬 Mac」처럼, 연결된 컴퓨터는 등록된 이름으로 적는다.
const LOCAL = { darwin: '로컬 Mac', win32: '로컬 Windows', linux: '로컬 Linux' }[process.platform] ?? '이 컴퓨터'

/** 이 컴퓨터와 연결된 컴퓨터의 모든 봇. 이름과 얼굴은 사용자가 정한 그대로다. */
const readRoster = async () => {
  if (Date.now() < roster.until) return roster
  const { bots, unreachable } = await ask(['bot', 'list'], SHAPES.bots)
  const hosts = [...new Set(bots.map((bot) => bot.server?.on ?? ''))]
  const looks = new Map((await Promise.all(hosts.map(looksOf))).flatMap((found) => [...found]))
  roster = {
    until: Date.now() + BOTS_MS, offline: (unreachable ?? []).map((server) => server.name),
    hosts: hosts.map((id) => ({ id, name: id ? bots.find((bot) => bot.server?.on === id).server.name : LOCAL })),
    bots: bots.map(({ id, name, specialty, server }) => ({ id, name, about: mask((specialty ?? '').split('\n')[0], 80), host: server?.on ?? '', look: Object.values(looks.get(id) ?? {}).join('|') }))
  }
  return roster
}

const timeOf = (value) => (value == null ? null : typeof value === 'number' ? value : Date.parse(value) || null)
const readBot = async ({ id, name, host }) => {
  const old = lists.get(id)
  if (old && Date.now() < old.until) return old.bot
  const [chats, work] = await Promise.all([
    ask(['bot', 'chats', '--bot', name], SHAPES.chats, host).catch(() => null),
    ask(['bot', 'work', 'list', '--bot', name], SHAPES.jobs, host).catch(() => null)
  ])
  const bot = {
    id, host, partial: !chats || !work, chats: (chats?.chats ?? []).filter((chat) => !chat.closed),
    seen: Math.max(0, ...(chats?.chats ?? []).map((chat) => timeOf(chat.lastActivityAt) ?? 0)) || null,
    jobs: (work?.items ?? []).map((job) => ({ id: job.id, bot: id, host, title: mask(job.title) || '제목 없음', agent: job.agent ?? '', where: mask(job.workspace), state: job.state, at: job.startedAt ?? null, dispatch: job.dispatchId ?? null }))
  }
  lists = new Map([...lists, [id, { until: Date.now() + LIST_MS, bot }]])
  return bot
}
const readMail = async (host) => {
  const old = mail.get(host) ?? new Map()
  const { messages } = await ask(['orchestration', 'inbox', '--full', '--limit', old.size ? '60' : String(KEEP)], SHAPES.inbox, host)
  const next = new Map([...new Map([...old, ...messages.map((message) => [message.id, message])])].sort(([, a], [, b]) => Date.parse(b.created_at) - Date.parse(a.created_at)).slice(0, KEEP))
  mail = new Map([...mail, [host, next]])
  return [...next.values()]
}

const readJob = async (job) => {
  const live = job.dispatch && !['blocked', 'waiting'].includes(job.state)
    ? await ask(['orchestration', 'worker-read', '--dispatch', job.dispatch, '--limit', '24'], SHAPES.output, job.host).then((output) => liveOf(output, job.at)).catch(() => null) : null
  return { ...job, kind: 'job', ...(live ?? { run: null, doing: job.state === 'blocked' ? { kind: 'blocked', since: null } : null, now: null, before: null }) }
}
/** 예약과 그 실행 기록. 읽지 못하면 예약인지 가르지 못할 뿐 나머지는 그대로 나온다. */
const readPlans = async (host) => {
  const old = plans.get(host)
  if (old && Date.now() < old.until) return old
  const [listed, ran] = await Promise.all([ask(['automations', 'list'], SHAPES.plans, host).catch(() => null), ask(['automations', 'runs', '--limit', '100'], SHAPES.runs, host).catch(() => null)])
  const found = {
    until: Date.now() + LIST_MS,
    plans: (listed?.automations ?? []).filter((plan) => plan.bot?.botId).map((plan) => ({ id: plan.id, bot: plan.bot.botId, name: plan.name ?? '예약', prompt: plan.prompt ?? '', enabled: plan.enabled !== false, checks: !!plan.precheck, next: plan.nextRunAt ?? 0 })),
    runs: (ran?.runs ?? []).filter((run) => run.chatSessionId && run.startedAt).map((run) => ({ plan: run.automationId, chat: run.chatSessionId, at: run.startedAt }))
  }
  plans = new Map([...plans, [host, found]])
  return found
}

const readChat = async ({ bot, chat, session }, known) => {
  const read = await ask(['agent', 'read', `orca_session_id:${chat.id}`, '--limit', '12'], SHAPES.chat, bot.host).catch(() => null)
  const asked = askedOf({ ...known, texts: [...(read ? askedIn(read) : []), chat.lastAsked], bot: bot.id, chat: chat.id })
  const at = asked && ['schedule', 'direct'].includes(asked.kind) ? asked.at ?? watchOf(bot.host).startOf({ bot: bot.id, chat: chat.id, text: asked.text }, Date.now()) : null // 메시지는 자주 와서 그때마다 새 시작으로 보지 않는다
  const named = asked && (chat.home || asked.kind === 'schedule')
  return {
    id: chat.id, bot: bot.id, host: bot.host, kind: 'chat', title: named ? asked.title : chat.home ? '홈 대화' : mask(chat.title) || '제목 없는 대화', agent: session.agent ?? '', where: '', state: 'working', at, dispatch: null,
    asked: asked && { kind: asked.kind, text: asked.text }, ...(read ? liveChat(read, session.updatedAt) : { run: null, doing: null, now: null, before: null })
  }
}

/** 한 컴퓨터에서 고른 봇들의 작업, 대화, 메시지를 읽는다. */
const readHost = async (host, picked, all) => {
  const [bots, { agents, truncated }, messages, known] = await Promise.all([each(picked, 3, readBot), ask(['agent', 'list'], SHAPES.sessions, host), readMail(host), readPlans(host)])
  const sessions = new Map(agents.map((agent) => [agent.orcaSessionId, agent])), named = new Map(all.filter((bot) => bot.host === host).map((bot) => [bot.name, bot.id]))
  const sessionBot = [...agents.filter((agent) => named.has(agent.title)).map((agent) => [agent.orcaSessionId, named.get(agent.title)]), ...bots.flatMap((bot) => bot.chats.map((chat) => [chat.id, bot.id]))]
  const talking = bots.flatMap((bot) => bot.chats.map((chat) => ({ bot, chat, session: sessions.get(chat.id) }))).filter(({ session }) => session?.state === 'working')
  const [jobs, chats] = await Promise.all([each(bots.flatMap((bot) => bot.jobs.filter((job) => !ENDED.has(job.state))), 5, readJob), each(talking, 3, (item) => readChat(item, known))])
  watchOf(host).done(bots.map((bot) => bot.id), new Set(chats.map((chat) => chat.id)), Date.now())
  const next = new Map(bots.map((bot) => [bot.id, nextOf(known.plans, bot.id, Date.now())]))
  return { bots, next, messages, sessionBot, truncated: !!truncated, work: [...jobs, ...chats], ended: bots.flatMap((bot) => bot.jobs.filter((job) => ENDED.has(job.state))).map((job) => ({ ...job, run: null })) }
}

const read = async (input) => {
  const { groups } = GROUPS.parse(input), { bots: all, offline, hosts: machines } = await readRoster(), wanted = new Set(groups.flatMap((group) => group.bots))
  const picked = all.filter((bot) => wanted.has(bot.id)), hosts = [...new Set(picked.map((bot) => bot.host))]
  const found = await Promise.all(hosts.map((host) => readHost(host, picked.filter((bot) => bot.host === host), all).catch((error) => { console.error('컴퓨터 하나를 읽지 못했습니다:', error?.message); return { host } })))
  const ready = found.filter((item) => item.bots)
  if (hosts.length && !ready.length) throw new Error('읽은 컴퓨터가 없습니다')
  const work = ready.flatMap((item) => item.work), bots = new Map(ready.flatMap((item) => item.bots).map((bot) => [bot.id, bot])), next = new Map(ready.flatMap((item) => [...item.next]))
  const { between, byJob, toJob } = handoffs({
    messages: ready.flatMap((item) => item.messages), jobs: [...work.filter((item) => item.kind === 'job'), ...ready.flatMap((item) => item.ended)],
    sessionBot: new Map(ready.flatMap((item) => item.sessionBot)), aliases: aliasesOf(all), now: Date.now()
  })
  const show = ({ run, dispatch, bot, host, ...item }) => ({ ...item, by: byJob(item.id), got: toJob(item.id) })
  return {
    at: Date.now(), truncated: ready.some((item) => item.truncated), partial: [...bots.values()].filter((bot) => bot.partial).map((bot) => bot.id),
    offline: [...new Set([...offline, ...found.filter((item) => !item.bots).map((item) => item.host || '이 컴퓨터')])],
    people: all.map(({ id, name, look, host }) => ({ id, name, look, host })), hosts: machines,
    groups: groups.map((group) => {
      const own = group.bots.filter((id) => bots.has(id)), active = own.filter((id) => work.some((item) => item.bot === id))
      return { id: group.id, handoffs: between(own, active), bots: own.map((id) => ({ id, seen: bots.get(id).seen, next: next.get(id) ?? null, work: work.filter((item) => item.bot === id).map(show) })) }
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
  orca.panels.handle('flow.read', (input) => once(`flow ${JSON.stringify(input)}`, () => read(input)).catch(failing('Orca 상태 조회 실패')))
}
