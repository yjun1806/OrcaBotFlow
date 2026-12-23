import type { RawTalk } from '../orca/shapes.ts'
import type { Asked, Letter, Pass, Told, Work } from '../types.ts'
import { askedOf, type Plan, type Run } from './asked.ts'

// 사람이 봇에게 직접 한 말을 찾는다. Orca가 주는 대화에는 시각이 없어서, 언제 읽었을 때 새로 나타났는지와 앞뒤로 받은 메시지의 시각으로 좁힌다.
/** 봇이 받은 말 하나. 그 말은 since와 by 사이에 들어왔고, mark는 그것이 메시지일 때 보낸 시각이다. */
export type Line = { sign: string; asked: Asked | null; since: number | null; by: number | null; mark: number | null }
/** 사람이 한 말 하나. at은 거의 정확히 알 때만 있고, 아니면 after와 before 사이다. sign은 같은 말인지 맞춰 보는 앞머리다. */
export type Heard = Pick<Told, 'id' | 'bot' | 'chat' | 'text'> & { sign: string; at: number | null; after: number | null; before: number | null }

const CLOSE = 45_000 // 들어온 때를 이 안으로 좁혔으면 안다고 본다
const KEEP = 300
type Where = { bot: string; chat: string; plans: readonly Plan[]; runs: readonly Run[] }
export const linesOf = ({ entries }: RawTalk, where: Where): Line[] => entries.flatMap(({ role, text }) => (role === 'user' && text ? [{
  sign: `${text.length} ${text.slice(0, 80)}`, asked: askedOf({ ...where, texts: [text] }), since: null, by: null, mark: null
}] : []))

/** 새로 읽은 것 가운데 앞에서부터 몇 개가 이미 아는 것인지. 가장 길게 겹치는 곳을 찾고, 없으면 null이다. */
const knownIn = (old: readonly Line[], fresh: readonly Line[]): number | null => {
  const from = old.findIndex((_, i) => old.length - i <= fresh.length && old.slice(i).every((line, k) => line.sign === fresh[k]?.sign))
  return from < 0 ? null : old.length - from
}
const LOST = [0, 1, 2, 3] // 마지막에 본 말이 대화에서 사라졌을 수 있어, 몇 개까지는 빼고도 이어 본다
/** 앞서 읽은 것 뒤에 새로 들어온 것만 붙인다. last는 앞서 확인한 때다. 그 사이에 너무 많이 들어와 이어지는 곳을 못 찾으면 언제부터인지는 모르는 것으로 둔다. */
export const joinLines = (old: readonly Line[], fresh: readonly Line[], last: number | null, now: number): Line[] => {
  const known = LOST.filter((lost) => lost < old.length).map((lost) => knownIn(old.slice(0, old.length - lost), fresh)).find((count) => count !== null) ?? null
  return [...old, ...fresh.slice(known ?? 0).map((line) => ({ ...line, since: known === null ? null : last, by: now }))].slice(-KEEP)
}
/** 받은 메시지에 보낸 시각을 적는다. 이 대화의 주소는 따로 알 수 없어, 받은 메시지들이 가장 많이 가리키는 곳으로 본다. */
export const markLines = (lines: readonly Line[], letters: readonly Letter[]): Line[] => {
  const titles = Map.groupBy(letters, (letter) => letter.title), same = lines.map(({ asked }) => (asked?.kind === 'message' || asked?.kind === 'report' ? titles.get(asked.title) ?? [] : []))
  const votes = Map.groupBy(same.flatMap((found) => [...new Set(found.map((letter) => letter.to))]), (to) => to), address = [...votes].sort((a, b) => b[1].length - a[1].length)[0]?.[0]
  return lines.map((line, i) => {
    const found = (same[i] ?? []).filter((letter) => letter.to === address)
    return line.mark === null && found.length === 1 ? { ...line, mark: found[0]?.at ?? null } : line // 제목이 같은 것이 여럿이면 어느 것인지 모른다
  })
}

const times = (values: readonly (number | null | undefined)[]) => values.filter((value) => value != null)
export const heardIn = (lines: readonly Line[], bot: string, chat: string): Heard[] => lines.flatMap(({ asked, since, by }, i) => {
  const at = by !== null && since !== null && by - since < CLOSE ? by : null
  if (asked?.kind !== 'direct' || !asked.text || (asked.long && at === null)) return [] // 긴 말은 지켜보던 중에 들어온 것만 믿는다
  // 메시지는 보낸 뒤에야 들어오므로, 앞에 있는 메시지를 보낸 때보다는 나중이다.
  const after = Math.max(0, ...times([since, ...lines.slice(0, i).map((line) => line.mark)])), before = Math.min(Infinity, ...times([by, ...lines.slice(i + 1).map((line) => line.mark)]).filter((time) => time > after))
  return [{ id: `${chat} ${asked.text.slice(0, 60)}`, bot, chat, sign: asked.sign ?? '', text: asked.text, at, after: after || null, before: before === Infinity ? null : before }]
})

/** 봇이 지금 하는 일. sign은 사람과 나누는 대화에서 지금 하고 있는 말의 앞머리다. */
type Doing = Work & { bot: string; sign?: string | null }
type Group = { works: readonly Doing[]; handoffs: readonly Pass[]; members: readonly string[] }
/** 서로 일을 주고받는 봇. 혼자 일하는 봇에게 한 말은 그 봇의 카드에 이미 적혀 있다. */
export const linkedIn = ({ works, handoffs, members }: Group): string[] => {
  const pairs = [...works.flatMap(({ bot, by }) => (by ? [[by.from, bot] as const] : [])), ...handoffs.map((item) => [item.from, item.to] as const)].filter(([from, to]) => from !== to && members.includes(from))
  return [...new Set(pairs.flat())]
}

const MOST = 3
const FAR = 12 * 3_600_000 // 이보다 오래된 말은 지금 하는 일과 이어졌다고 보기 어렵다
const show = ({ id, bot, chat, text, at, after, before }: Heard, until: number): Told => ({ id, bot, chat, text, exact: at !== null, at: Math.max(after ?? 0, at !== null && at <= until ? at : Math.min(at ?? before ?? until, until) - 1) })
/** 지금 하는 일마다, 그 일을 시작하게 한 봇이 그 전에 마지막으로 들은 말을 고른다. 그 봇이 들은 말이 없으면 그 봇에게 일을 넘긴 봇에게서 찾는다. */
export const toldFor = (group: Group, heard: ReadonlyMap<string, readonly Heard[]>, now: number): Told[] => {
  const linked = new Set(linkedIn(group)), of = (bot: string) => (linked.has(bot) ? heard.get(bot) ?? [] : [])
  // 읽은 때는 말한 때보다 늦으므로, 가장 이르게 잡은 때로 견준다.
  const before = (bot: string, until: number): Told[] => of(bot).filter((item) => { const from = item.after ?? item.at ?? item.before; return from !== null && from <= until && until - from < FAR }).slice(-1).map((item) => show(item, until))
  const handed = (bot: string, until: number) => group.handoffs.filter((item) => item.to === bot && item.at <= until).slice(-1).flatMap((item) => before(item.from, item.at))
  const all = group.works.flatMap((work): Told[] => {
    // 사람과 나누는 대화는 지금 하고 있는 그 말만 잇는다. 다른 대화에서 한 말이나 앞서 한 말은 이 일과 상관이 없다.
    if (work.asked?.kind === 'direct') return of(work.bot).filter((item) => item.chat === work.id && item.sign === work.sign).slice(-1).map((item) => show(item, now))
    if (work.kind === 'chat') return work.asked?.kind === 'message' ? handed(work.bot, now) : []
    const bot = work.by?.from ?? work.bot, until = work.by?.at ?? work.at ?? now, own = before(bot, until)
    return own.length ? own : handed(bot, until)
  })
  return [...new Map(all.sort((a, b) => a.at - b.at).map((item) => [item.id, item])).values()].slice(-MOST)
}
