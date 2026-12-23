import { originsOf } from './origin.js'
import { bodyOf, subject } from './text.js'

const HOUR = 3_600_000
const KINDS = { question: 'question', handoff: 'handoff', escalation: 'trouble', worker_done: 'done' }
const kindOf = (message) => (/^\s*Re:/i.test(message.subject ?? '') ? 'answer' : KINDS[message.type] ?? 'news')

/** 메시지 하나에서 달라지지 않는 것은 받을 때 한 번만 뽑아 둔다. */
export const letterOf = (message) => ({ id: message.id, from: message.from_handle, to: message.to_handle, run: message.run_id ?? null, kind: kindOf(message), title: subject(message.subject), body: message.body, at: Date.parse(message.created_at) })

/** 보낸 쪽과 받은 쪽 주소를 봇과 작업으로 바꾼다. */
const resolver = (messages, jobs, sessionBot) => {
  const byDispatch = new Map(jobs.filter((job) => job.dispatch).map((job) => [job.dispatch, job]))
  const runs = new Map(jobs.filter((job) => job.run).map((job) => [job.run, job.bot]))
  for (const message of messages) {
    const job = message.run && byDispatch.get(message.to.replace(/^dispatch:/, ''))
    if (job) runs.set(message.run, job.bot)
  }
  return (handle, run) => {
    const [kind, id] = handle.split(':')
    if (kind === 'orca_session_id') return { bot: sessionBot.get(id) ?? null, job: null }
    if (kind === 'dispatch' && byDispatch.has(id)) return { bot: byDispatch.get(id).bot, job: byDispatch.get(id).id }
    return { bot: runs.get(kind === 'run' ? id : run) ?? null, job: null }
  }
}

const newestPer = (items, keyOf) => [...new Map(items.map((item) => [keyOf(item), item])).values()]

/** 봇을 부르는 이름들. 여러 봇이 「팀 이름 + 역할」로 지어졌으면 역할만으로도 부른다. */
export const aliasesOf = (bots) => {
  const heads = bots.map((bot) => bot.name.split(' ')[0])
  return new Map(bots.map(({ id, name }, i) => [id, name.includes(' ') && heads.filter((head) => head === heads[i]).length > 1 ? [name, name.slice(heads[i].length + 1)] : [name]]))
}

/** 메시지에서 봇끼리 넘긴 맥락과, 작업마다 그 일을 시킨 메시지를 찾는다. */
export const handoffs = ({ messages, jobs, sessionBot, aliases, now }) => {
  const resolve = resolver(messages, jobs, sessionBot)
  const all = messages.map((message) => {
    const from = resolve(message.from, message.run), to = resolve(message.to, message.run)
    return { ...message, from: from.bot, to: to.bot, job: to.job }
  }).filter((item) => item.from && item.to && item.title).sort((a, b) => a.at - b.at)
  const show = (item) => ({ ...item, body: bodyOf(item.body) })
  const origins = originsOf(jobs, all, aliases), started = new Set([...origins.values()].map((item) => item.id))
  const between = newestPer(all.filter((item) => !started.has(item.id) && item.from !== item.to && now - item.at < HOUR), (item) => `${[item.from, item.to].sort()} ${item.title}`)
  return {
    /** 한 그룹 안에서 지금 일하는 봇이 마지막으로 넘겨받은 것만 시간 순으로 고른다. */
    between: (group, active) => active.flatMap((bot) => between.filter((item) => item.to === bot && group.includes(item.from)).sort((a, b) => a.at - b.at).slice(-2)).sort((a, b) => a.at - b.at).slice(-6).map(show),
    byJob: (id) => (origins.has(id) ? show(origins.get(id)) : null),
    toJob: (id) => newestPer(all.filter((item) => item.job === id && !started.has(item.id)), (item) => item.title).sort((a, b) => a.at - b.at).slice(-2).map(show)
  }
}
