import type { GroupFlow, Item, ItemState, Root, Told, Work } from '../src/types.ts'
import { blocked, everyone, held, moving } from './layout.ts'
import { isLimited } from './limits.ts'
import { relatedTo } from './related.ts'
import { titleOf } from './story.ts'

// 봇이 하는 일을 업무마다 묶는다. 할 일로 이어진 것을 먼저 묶고, 할 일이 없으면 내가 시킨 말로, 그것도 없으면 일이 갈라져 나온 대화로 묶는다. 어디에도 이어지지 않은 일은 따로 둔다.
/** 일 하나의 상태. run부터 limit까지는 지금 도는 일의 것이고, 나머지는 할 일에 적힌 것이다. open은 하는 중이라고 적혀 있지만 지금 움직이지 않는 것이다. */
export type Mode = 'run' | 'held' | 'ask' | 'limit' | 'open' | 'wait' | 'plan' | 'done'
/** 누가 시켰는지. bot이 비어 있으면 나다. */
export type Giver = { kind: 'me' | 'bot' | 'schedule'; bot: string; at: number | null }
/** 나눠 맡은 일 하나. works는 이 일로 지금 도는 작업이고, item은 할 일로 적어 둔 것이다. */
export type Part = { id: string; bot: string; title: string; mode: Mode; works: readonly Work[]; item: Item | null; at: number | null }
/** 업무 하나. said는 제목이 내가 한 말이라는 뜻이고, own은 이끄는 봇이 그 업무를 다루고 있는 대화다. shared는 할 일로 나눠 적어 몇 개가 끝났는지 셀 수 있는 일이다. */
export type Bundle = { id: string; title: string; said: boolean; lead: string; item: Item | null; own: Work | null; by: Giver | null; parts: readonly Part[]; shared: readonly Part[]; made: number }
/** single은 봇 하나가 맡은 할 일이고, loose는 할 일로 적어 두지 않은 일이다. */
export type Bundles = { bundles: readonly Bundle[]; single: readonly Part[]; loose: readonly Part[]; quiet: readonly Item[]; still: number }

type Live = { bot: string; work: Work }
/** 업무별 보기에 나오는 일. 막히거나 사용 한도에 걸린 일도 그 업무에 남겨 둔다. */
export const alive = (work: Work): boolean => moving(work) || blocked(work) || isLimited(work)
export const modeOf = (work: Work): Mode => (blocked(work) ? 'ask' : isLimited(work) ? 'limit' : held(work) ? 'held' : 'run')
const STRONG: readonly Mode[] = ['ask', 'run', 'held', 'limit'], WRITTEN = { planned: 'plan', working: 'open', waiting: 'wait', needs_you: 'ask', done: 'done' } as const
const partOf = (bot: string, works: readonly Work[], item: Item | null): Part => {
  const modes = works.map(modeOf), starts = works.flatMap((work) => work.at ?? work.by?.at ?? [])
  return { id: item?.id ?? works[0]?.id ?? '', bot, works, item, title: item?.title || (works[0] ? titleOf(works[0]) : ''), mode: STRONG.find((mode) => modes.includes(mode)) ?? WRITTEN[item?.state ?? 'working'], at: works.length ? (starts.length ? Math.min(...starts) : null) : item?.at ?? null }
}
/** 끝난 일, 도는 일, 남은 일의 순서다. 도는 일끼리는 시작한 순서를 지켜, 잠깐 결과를 기다려도 줄이 자리를 바꾸지 않는다. */
const RANK: Readonly<Record<Mode, number>> = { done: 0, run: 1, held: 1, ask: 1, limit: 1, open: 2, wait: 3, plan: 4 }
const inOrder = (parts: readonly Part[]): Part[] => parts.toSorted((a, b) => RANK[a.mode] - RANK[b.mode] || (a.at ?? Infinity) - (b.at ?? Infinity) || a.id.localeCompare(b.id))
/** 봇 하나가 맡은 할 일은 Orca의 목록처럼 상태끼리 모은다. */
const URGENT: readonly ItemState[] = ['needs_you', 'working', 'waiting', 'planned', 'done']
const byState = (parts: readonly Part[]): Part[] => { const rank = ({ item }: Part) => (item ? URGENT.indexOf(item.state) : 0); return inOrder(parts).sort((a, b) => rank(a) - rank(b)) }

type Linked = { said: Told; works: readonly Live[] }
type Tree = { byId: ReadonlyMap<string, Item>; itemOf: ReadonlyMap<string, Item>; rootOf: (item: Item) => Item; split: (root: Item) => boolean }
/** 일마다 어느 업무의 것인지. 이름의 앞머리는 무엇으로 묶었는지다. */
const keysOf = (lives: readonly Live[], { byId, itemOf, rootOf, split }: Tree, told: readonly Linked[]): ReadonlyMap<string, string> => {
  const byWork = new Map(lives.map((live) => [live.work.id, live])), ownOf = ({ work }: Live) => { const item = itemOf.get(work.id); return item && rootOf(item) }
  /** 여럿이 나눠 맡은 할 일이거나, 맡긴 제목에 번호로 적힌 할 일. 봇이 혼자 적어 둔 할 일보다 먼저다. */
  const sureOf = (live: Live) => { const own = ownOf(live), about = live.work.about ? byId.get(live.work.about) : undefined; return own && split(own) ? own : about && rootOf(about) }
  const bySure = new Map(lives.flatMap((live) => { const found = sureOf(live); return found ? [[live.work.id, `item ${found.id}`] as const] : [] }))
  const bySaid = new Map(told.flatMap(({ said, works }) => {
    // 그 말을 들은 봇의 할 일이 하나뿐이면 말로 이어진 나머지 일도 그 업무의 것이다. 아니면 저마다 적은 할 일을 그 말로 묶는다. 이미 나눠 적은 업무는 그대로 둔다.
    const roots = new Map(works.flatMap((live) => { const found = sureOf(live) ?? ownOf(live); return found?.bot === said.bot ? [[found.id, found] as const] : [] })), [only] = roots.size === 1 ? roots.keys() : []
    return works.flatMap((live) => (sureOf(live) ? [] : [[live.work.id, only ? `item ${only}` : `said ${said.id}`] as const]))
  }))
  const known = new Map([...bySaid, ...bySure]), alone = (live: Live) => { const own = ownOf(live); return own ? `item ${own.id}` : `work ${live.work.id}` }
  /** 일을 넘긴 쪽이 지금 하는 일. 어느 대화에서 넘겼는지 적혀 있으면 그것만 본다. 홈 대화는 여러 일을 함께 다루므로, 넘기기 전부터 하던 일일 때만 맞다. 적혀 있지 않으면 넘긴 봇이 하는 일이 하나뿐이고 넘기기 전부터 하던 것일 때만 잇는다. */
  const giverOf = ({ bot, work: { by, root } }: Live): Live | undefined => {
    const top = root ? byWork.get(root.id) : undefined, exact = by?.work ? byWork.get(by.work) : undefined
    if (top || root) return top
    if (by?.work) return exact && (!exact.work.home || (exact.work.at ?? Infinity) <= by.at) ? exact : undefined
    const [giver, other] = by && by.from !== bot ? lives.filter((one) => one.bot === by.from) : []
    return giver && !other && by && (giver.work.at ?? 0) <= by.at ? giver : undefined
  }
  /** 넘긴 쪽을 거슬러 올라간다. 서로 넘겨 돌고 돌면 그 고리의 일을 한데 묶는다. 맨 위의 대화가 쉬고 있어도 거기에서 갈라져 나온 일끼리는 묶인다. */
  const from = (live: Live, seen: readonly string[]): string => {
    const { work } = live, found = known.get(work.id), giver = giverOf(live), path = [...seen, work.id]
    if (found) return found
    if (!giver) return work.root ? `work ${work.root.id}` : alone(live)
    return path.includes(giver.work.id) ? `work ${path.slice(path.indexOf(giver.work.id)).toSorted()[0]}` : from(giver, path)
  }
  return new Map(lives.map((live) => [live.work.id, from(live, [])]))
}

/** 업무를 처음에 누가 시켰는지. 뚜렷하지 않으면 비운다. */
const giverOf = (lead: string, own: Work | null, works: readonly Live[], said: Told | undefined, root: Root | undefined): Giver | null => {
  if (said?.bot === lead) return { kind: 'me', bot: '', at: said.exact ? said.at : null }
  if (own?.asked?.kind === 'direct' || own?.asked?.kind === 'schedule') return { kind: own.asked.kind === 'direct' ? 'me' : 'schedule', bot: '', at: own.at }
  const given = (root?.bot === lead ? [root] : own?.by ? [own] : works.filter(({ bot }) => bot === lead).map(({ work }) => work)).flatMap(({ by }) => (by && by.from !== lead ? [by] : [])).toSorted((a, b) => a.at - b.at), [by] = new Set(given.map((pass) => pass.from)).size === 1 ? given : []
  return by ? { kind: 'bot', bot: by.from, at: by.at } : null
}

export const bundlesOf = (group: GroupFlow): Bundles => {
  const items = group.items ?? [], byId = new Map(items.map((item) => [item.id, item])), rootOf = (item: Item): Item => { const up = item.parent ? byId.get(item.parent) : undefined; return up ? rootOf(up) : item }
  const under = Map.groupBy(items.filter((item) => rootOf(item) !== item), (item) => rootOf(item).id)
  const lives = everyone(group).flatMap(({ id: bot, work }): Live[] => work.filter(alive).map((item) => ({ bot, work: item }))), byWork = new Map(lives.map((live) => [live.work.id, live]))
  const itemFor = ({ bot, work }: Live) => { const found = work.kind === 'job' ? items.filter((item) => work.dispatch && item.jobs.includes(work.dispatch)) : items.filter((item) => item.chat === work.id && item.bot === bot && item.state === 'working'); const about = work.about ? byId.get(work.about) : undefined; return found.length === 1 ? found[0] : about?.bot === bot ? about : undefined } // 대화 하나에서 여러 일을 다루면 지금 어느 것을 하는지 모른다. 맡긴 제목에 이 봇의 할 일이 번호로 적혀 있으면 그것이다
  const itemOf = new Map(lives.flatMap((live) => { const item = itemFor(live); return item ? [[live.work.id, item] as const] : [] }))
  const taken = new Set<string>(), told = group.told.toReversed().flatMap((said) => {
    const found = relatedTo(group, said.id, alive), works = [...found?.own ?? [], ...found?.handed ?? []].flatMap((id) => (taken.has(id) ? [] : byWork.get(id) ?? []))
    for (const { work } of works) taken.add(work.id)
    return works.length ? [{ said, works }] : []
  })
  const keys = keysOf(lives, { byId, itemOf, rootOf, split: (root) => under.has(root.id) }, told)
  const found = [...Map.groupBy(lives, ({ work }) => keys.get(work.id) ?? '')].map(([id, works]): Bundle => {
    const [kind, name = ''] = [id.slice(0, 4), id.slice(5)], item = kind === 'item' ? byId.get(name) ?? null : null, said = told.findLast((one) => (kind === 'said' ? one.said.id === name : one.said.bot === item?.bot && one.works.some((live) => works.includes(live))))?.said
    // 모두 한 대화에서 갈라져 나왔으면 그 대화가 이 업무를 이끈다. 내가 짧게 시킨 말보다 그 대화가 맡은 일의 이름이 무엇을 하는지 더 잘 알려 준다.
    const root = kind === 'item' || new Set(works.map(({ work }) => work.root?.id ?? work.id)).size > 1 ? undefined : works.flatMap(({ work }) => work.root ?? [])[0]
    const source = byWork.get(root?.id ?? (kind === 'work' ? name : '')), lead = item?.bot ?? root?.bot ?? source?.bot ?? said?.bot ?? ''
    const shared = inOrder((under.get(name) ?? []).map((child) => partOf(child.bot, works.flatMap(({ work }) => (itemOf.get(work.id) === child ? [work] : [])), child))), others = works.filter(({ work }) => !shared.some((part) => part.works.includes(work)))
    const own = source?.work ?? others.find(({ bot, work }) => bot === lead && work.kind === 'chat')?.work ?? null
    // 한 봇이 할 일 하나로 돌리는 작업들은 한 줄이다
    const rest = [...Map.groupBy(others.filter(({ work }) => work !== own), ({ bot, work }) => { const mine = itemOf.get(work.id); return mine && mine !== item ? `${mine.id} ${bot}` : work.id })].map(([id, same]) => ({ ...partOf(same[0]?.bot ?? '', same.map(({ work }) => work), id === same[0]?.work.id ? null : itemOf.get(same[0]?.work.id ?? '') ?? null), id }))
    return { id, title: item?.title || root?.title || (kind === 'said' ? said?.text ?? '' : own ? titleOf(own) : ''), said: kind === 'said' && !root?.title && !!said?.text, lead, item, own, by: giverOf(lead, own, works, said, root), shared, parts: inOrder([...shared, ...rest]), made: item?.made ?? said?.at ?? root?.by?.at ?? own?.at ?? Math.min(...works.flatMap(({ work }) => work.at ?? [])) }
  })
  /** 혼자 하는 일은 업무로 묶지 않는다. 제목이 두 번 적힐 뿐이다. 이끄는 봇의 업무를 다른 봇이 맡아 하면 업무와 맡은 일이 달라 묶어 둔다. */
  const joint = ({ shared, parts, own, id, lead }: Bundle) => shared.length > 0 || parts.length + (own ? 1 : 0) > 1 || (!!lead && parts.some((part) => part.bot !== lead))
  const bundles = found.filter(joint).toSorted((a, b) => b.made - a.made || a.id.localeCompare(b.id)), alone = found.filter((bundle) => !joint(bundle)).flatMap(({ own, lead, parts }) => [...(own ? [partOf(lead, [own], itemOf.get(own.id) ?? null)] : []), ...parts.map((part) => partOf(part.bot, part.works, itemOf.get(part.works[0]?.id ?? '') ?? part.item))])
  const shown = new Set([...bundles.flatMap(({ item, shared }) => [...(item ? [item.id] : []), ...shared.map((part) => part.id)]), ...[...itemOf.values()].map((item) => item.id)]), members = new Set(group.bots.map((bot) => bot.id))
  const quiet = items.filter((item) => members.has(item.bot) && !shown.has(item.id) && (item.state === 'waiting' || item.state === 'working')).toSorted((a, b) => (b.at ?? 0) - (a.at ?? 0))
  const waiting = group.bots.reduce((sum, bot) => sum + bot.held, 0) - items.filter((item) => members.has(item.bot) && shown.has(item.id) && item.state === 'waiting').length + quiet.filter((item) => item.state === 'working').length
  return { bundles, single: byState(alone.filter(({ item }) => item)), loose: inOrder(alone.filter(({ item }) => !item)), quiet, still: Math.max(quiet.length, waiting) }
}
