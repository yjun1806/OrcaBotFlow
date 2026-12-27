import type { Handoffs } from '../mail/handoffs.ts'
import type { Item, Pass, Root, Work } from '../types.ts'
import { mask } from '../util/text.ts'
import type { LiveTalk } from '../work/chats.ts'
import type { LiveJob } from '../work/jobs.ts'
import type { BotLists } from '../work/lists.ts'

// 봇은 일을 대화에서 대화로 넘긴다. 넘긴 메시지를 거슬러 올라가, 지금 하는 일이 어느 대화에서 갈라져 나왔는지 찾는다.
const FAR = 12 * 3_600_000 // 쉬고 있는 대화가 이보다 오래전에 받은 일은 지금 넘긴 일과 이어졌다고 보기 어렵다

/** 작업을 나눠 준 대화. 작업에는 대화의 제목만 적혀 있어, 같은 제목이 하나뿐일 때만 안다. 홈 대화는 여러 일을 함께 다뤄 어느 메시지에서 나온 작업인지 알 수 없다. */
export const chatOf = ({ chats }: Pick<BotLists, 'chats'>, title: string | null | undefined): string | null => {
  const [chat, other] = title ? chats.filter((item) => item.title === title) : []
  return chat && !other && !chat.home ? chat.id : null
}
/** 대화가 지금 그 메시지를 다루고 있는지. */
export const isOn = ({ asked }: Pick<Work, 'asked'>, pass: Pass): boolean => asked?.kind === 'message' && asked.text.startsWith(pass.title.replace(/…$/, ''))
/** 내가 시켰거나 예약으로 하는 일인지. 앞서 다른 봇이 맡긴 일과는 상관이 없다. */
export const isOwn = ({ asked }: Pick<Work, 'asked'>): boolean => asked?.kind === 'direct' || asked?.kind === 'schedule'

/** named는 제목에 번호로 적힌 할 일을 찾는다. 번호는 컴퓨터마다 따로라 host를 함께 준다. */
type Known = { bots: readonly Pick<BotLists, 'id' | 'host' | 'chats'>[]; work: readonly (LiveJob | LiveTalk)[]; linked: Pick<Handoffs, 'byJob' | 'taskOf'>; named?: (host: string, title: string) => Item | null }
type Origin = Pick<Work, 'by' | 'root' | 'about'>
export type Chain = { of(item: LiveJob | LiveTalk): Origin; above(work: Pick<Work, 'id' | 'by' | 'title'>, host: string): Origin }
export const chainOf = ({ bots, work, linked: { byJob, taskOf }, named = () => null }: Known): Chain => {
  const lists = new Map(bots.map((bot) => [bot.id, bot])), chats = new Map(bots.flatMap(({ id, host, chats }) => chats.map((chat) => [chat.id, { bot: id, host, title: mask(chat.title), home: !!chat.home }] as const)))
  const talks = new Map(work.flatMap((item) => (item.kind === 'chat' ? [[item.id, item] as const] : [])))
  /** 일하는 대화가 다루고 있는 일. 여러 일을 함께 다루는 홈 대화는 그 메시지를 다루고 있을 때만 안다. */
  const onNow = (talk: LiveTalk): Pass | null => { const pass = isOwn(talk) ? null : taskOf(talk.id, { hint: talk.handed ?? null }); return pass && (!talk.home || isOn(talk, pass)) ? pass : null }
  type Found = { root: Root; about: string | null }
  /** 위로 거슬러 올라간다. 번호로 적힌 할 일이 여럿이면 가장 가까운 것이다. */
  const climb = (id: string | null | undefined, until: number, seen: readonly string[]): Found | null => {
    const chat = id ? chats.get(id) : undefined
    if (!id || !chat || chat.home || seen.includes(id)) return null
    const talk = talks.get(id), found = talk ? onNow(talk) : taskOf(id, { until }), by = found && until - found.at < FAR ? found : null
    const title = by?.title ?? chat.title, about = named(chat.host, title)?.id ?? null, higher = climb(by?.work, by?.at ?? 0, [...seen, id])
    return higher ? { ...higher, about: about ?? higher.about } : { root: { id, bot: chat.bot, title, by }, about }
  }
  const joined = (by: Pass | null, titles: readonly string[], host: string, found: Found | null): Origin => ({ by, root: found?.root ?? null, about: titles.flatMap((title) => named(host, title)?.id ?? [])[0] ?? found?.about ?? null })
  return {
    of: (item) => {
      const by = item.kind === 'chat' ? onNow(item) : byJob(item.id), list = lists.get(item.bot), chat = item.kind === 'job' && list ? chatOf(list, item.source) : null
      return joined(by, [...(by ? [by.title] : []), ...(item.kind === 'job' ? [item.title] : [])], item.host, climb(chat, item.at ?? Date.now(), [item.id]) ?? climb(by?.work, by?.at ?? 0, [item.id]))
    },
    /** 그룹 밖의 봇이 맡은 일. 누가 맡겼는지는 이미 안다. */
    above: ({ id, by, title }, host) => joined(by, [...(by ? [by.title] : []), title], host, climb(by?.work, by?.at ?? 0, [id]))
  }
}
