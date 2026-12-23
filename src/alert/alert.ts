import type { Ask, Bot, Flow, Lang } from '../types.ts'
import { wordsFor } from './words.ts'

/** 어느 봇이 묻는 일인지 붙인 것. */
export type BotAsk = Ask & { bot: string; name: string }
export type Item = { id: string; visible: boolean; text?: string; tooltip?: string; icon?: 'bell'; tone?: 'warning' }
export type Notice = { title: string; body: string }

export const ITEM = 'asks'
const TIP = 256, NAMED = 4
const cut = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text)

/** 오래 기다린 것부터. */
export const inOrder = (asks: readonly BotAsk[]): BotAsk[] => asks.toSorted((a, b) => (a.at ?? 0) - (b.at ?? 0))
export const withBot = ({ id, name }: Pick<Bot, 'id' | 'name'>, asks: readonly Ask[]): BotAsk[] => asks.map((ask) => ({ ...ask, bot: id, name }))

/** 화면이 방금 읽은 것에서 고른다. 이번에 읽지 못한 봇은 앞서 알던 것을 그대로 둔다. */
export const fromFlow = ({ groups, people, partial }: Pick<Flow, 'groups' | 'people' | 'partial'>, before: readonly BotAsk[]): BotAsk[] => {
  const names = new Map(people.map((bot) => [bot.id, bot.name])), read = groups.flatMap((group) => group.bots).filter((bot) => !partial.includes(bot.id)), done = new Set(read.map((bot) => bot.id))
  return inOrder([...read.flatMap(({ id, asks }) => withBot({ id, name: names.get(id) ?? '' }, asks)), ...before.filter((ask) => !done.has(ask.bot))])
}
/** 같은 일이라도 묻는 말이 달라지면 새로 묻는 것이다. */
export const keyOf = (ask: Pick<Ask, 'id' | 'text'>): string => `${ask.id} ${ask.text}`

/** Orca 아래쪽 막대에 둘 것. 기다리는 것이 없으면 자리를 차지하지 않는다. */
export const itemOf = (asks: readonly BotAsk[], lang: Lang): Item => {
  if (!asks.length) return { id: ITEM, visible: false }
  const t = wordsFor(lang), left = asks.length - NAMED
  return { id: ITEM, visible: true, icon: 'bell', tone: 'warning', text: t.count(asks.length), tooltip: cut([...asks.slice(0, NAMED).map((ask) => `${ask.name}: ${ask.title}`), ...(left > 0 ? [t.more(left)] : [])].join('\n'), TIP) }
}
/** 새로 생긴 것만 알린다. 한꺼번에 여럿이면 하나로 묶는다. known이 없으면 처음 읽은 것이라 알리지 않는다. */
export const noticeOf = (asks: readonly BotAsk[], known: ReadonlySet<string> | null, lang: Lang): Notice | null => {
  const [first, ...rest] = known ? asks.filter((ask) => !known.has(keyOf(ask))) : [], t = wordsFor(lang)
  return first ? { title: t.title(first.name), body: [cut(first.title, 120), ...(rest.length ? [t.more(rest.length)] : [])].join(' · ') } : null
}
