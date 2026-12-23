import { mask, spoken, subject } from './text.js'

// 봇의 대화가 무엇 때문에 움직이는지 가른다. 예약, 사람이 직접 시킨 일, 맡긴 작업의 보고, 다른 곳에서 온 메시지.
const MAIL = /^─+ From: .*?\((\w+)\) ─+\s*Subject: ([^\n]*)/s
const OUTSIDE = /^\[Orca: [\s\S]*?<<<\s*([\s\S]*?)\s*(?:>>>|$)/
const HEAD = 60 // Orca가 앞부분만 주는 때가 있어 예약의 지시문은 앞머리로 맞춰 본다
const flat = (text) => text.replace(/\s+/g, ' ').trim()

const firstLine = (text) => mask(text.trim().split('\n')[0], 60)
const said = (kind, text) => ({ kind, title: firstLine(text), text: spoken(text), at: null })

/** texts는 봇이 받은 말로, 새것이 앞이다. 「/compact」 같은 명령은 건너뛴다. */
export const askedOf = ({ texts, bot, chat, plans, runs }) => {
  const text = texts.find((item) => item?.trim() && !/^\/\w+(\s|$)/.test(item.trim()))
  if (!text) return null
  const plan = plans.find((item) => item.bot === bot && flat(item.prompt).length > 0 && flat(text).startsWith(flat(item.prompt).slice(0, HEAD)))
  if (plan) return { kind: 'schedule', title: mask(plan.name, 60), text: spoken(text), at: Math.max(0, ...runs.filter((run) => run.plan === plan.id && run.chat === chat).map((run) => run.at)) || null }
  const mail = text.match(MAIL)
  if (mail) return { kind: mail[1] === 'worker_done' ? 'report' : 'message', title: subject(mail[2]), text: subject(mail[2]), at: null }
  const outside = text.match(OUTSIDE)
  return outside ? said(text.includes('(your owner)') ? 'direct' : 'message', outside[1]) : said('direct', text)
}

/** 다음 예약. 조건을 먼저 확인하는 예약은 대부분 건너뛰므로 알리지 않는다. */
export const nextOf = (plans, bot, now) => plans.filter((plan) => plan.bot === bot && plan.enabled && !plan.checks && plan.next > now)
  .map((plan) => ({ at: plan.next, title: mask(plan.name, 60) })).sort((a, b) => a.at - b.at)[0] ?? null

const WATCH_MS = 15_000
/** 직접 시킨 일은 시작한 때가 기록에 없다. 계속 지켜보던 봇이 새로 움직인 때만 시각을 안다. */
export const watcher = () => {
  let bots = new Map(), asks = new Map()
  return {
    startOf: ({ bot, chat, text }, now) => {
      const old = asks.get(chat), at = old?.text === text ? old.at : now - (bots.get(bot) ?? 0) < WATCH_MS ? now : null
      asks = new Map([...asks, [chat, { text, at }]])
      return at
    },
    done: (seen, working, now) => {
      bots = new Map([...bots, ...seen.map((bot) => [bot, now])])
      asks = new Map([...asks].filter(([chat]) => working.has(chat)))
    }
  }
}
