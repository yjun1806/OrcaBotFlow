import type { RawItem } from '../orca/shapes.ts'
import type { Item, ItemState, Work } from '../types.ts'
import { mask, spoken } from '../util/text.ts'
import { HANDLES } from './asks.ts'

// 다시 맡긴 작업은 처음 번호(ref)를 그대로 두고 새 번호를 latest에 적는다. Orca도 둘을 모두 견준다.
const jobsIn = (item: RawItem) => (item.links ?? []).filter((link) => link.kind === 'dispatch')
/** 지금 상태가 된 때. 하는 중인 일은 마지막으로 작업을 맡긴 때이고, 맡긴 적이 없으면 만든 때다. */
const turnedAt = (item: RawItem, state: ItemState): number | null => {
  const { closedAt, createdAt, updatedAt, wait } = item, begun = Math.max(0, ...jobsIn(item).map((link) => link.startedAt ?? 0)) || null
  return { done: closedAt ?? updatedAt, waiting: wait?.at ?? updatedAt, needs_you: updatedAt, working: begun ?? createdAt ?? updatedAt, planned: createdAt ?? updatedAt }[state] ?? null
}

// 여러 봇의 할 일을 한 업무로 묶는다. Orca에는 윗일을 적는 칸이 없어, 설명 첫 줄에 적은 「Parent: #번호」를 읽는다.
/** 봇 하나에게서 읽은 할 일. under는 적어 둔 윗일의 번호다. */
export type Own = Omit<Item, 'bot' | 'parent'> & { under: number | null }

const PARENT = /^\s*parent\s*[:：]\s*#?0*(\d{1,9})\b/i
const STATES: Readonly<Record<string, ItemState>> = { planned: 'planned', working: 'working', in_progress: 'working', waiting: 'waiting', needs_you: 'needs_you', done: 'done' }
export const itemsOf = (items: readonly RawItem[]): Own[] => items.flatMap((item): Own[] => {
  const state = STATES[item.status], under = PARENT.exec(item.description ?? '')?.[1]
  if (!state) return []
  const note = state === 'done' ? item.closeNote : state === 'waiting' ? item.wait?.text?.replace(HANDLES, '') : null
  return [{
    id: item.uid, number: item.number ?? null, title: mask(item.title), state, under: under ? Number(under) : null, jobs: [...new Set(jobsIn(item).flatMap((link) => [link.ref, link.latest].flatMap((id) => id || [])))],
    chat: item.chat?.id ?? null, goal: spoken(item.doneMeans, 240) || null, note: spoken(note, 240) || null, at: turnedAt(item, state), made: item.createdAt ?? null
  }]
})

/** 적어 둔 번호를 윗일로 잇는다. 번호는 컴퓨터마다 따로 매겨지므로 한 컴퓨터의 것끼리만 넣는다. 돌고 도는 것과 번호가 겹치는 것은 잇지 않는다. 맡은 봇이 바뀌어 두 봇에게서 읽힌 할 일은 앞에 넣은 것만 쓴다. */
export const linkItems = (bots: readonly { id: string; items: readonly Own[] }[]): Item[] => {
  const all = [...new Map(bots.flatMap(({ id, items }) => items.map((item) => [item.id, { ...item, bot: id }] as const)).toReversed()).values()].toReversed(), byNumber = Map.groupBy(all, (item) => item.number)
  const upOf = ({ under }: Own) => { const [up, ...more] = under === null ? [] : byNumber.get(under) ?? []; return more.length ? undefined : up }
  const loops = (item: Own, seen: readonly string[] = []): boolean => { const up = upOf(item); return !!up && (seen.includes(up.id) || up.id === item.id || loops(up, [...seen, item.id])) }
  return all.map((item) => { const { under: _under, ...rest } = item; return { ...rest, parent: loops(item) ? null : upOf(item)?.id ?? null } })
}

/** 제목 맨 앞에 적은 할 일의 번호. 「업무 12 …」, 「item #12 …」, 「699 …」를 읽는다. 개수나 GitHub의 번호와 헷갈릴 수 있어, 앞에 할 일을 뜻하는 말이 없으면 세 자리부터 보고 「#12」만 적은 것은 보지 않는다. 날짜, 시각, 버전, 「120개」처럼 다른 것이 붙은 수도 아니다. 「업무 12: …」처럼 뒤에 부호만 있으면 읽는다. */
const LEADING = /^\s*(?:(?:업무|항목|할\s?일|작업|(?:work\s?)?item|task)\s*(#\d{1,9}|\d{2,9})|(\d{3,9}))(?![\p{L}\p{N}%]|[./:~-]\p{N})/iu
/** 제목에 번호로 적힌 할 일. 끝난 일이거나 번호가 겹치면 어느 것인지 알 수 없어 비운다. 번호는 컴퓨터마다 따로 매겨진다. */
export const numbered = (items: readonly Item[]) => {
  const byNumber = Map.groupBy(items.filter((item) => item.number !== null && item.state !== 'done'), (item) => item.number)
  return (title: string | null | undefined): Item | null => { const found = LEADING.exec(title ?? ''), [item, other] = (found && byNumber.get(Number((found[1] ?? found[2])?.replace('#', '')))) || []; return item && !other ? item : null }
}

const QUIET = 40 // 움직임 없이 기다리는 할 일은 그룹마다 새것부터 이만큼만 보낸다
type Doing = Pick<Work, 'id' | 'kind' | 'dispatch' | 'about'>
/** 지금 도는 작업이나 대화가 있는 할 일인지. */
export const liveWith = (works: readonly Doing[]) => {
  const jobs = new Set(works.flatMap((work) => work.dispatch ?? [])), chats = new Set(works.filter((work) => work.kind === 'chat').map((work) => work.id)), named = new Set(works.flatMap((work) => work.about ?? []))
  return (item: Pick<Item, 'id' | 'jobs' | 'state' | 'chat'>): boolean => named.has(item.id) || item.jobs.some((job) => jobs.has(job)) || (item.state === 'working' && !!item.chat && chats.has(item.chat))
}
/** 한 그룹의 업무별 보기에 쓸 할 일. 나눠 맡은 업무는 다른 그룹의 봇이 맡은 것까지 함께, 나머지는 지금 하거나 기다리는 것만 고른다. */
export const itemsFor = (members: readonly string[], items: readonly Item[], works: readonly Doing[]): Item[] => {
  const byId = new Map(items.map((item) => [item.id, item])), rootOf = (item: Item): Item => { const up = item.parent ? byId.get(item.parent) : undefined; return up ? rootOf(up) : item }
  const trees = Map.groupBy(items, (item) => rootOf(item).id), isLive = liveWith(works)
  const shared = [...trees.values()].filter((tree) => tree.length > 1 && tree.some((item) => members.includes(item.bot)) && tree.some((item) => item.state !== 'done')).flat()
  const quiet = items.filter((item) => members.includes(item.bot) && (item.state === 'waiting' || item.state === 'working')).sort((a, b) => (b.at ?? 0) - (a.at ?? 0)).slice(0, QUIET)
  return [...new Set([...shared, ...items.filter(isLive), ...quiet])]
}
