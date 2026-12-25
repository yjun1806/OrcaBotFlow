import type { BotFlow, GroupFlow, Pass, Work } from '../src/types.ts'

/** 그룹의 봇과, 그 봇들이 맡긴 일을 하는 그룹 밖의 봇. */
export const everyone = ({ bots, outside }: Pick<GroupFlow, 'bots' | 'outside'>): readonly BotFlow[] => [...bots, ...outside]

/** 작업의 상태. 기다리거나 막히거나 사용 한도에 걸린 것은 지금 선까지 이어지는 막대로 그리지 않는다. */
const STILL = new Set(['wait', 'gone', 'blocked', 'limit'])
export const moving = (work: Work): boolean => !!work.doing && !STILL.has(work.doing.kind)
export const blocked = (work: Work): boolean => work.doing?.kind === 'blocked'
/** 사람이 답하거나 승인해야 이어지는 일. 같은 대화에서 봇이 따로 올린 질문이 있으면 그것으로 충분하다. */
export const stuckIn = ({ asks, work }: Pick<BotFlow, 'asks' | 'work'>): Work[] => { const asked = new Set(asks.map((ask) => ask.chat)); return work.filter((item) => blocked(item) && !asked.has(item.id)) }
/** 뒤에서 돌린 명령이나 맡긴 하위 작업의 결과, 일을 맡긴 봇의 답을 기다리는 일. 카드의 표시와 줄이 멈춘 모양이 된다. */
const HELD = new Set(['background', 'delegate', 'asks'])
export const held = (work: Work): boolean => !!work.doing && HELD.has(work.doing.kind)

const PASSES = 3 // 지난 일은 짧게, 마지막에 넘긴 것만
// 시각 자리, 카드에서 글이 시작하는 자리, 줄기가 없을 때 글이 시작하는 자리. 봇과 작업이 늘어도 변하지 않는다. panel.css의 --text, --gutter와 맞물린다.
const AXIS = 40, TEXT = 52, ALONE = 36
const RAIL = 18 // 카드 안의 줄은 글에서 이만큼 왼쪽이고, 얼굴의 가운데에서 내려온다
export const FACE = 20, EDGE = 3 // 얼굴의 크기, 얼굴의 가장자리에서 얼굴을 감싸는 테두리까지
const TIGHT = 32 // 칸이 이보다 좁으면 얼굴을 줄여 옆 봇의 테두리와 겹치지 않게 한다
// 줄 하나에 필요한 가장 좁은 칸, 넓은 화면에서 줄마다 둘 여유, 폭과 상관없이 둘 수 있는 줄의 수. 봇이 이보다 많으면 마지막 줄 하나에 나머지를 모은다.
const SLIM = 26, WIDE = 44, LANES = 11
const LEADS = 3 // 일을 많이 나눠 준 봇 가운데 언제나 줄을 갖는 수
const ROOMY = 8, CARDS = 10, ALONES = 3 // 일하는 봇이 이보다 많으면 카드를 한 줄로 접는다. 접은 카드를 늘어놓는 수와, 그중 혼자 일하는 봇의 몫
/** 줄을 따로 두지 않은 봇을 모은 줄의 이름. */
export const MORE = 'more'
export const TRUNK = 8 // 「지금」에서 모든 봇의 줄이 모여 카드로 내려가는 줄기의 자리
const MINUTE = 60_000
// 일이 시작된 줄이 이보다 많으면 묶는 시간을 한 단계씩 넓힌다. 처음에는 같은 분의 것만 묶는다.
const MOST = 6, SPANS = [1, 10, 30, 60, 180, 720].map((minutes) => minutes * MINUTE)

/** 「지금」 선 위의 지난 일 하나. told는 내가 한 말, start는 작업이 갈라져 나온 때, pass는 봇끼리 넘긴 맥락이다. */
export type Told = { type: 'told'; id: string; bot: string; chat: string; at: number; pass: null; exact: boolean; text: string; body: string | null; pictures: number }
type Start = { type: 'start'; id: string; bot: string; at: number; pass: Pass | null; title: string }
type Passed = { type: 'pass'; id: string; bot: string; at: number; pass: Pass }
export type Past = Told | Start | Passed
export type Row = { key: string; id: string; type: Past['type']; at: number; events: readonly [Past, ...Past[]] }
/** 「지금」 선 위에 그리는 봇의 세로줄. 얼굴의 가운데에서 내려온다. */
export type Lane = { id: string; bots: readonly string[]; x: number; jobs: readonly Work[] }
export type Solo = Pick<Lane, 'id' | 'jobs'>
/** 카드를 따로 두지 않은 봇. joined는 그래프에 이어진 봇이라 줄기에서 갈라져 나온다. */
export type Folded = Solo & { joined: boolean }
export type Layout = {
  events: readonly Past[]; rows: readonly Row[]; rowOf: ReadonlyMap<string, string>; lanes: readonly Lane[]; alone: readonly Solo[]
  folded: readonly Folded[]; outside: readonly Solo[]; compact: boolean
  col: number; face: number; text: number; rail: number; lane: (id: string) => Lane | undefined; width: number
}
// 대화는 시작 시각이 남지 않아 맨 뒤에 둔다.
const byStart = (a: { at: number | null }, b: { at: number | null }) => (a.at ?? Infinity) - (b.at ?? Infinity) || 0

/** 「지금」 선 위에 놓일 지난 일. 내가 봇에게 말한 때, 작업이 갈라져 나온 때, 봇끼리 맥락을 넘긴 때다. 그룹 밖에서 온 일은 화살표 없이 시작점만 둔다. */
const eventsOf = (group: GroupFlow): Past[] => {
  const known = new Set(group.bots.map((bot) => bot.id)), from = (item: Pass | null) => (item && known.has(item.from) ? item : null)
  const starts = group.bots.flatMap((bot) => bot.work.flatMap((work): Start[] => (moving(work) && work.at ? [{ type: 'start', id: work.id, bot: bot.id, at: work.at, pass: from(work.by), title: work.title }] : [])))
  const told = group.told.map((item): Told => ({ type: 'told', id: item.id, bot: item.bot, chat: item.chat, at: item.at, pass: null, exact: item.exact, text: item.text, body: item.body ?? null, pictures: item.pictures ?? 0 }))
  return [...told, ...starts, ...group.handoffs.filter(from).slice(-PASSES).map((item): Passed => ({ type: 'pass', id: item.id, bot: item.to, at: item.at, pass: item }))].sort(byStart)
}
/** 같은 때에 같은 봇이 보낸 것은 한 줄에 모은다. 선 하나가 받는 봇마다 갈라져, 줄 수가 일의 수만큼 늘지 않는다.
    내가 한 봇에게 이어서 한 말도, 그 사이에 다른 일이 없었으면 한 줄에 모은다. 내가 한 말의 앞뒤는 섞지 않는다. 섞으면 그 말로 시작된 일이 말보다 위에 놓인다. */
const gather = (events: readonly Past[], span: number) => events.reduce<readonly Row[]>((rows, event) => {
  const last = rows.at(-1), joins = event.type === 'told' && last?.type === 'told' && last.events[0].bot === event.bot, said = rows.findLast((row) => row.type === 'told')
  const key = joins ? last.key : event.type === 'told' ? event.id : `${event.type} ${Math.floor(event.at / span)} ${event.pass?.from ?? ''} ${said?.id ?? ''}`, found = rows.find((row) => row.key === key)
  return found ? rows.map((row) => (row === found ? { ...row, events: [...row.events, event] } : row)) : [...rows, { key, id: event.id, type: event.type, at: event.at, events: [event] }]
}, [])
/** 줄이 많으면 더 긴 시간을 한 줄로 묶는다. 몇 건을 묶었는지는 받은 봇의 시작점에 적힌다. */
const rowsOf = (events: readonly Past[]) => {
  const few = (rows: readonly Row[]) => rows.filter((row) => row.type === 'start').length <= MOST
  return SPANS.reduce<readonly Row[]>((rows, span) => (few(rows) ? rows : gather(events, span)), gather(events, MINUTE))
}

/** 그 봇(들)의 작업이 시작된 줄. 한 줄에서 여럿이 시작해도 시작점은 하나다. */
export const startsOf = (rows: readonly Row[], ...bots: readonly string[]): Row[] => rows.filter((row) => row.events.some((event) => event.type === 'start' && bots.includes(event.bot)))

export const widthOf = (word: string) => [...word].reduce((sum, char) => sum + (/[ᄀ-ᇿ⺀-힯豈-﫿＀-￯]/.test(char) ? 11.5 : 7), 0)

/** 그룹 안에서 일이나 맥락을 주고받은 봇. 나머지는 혼자 일하는 봇이라 그래프에 줄을 두지 않는다. */
const linkedIn = (group: GroupFlow) => {
  const known = new Set(group.bots.map((bot) => bot.id)), given = group.bots.flatMap((bot) => bot.work.flatMap((work) => (moving(work) && work.by && known.has(work.by.from) ? [bot.id, work.by.from] : [])))
  return new Set([...given, ...group.handoffs.filter((item) => known.has(item.from)).flatMap((item) => [item.from, item.to])])
}

/** 줄이 모자랄 때 줄을 가질 봇. 일을 많이 나눠 준 봇과 내가 말한 봇이 먼저고, 나머지 자리는 가장 최근에 일이나 맥락을 주고받은 봇의 것이다. 놓이는 순서는 사용자가 고른 순서 그대로다. */
const leading = (ids: readonly string[], events: readonly Past[], room: number): readonly string[] => {
  if (ids.length <= room) return ids
  const ranked = ids.map((id) => ({ id, lead: events.filter((event) => event.pass?.from === id || (event.type === 'told' && event.bot === id)).length, at: Math.max(0, ...events.filter((event) => event.bot === id || event.pass?.from === id).map((event) => event.at)) }))
  const leads = ranked.filter(({ lead }) => lead > 1).sort((a, b) => b.lead - a.lead || b.at - a.at).slice(0, LEADS), late = ranked.filter((item) => !leads.includes(item)).sort((a, b) => b.at - a.at).slice(0, room - 1 - leads.length)
  const kept = new Set([...leads, ...late].map(({ id }) => id))
  return ids.filter((id) => kept.has(id))
}

/** 봇마다 줄은 하나다. 폭에 들어가지 않는 봇은 마지막 줄 하나에 모은다. 위에서는 전체 폭을 고르게 나눠 갖고, 「지금」에서 한 줄기로 모였다가 카드마다 갈라진다. 순서는 사용자가 고른 순서다. */
export const layoutOf = (group: GroupFlow, width: number): Layout => {
  const linked = linkedIn(group), events = eventsOf(group).filter((event) => linked.has(event.bot)), works = new Map(group.bots.map((bot) => [bot.id, bot.work.filter(moving).sort(byStart)])), jobs = (id: string) => works.get(id) ?? []
  const seen = new Set(events.flatMap((event) => (event.pass ? [event.bot, event.pass.from] : [event.bot])))
  const ids = group.bots.map((bot) => bot.id).filter((id) => linked.has(id) && (seen.has(id) || jobs(id).length))
  const room = Math.min(Math.floor((width - AXIS) / SLIM), Math.max(LANES, Math.floor((width - AXIS) / WIDE))), own = leading(ids, events, Math.max(2, room)), others = ids.filter((id) => !own.includes(id))
  const col = (width - AXIS) / Math.max(1, own.length + (others.length ? 1 : 0)), face = col < TIGHT ? Math.max(8, Math.min(16, Math.floor(col - 12))) : FACE
  const lanes = [...own.map((id) => ({ id, bots: [id], jobs: jobs(id) })), ...(others.length ? [{ id: MORE, bots: others, jobs: others.flatMap(jobs) }] : [])].map((lane, i): Lane => ({ ...lane, x: AXIS + col * (i + 0.5) }))
  const rows = rowsOf(events), rowOf = new Map(rows.flatMap((row) => row.events.map((event) => [event.id, row.id])))
  const solo = (id: string): Solo => ({ id, jobs: jobs(id) }), free = group.bots.map((bot) => bot.id).filter((id) => !linked.has(id) && jobs(id).length).map(solo), text = ids.length ? TEXT : ALONE
  const cards = own.filter((id) => jobs(id).length).length, share = Math.max(ALONES, CARDS - cards), kept = free.length > share + 1 ? share : free.length // 하나만 남기고 접으면 줄이 줄지 않는다
  const folded = [...others.filter((id) => jobs(id).length).map((id) => ({ ...solo(id), joined: true })), ...free.slice(kept).map((item) => ({ ...item, joined: false }))], alone = free.slice(0, kept), outside = group.outside.map(({ id, work }): Solo => ({ id, jobs: work.filter(moving).sort(byStart) })).filter(({ jobs }) => jobs.length)
  return { width, events, rows, rowOf, lanes, alone, folded, outside, compact: cards + alone.length + folded.length + outside.length > ROOMY, col, face, text, rail: text - RAIL, lane: (id) => lanes.find((lane) => lane.bots.includes(id)) }
}
