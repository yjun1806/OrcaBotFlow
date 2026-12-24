import type { GroupFlow, Pass, Work } from '../src/types.ts'

/** 작업의 상태. 기다리거나 막힌 것은 지금 선까지 이어지는 막대로 그리지 않는다. */
const STILL = new Set(['wait', 'gone', 'blocked'])
export const moving = (work: Work): boolean => !!work.doing && !STILL.has(work.doing.kind)
export const blocked = (work: Work): boolean => work.doing?.kind === 'blocked'

const PASSES = 3 // 지난 일은 짧게, 마지막에 넘긴 것만
// 시각 자리, 카드 안에서 봇 얼굴과 작업 점이 놓이는 줄, 글이 시작하는 자리. 작업이 늘어도 변하지 않는다.
// 줄은 글에서 14px 왼쪽이다. 20px 얼굴의 가운데가 줄에 놓이고 얼굴과 글 사이가 4px이 된다. panel.css의 --text, --gutter와 맞물린다.
const AXIS = 40, RAIL = 54, TEXT = 68
const CABLE = 28, PITCH = 4 // 「지금」 아래에서 봇 줄이 모이는 묶음의 가장 넓은 폭과 줄 사이. 좁게 붙여 한 다발로 보이게 한다.
const FIRST = 9, CLEAR = 3 // 「지금」 선에서 첫 줄이 꺾이는 자리까지, 마지막 줄과 첫 카드 사이
const MINUTE = 60_000

/** 「지금」 선 위의 지난 일 하나. told는 내가 한 말, start는 작업이 갈라져 나온 때, pass는 봇끼리 넘긴 맥락이다. */
export type Told = { type: 'told'; id: string; bot: string; chat: string; at: number; pass: null; exact: boolean; text: string; body: string | null; pictures: number }
type Start = { type: 'start'; id: string; bot: string; at: number; pass: Pass | null }
type Passed = { type: 'pass'; id: string; bot: string; at: number; pass: Pass }
export type Past = Told | Start | Passed
export type Row = { key: string; id: string; type: Past['type']; at: number; events: readonly [Past, ...Past[]] }
/** 봇의 세로줄. x는 위쪽 그래프, cable은 왼쪽 묶음에서의 자리이고, level은 「지금」 선에서 꺾이는 자리까지의 거리다. */
export type Lane = { id: string; x: number; jobs: readonly Work[]; cable: number; level: number }
export type Solo = Pick<Lane, 'id' | 'jobs'>
export type Layout = {
  events: readonly Past[]; rows: readonly Row[]; rowOf: ReadonlyMap<string, string>; lanes: readonly Lane[]; alone: readonly Solo[]
  col: number; text: number; rail: number; named: boolean; turn: number; lane: (id: string) => Lane | undefined; width: number
}
// 대화는 시작 시각이 남지 않아 맨 뒤에 둔다.
const byStart = (a: { at: number | null }, b: { at: number | null }) => (a.at ?? Infinity) - (b.at ?? Infinity) || 0

/** 「지금」 선 위에 놓일 지난 일. 내가 봇에게 말한 때, 작업이 갈라져 나온 때, 봇끼리 맥락을 넘긴 때다. 그룹 밖에서 온 일은 화살표 없이 시작점만 둔다. */
const eventsOf = (group: GroupFlow): Past[] => {
  const known = new Set(group.bots.map((bot) => bot.id)), from = (item: Pass | null) => (item && known.has(item.from) ? item : null)
  const starts = group.bots.flatMap((bot) => bot.work.flatMap((work): Start[] => (moving(work) && work.at ? [{ type: 'start', id: work.id, bot: bot.id, at: work.at, pass: from(work.by) }] : [])))
  const told = group.told.map((item): Told => ({ type: 'told', id: item.id, bot: item.bot, chat: item.chat, at: item.at, pass: null, exact: item.exact, text: item.text, body: item.body ?? null, pictures: item.pictures ?? 0 }))
  return [...told, ...starts, ...group.handoffs.filter(from).slice(-PASSES).map((item): Passed => ({ type: 'pass', id: item.id, bot: item.to, at: item.at, pass: item }))].sort(byStart)
}
/** 같은 분에 같은 봇이 보낸 것은 한 줄에 모은다. 선 하나가 받는 봇마다 갈라져, 줄 수가 일의 수만큼 늘지 않는다.
    내가 한 봇에게 이어서 한 말도, 그 사이에 다른 일이 없었으면 한 줄에 모은다. */
const rowsOf = (events: readonly Past[]) => events.reduce<readonly Row[]>((rows, event) => {
  const last = rows.at(-1), joins = event.type === 'told' && last?.type === 'told' && last.events[0].bot === event.bot
  const key = joins ? last.key : event.type === 'told' ? event.id : `${event.type} ${Math.floor(event.at / MINUTE)} ${event.pass?.from ?? ''}`, found = rows.find((row) => row.key === key)
  return found ? rows.map((row) => (row === found ? { ...row, events: [...row.events, event] } : row)) : [...rows, { key, id: event.id, type: event.type, at: event.at, events: [event] }]
}, [])

/** 그 봇의 작업이 시작된 줄. 한 줄에서 여럿이 시작해도 시작점은 하나다. */
export const startsOf = (rows: readonly Row[], bot: string): Row[] => rows.filter((row) => row.events.some((event) => event.type === 'start' && event.bot === bot))

export const widthOf = (word: string) => [...word].reduce((sum, char) => sum + (/[ᄀ-ᇿ⺀-힯豈-﫿＀-￯]/.test(char) ? 11.5 : 7), 0)

/** 그룹 안에서 일이나 맥락을 주고받은 봇. 나머지는 혼자 일하는 봇이라 그래프에 줄을 두지 않는다. */
const linkedIn = (group: GroupFlow) => {
  const known = new Set(group.bots.map((bot) => bot.id)), given = group.bots.flatMap((bot) => bot.work.flatMap((work) => (moving(work) && work.by && known.has(work.by.from) ? [bot.id, work.by.from] : [])))
  return new Set([...given, ...group.handoffs.filter((item) => known.has(item.from)).flatMap((item) => [item.from, item.to])])
}

/** 봇마다 줄은 하나다. 위에서는 전체 폭을 고르게 나눠 갖고, 「지금」 아래에서는 왼쪽 묶음으로 모인다. 순서는 사용자가 고른 순서다. */
export const layoutOf = (group: GroupFlow, width: number, nameOf: (id: string) => string): Layout => {
  const linked = linkedIn(group), events = eventsOf(group).filter((event) => linked.has(event.bot)), held = new Map(group.bots.map((bot) => [bot.id, bot.work.filter(moving).sort(byStart)])), jobs = (id: string) => held.get(id) ?? []
  const seen = new Set(events.flatMap((event) => (event.pass ? [event.bot, event.pass.from] : [event.bot])))
  const ids = group.bots.map((bot) => bot.id).filter((id) => linked.has(id) && (seen.has(id) || jobs(id).length))
  const busy = ids.filter((id) => jobs(id).length), col = (width - AXIS) / Math.max(1, ids.length), pitch = Math.min(PITCH, CABLE / Math.max(1, busy.length - 1))
  const lanes = ids.map((id, i) => ({ id, x: AXIS + col * (i + 0.5), jobs: jobs(id), cable: 2 + busy.indexOf(id) * pitch, level: FIRST + busy.indexOf(id) * pitch }))
  const rows = rowsOf(events), rowOf = new Map(rows.flatMap((row) => row.events.map((event) => [event.id, row.id])))
  const alone = group.bots.filter((bot) => !linked.has(bot.id) && jobs(bot.id).length).map(({ id }) => ({ id, jobs: jobs(id) })), text = ids.length ? TEXT : TEXT - AXIS + 4
  // 그래프의 머리에는 모든 이름이 한 줄에 들어갈 때만 이름을 적는다. 아니면 얼굴만 두고, 이름은 아래 카드에서 읽는다.
  const named = ids.length > 0 && ids.every((id) => widthOf(nameOf(id)) <= col - 6)
  return { width, events, rows, rowOf, lanes, alone, col, text, rail: text - TEXT + RAIL, named, turn: busy.length ? CLEAR + (busy.length - 1) * pitch : 0, lane: (id) => lanes.find((lane) => lane.id === id) }
}
