import type { Asked, AskedKind, Next } from '../types.ts'
import { put } from '../util/maps.ts'
import { mask, spoken, subject } from '../util/text.ts'

export type Plan = { id: string; bot: string; name: string; prompt: string; enabled: boolean; checks: boolean; next: number }
export type Run = { plan: string; chat: string; at: number }

// 봇의 대화가 무엇 때문에 움직이는지 가른다. 예약, 사람이 직접 시킨 일, 맡긴 작업의 보고, 다른 곳에서 온 메시지.
const MAIL = /^─+ From: [^\n]*?\((\w+)\) ─+\s*Subject: ([^\n]*)/gm
const BUNDLE = /^\[Orca: \d+ messages?\b[^\]\n]*\]\s*/ // 메시지 여럿을 한 번에 받은 것
const AUTO = /^(?:\/\w+(?:\s|$)|Orca: |Continue where you left off\.)/ // 명령, Orca의 안내, 끊긴 뒤 이어 하라는 말. 누가 시킨 일이 아니다
const PICTURE = /\[image(?: #\d+)?\]/gi
const OUTSIDE = /^\[Orca: [\s\S]*?<<<\s*([\s\S]*?)\s*(?:>>>|$)/
const LONG = 250 // 사람이 채팅에 직접 쓰는 말은 대부분 이보다 짧다
const HEAD = 60 // Orca가 앞부분만 주는 때가 있어 예약의 지시문은 앞머리로 맞춰 본다
const flat = (text: string) => text.replace(/\s+/g, ' ').trim()

const firstLine = (text: string) => mask(text.trim().split('\n')[0], 60)
const said = (kind: AskedKind, text: string): Asked => ({ kind, title: firstLine(text), text: spoken(text), at: null, ...(kind === 'direct' && text.length > LONG ? { long: true } : {}) })

type Heard = { texts: readonly (string | null | undefined)[]; bot: string; chat: string; plans: readonly Plan[]; runs: readonly Run[] }
/** texts는 봇이 받은 말로, 새것이 앞이다. 누가 시킨 일이 아닌 것은 건너뛴다. */
export const askedOf = ({ texts, bot, chat, plans, runs }: Heard): Asked | null => {
  const text = texts.find((item) => item?.trim() && !AUTO.test(item.trim()))
  if (!text) return null
  const plan = plans.find((item) => item.bot === bot && flat(item.prompt).length > 0 && flat(text).startsWith(flat(item.prompt).slice(0, HEAD)))
  if (plan) return { kind: 'schedule', title: mask(plan.name, 60), text: spoken(text), at: Math.max(0, ...runs.filter((run) => run.plan === plan.id && run.chat === chat).map((run) => run.at)) || null }
  const letter = text.replace(BUNDLE, ''), mail = letter.startsWith('─') ? [...letter.matchAll(MAIL)].at(-1) : null
  if (mail) return { kind: mail[1] === 'worker_done' ? 'report' : 'message', title: subject(mail[2]), text: subject(mail[2]), at: null }
  const outside = text.match(OUTSIDE)
  return outside ? said(text.includes('(your owner)') ? 'direct' : 'message', outside[1] ?? '') : said('direct', text.replace(PICTURE, ' ').trim() || text)
}

/** 다음 예약. 조건을 먼저 확인하는 예약은 대부분 건너뛰므로 알리지 않는다. */
export const nextOf = (plans: readonly Omit<Plan, 'id' | 'prompt'>[], bot: string, now: number): Next | null => plans.filter((plan) => plan.bot === bot && plan.enabled && !plan.checks && plan.next > now)
  .map((plan) => ({ at: plan.next, title: mask(plan.name, 60) })).sort((a, b) => a.at - b.at)[0] ?? null

const WATCH_MS = 15_000
/** 같은 말을 첫 문단만으로도, 앞 200자만으로도 받는다. 한쪽이 다른 쪽의 앞머리면 같은 말이다. */
const sameText = (a: string, b: string) => { const [x, y] = [a, b].map((text) => text.replace(/…$/, '')) as [string, string]; return x.startsWith(y) || y.startsWith(x) }
/** 직접 시킨 일은 시작한 때가 기록에 없다. 계속 지켜보던 봇이 새로 움직인 때만 시각을 안다. */
export const watcher = () => {
  let bots: ReadonlyMap<string, number> = new Map(), asks: ReadonlyMap<string, { text: string; at: number | null }> = new Map()
  return {
    startOf: ({ bot, chat, text }: { bot: string; chat: string; text: string }, now: number): number | null => {
      const old = asks.get(chat), at = old && sameText(old.text, text) ? old.at : now - (bots.get(bot) ?? 0) < WATCH_MS ? now : null
      asks = put(asks, chat, { text, at })
      return at
    },
    done: (seen: readonly string[], working: ReadonlySet<string>, now: number): void => {
      bots = new Map([...bots, ...seen.map((bot) => [bot, now] as const)])
      asks = new Map([...asks].filter(([chat]) => working.has(chat)))
    }
  }
}
