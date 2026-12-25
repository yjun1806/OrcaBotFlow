import type { Ask, Bot, Flow, Lang } from '../types.ts'
import { LINK } from '../util/secrets.ts'
import { wordsFor } from './words.ts'

/** 어느 봇이 묻는 일인지 붙인 것. */
export type BotAsk = Ask & { bot: string; name: string }
export type Item = { id: string; visible: boolean; text?: string; tooltip?: string; icon?: 'bell'; tone?: 'warning' }
export type Notice = { title: string; body: string }

export const ITEM = 'asks'
const TIP = 256, NAMED = 4
const cut = (text: string, max: number, lang: Lang) => { const plain = text.replaceAll(LINK, wordsFor(lang).link); return plain.length > max ? `${plain.slice(0, max - 1)}…` : plain }

/** 오래 기다린 것부터. */
export const inOrder = (asks: readonly BotAsk[]): BotAsk[] => asks.toSorted((a, b) => (a.at ?? 0) - (b.at ?? 0))
export const withBot = ({ id, name }: Pick<Bot, 'id' | 'name'>, asks: readonly Ask[]): BotAsk[] => asks.map((ask) => ({ ...ask, bot: id, name }))

/** 이번에 알게 된 것. asks는 지금 기다리는 모든 일이고, read는 제대로 읽은 봇이다. */
export type Look = { asks: BotAsk[]; read: ReadonlySet<string> }
/** 화면이 방금 읽은 것에서 고른다. 화면이 물은 봇인데 이번에 읽지 못했으면 앞서 알던 것을 그대로 두고, 그룹에서 뺐거나 지운 봇의 것은 버린다. 봇 기능을 꺼 둔 컴퓨터(off)의 봇은 묻는 것이 없지만 읽은 것도 아니다. 다시 켰을 때 이미 알린 질문을 또 알리지 않는다. */
export const fromFlow = ({ groups, people, partial, off }: Pick<Flow, 'groups' | 'people' | 'partial' | 'off'>, picked: readonly string[], before: readonly BotAsk[]): Look => {
  const open = people.filter((bot) => !off.includes(bot.host)), names = new Map(open.map((bot) => [bot.id, bot.name])), found = groups.flatMap((group) => group.bots).filter((bot) => names.has(bot.id) && !partial.includes(bot.id)), read = new Set(found.map((bot) => bot.id))
  return { read, asks: inOrder([...found.flatMap(({ id, asks }) => withBot({ id, name: names.get(id) ?? '' }, asks)), ...before.filter((ask) => !read.has(ask.bot) && names.has(ask.bot) && picked.includes(ask.bot))]) }
}
/** 같은 일이라도 묻는 말이 달라지면 새로 묻는 것이다. */
export const keyOf = (ask: Pick<Ask, 'id' | 'text'>): string => `${ask.id} ${ask.text}`

/** 봇마다 이미 알고 있던 질문. */
export type Known = ReadonlyMap<string, ReadonlySet<string>>
/** 제대로 읽은 봇은 지금 기다리는 것만 기억한다. 답한 질문을 잊어야, 같은 말로 다시 물었을 때 또 알린다. */
export const knownAfter = (known: Known, { asks, read }: Look): Known => new Map([...known, ...[...read].map((bot) => [bot, new Set(asks.filter((ask) => ask.bot === bot).map(keyOf))] as const)])

/** Orca 아래쪽 막대에 둘 것. 기다리는 것이 없으면 자리를 차지하지 않는다. */
export const itemOf = (asks: readonly BotAsk[], lang: Lang): Item => {
  if (!asks.length) return { id: ITEM, visible: false }
  const t = wordsFor(lang), left = asks.length - NAMED
  return { id: ITEM, visible: true, icon: 'bell', tone: 'warning', text: t.count(asks.length), tooltip: cut([...asks.slice(0, NAMED).map((ask) => `${ask.name}: ${ask.title}`), ...(left > 0 ? [t.more(left)] : [])].join(' · '), TIP, lang) }
}
/** 새로 생긴 것만 알린다. 한꺼번에 여럿이면 하나로 묶는다. known에 없는 봇은 처음 읽은 것이라 알리지 않는다. */
export const noticeOf = (asks: readonly BotAsk[], known: Known, lang: Lang): Notice | null => {
  const [first, ...rest] = asks.filter((ask) => known.get(ask.bot)?.has(keyOf(ask)) === false), t = wordsFor(lang)
  return first ? { title: t.title(first.name), body: [cut(first.title, 120, lang), ...(rest.length ? [t.more(rest.length)] : [])].join(' · ') } : null
}
