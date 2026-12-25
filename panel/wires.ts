import type { GroupFlow } from '../src/types.ts'
import { draw, layer, type Shape } from './layer.ts'
import type { Lane, Layout, Past, Row, Solo } from './layout.ts'
import { EDGE, FACE, held, MORE, startsOf, TRUNK } from './layout.ts'
import { botKey, relatedTo } from './related.ts'
import { tone } from './tones.ts'

const PASS = 'var(--pass)' // 봇끼리 넘긴 것은 회색이다. 봇의 색은 지금 이어지는 일에만 쓴다.
const EVENT_Y = 8, HEAD_Y = 18, JOB_Y = 10 // 줄마다 첫 글줄의 가운데. panel.css의 줄 높이와 맞물린다.
const HEAD_TOP = 6, DASH = 14 // 그래프 머리의 위 여백과 줄무늬 한 마디의 길이. panel.css의 .heads, --dash와 맞물린다
const TURN = 7, BEND = 6 // 「지금」에서 줄기로 꺾이는 모서리와, 줄기에서 카드로 갈라지는 모서리의 반지름
/** 그룹의 그림 안에서 몇 px 아래에 있는지. 처음 나올 때 미끄러져 올라오는 중이어도 멈춰 설 자리를 잰다. */
const topOf = (box: Element, node: HTMLElement | null): number => (node && node !== box ? node.offsetTop + topOf(box, node.offsetParent instanceof HTMLElement ? node.offsetParent : null) : 0)

/** 켜서 보여 줄 길. 넘긴 맥락 하나는 보낸 봇에서 받는 봇의 지금까지, 내가 한 말은 그 말로 이어진 일 모두까지 간다. */
type Part = { path: string; tone: string }
export type Route = { id: string; parts: readonly Part[] }
type Dot = { id: string; y: number }
/** 일하는 봇의 줄. dots는 카드 안의 작업 점, live는 그 가운데 결과를 기다리지 않고 움직이는 마지막 것까지의 높이다. */
type Busy = Lane & { dots: Dot[]; started: { key: string; y: number; count: number }[]; head: number; last: number; live: number | null }
type Arrow = { event: Past; y: number; from: number; x: number; count: number; path: string }

/** 얼굴이 자리를 옮기는 동안에는 지금 보이는 자리에서 줄을 내린다. 그래서 봇이 들고 나면 줄도 얼굴과 함께 미끄러진다. */
const placed = (box: HTMLElement, layout: Layout): Layout => {
  const from = box.getBoundingClientRect().left, seen = new Map([...box.querySelectorAll<HTMLElement>('[data-head]')].map((node) => { const { left, width } = node.getBoundingClientRect(); return [node.dataset.head ?? '', Math.round((left - from + width / 2) * 10) / 10] as const }))
  const lanes = layout.lanes.map((lane) => ({ ...lane, x: seen.get(lane.id) ?? lane.x }))
  return { ...layout, lanes, lane: (id) => lanes.find((lane) => lane.bots.includes(id)) }
}
/** 세로줄에서 「지금」 선을 타고 왼쪽의 줄기로 들어가는 길. 어느 봇이든 같은 줄기로 모인다. */
const joinAt = (x: number, now: number) => `V${now - TURN}Q${x} ${now} ${x - TURN} ${now}`
const trunkAt = (now: number) => `H${TRUNK + TURN}Q${TRUNK} ${now} ${TRUNK} ${now + TURN}`
const branchAt = (head: number, rail: number) => `V${head - BEND}Q${TRUNK} ${head} ${TRUNK + BEND} ${head}H${rail}`
/** 얼굴을 네 변 모두 감싸는 테두리. 아래쪽 가운데에서 시작해 그리로 돌아오므로, 그대로 이으면 봇의 줄이 된다. */
const ringAt = (x: number, top: number, face: number) => {
  const r = face * 0.28 + EDGE, half = face / 2 + EDGE, [t, b, left, right] = [top - EDGE, top + face + EDGE, x - half, x + half] as const
  return `M${x} ${b}H${right - r}Q${right} ${b} ${right} ${b - r}V${t + r}Q${right} ${t} ${right - r} ${t}H${left + r}Q${left} ${t} ${left} ${t + r}V${b - r}Q${left} ${b} ${left + r} ${b}H${x}`
}
/** 줄 높이를 재서 좌표를 정한다. 봇의 줄은 첫 작업이 갈라진 때부터 「지금」까지 내려와, 한 줄기로 모였다가 그 봇의 카드로 갈라진다. */
const measure = (box: HTMLElement, layout: Layout) => {
  const yOf = (attr: string, dy: number) => new Map([...box.querySelectorAll<HTMLElement>(`[data-${attr}]`)].map((node) => [node.dataset[attr] ?? '', topOf(box, node) + dy]))
  const rows = yOf('row', EVENT_Y), tips = yOf('tip', JOB_Y), heads = yOf('lane', HEAD_Y), line = box.querySelector<HTMLElement>('.now-line'), now = line ? topOf(box, line) + line.offsetHeight / 2 : 0
  const { rail } = layout, rowY = (id: string) => rows.get(layout.rowOf.get(id) ?? '')
  const dotsOf = (jobs: Solo['jobs'], head: number) => {
    // 접힌 카드에는 작업이 없다. 줄은 얼굴의 테두리에서 끝난다.
    const end = head + FACE / 2 + EDGE, dots = jobs.map((work): Dot => ({ id: work.id, y: tips.get(work.id) ?? end })), moves = jobs.findLastIndex((work) => !held(work))
    return { dots, last: dots.at(-1)?.y ?? end, live: dots[moves]?.y ?? null }
  }
  const countIn = (row: Row, bots: readonly string[]) => row.events.filter((event) => event.type === 'start' && bots.includes(event.bot)).length
  const busy = layout.lanes.filter((lane) => lane.jobs.length).map((lane): Busy => {
    const head = heads.get(lane.id) ?? now, started = startsOf(layout.rows, ...lane.bots).flatMap((row) => { const y = rows.get(row.id); return y == null ? [] : [{ key: row.key, y, count: countIn(row, lane.bots) }] })
    // 여러 봇을 모은 줄은 나머지 봇의 줄까지만 간다. 그 아래에 펼친 봇은 줄기에서 저마다 갈라진다.
    return { ...lane, ...(lane.id === MORE ? { dots: [], last: head + FACE / 2 + EDGE, live: lane.jobs.some((work) => !held(work)) ? head + FACE / 2 + EDGE : null } : dotsOf(lane.jobs, head)), started, head }
  })
  // 위의 얼굴에서 내려오는 줄이 없는 카드. 혼자 일하는 봇, 그룹 밖의 봇, 나머지 줄 아래에 펼친 봇이다.
  const alone = [...[...layout.alone, ...layout.outside].map((lane) => ({ ...lane, joined: false })), ...layout.folded].flatMap(({ id, jobs, joined }) => { const head = heads.get(id); return head == null ? [] : [{ id, joined, head, ...dotsOf(jobs, head) }] })
  // 카드가 없는 봇에게 넘긴 맥락은 「지금」 선까지만 간다.
  const cardOf = (bot: string) => alone.find((item) => item.id === bot && item.joined) ?? busy.find((item) => item.bots.includes(bot))
  const pathTo = (bot: string, job: string | null) => {
    const lane = busy.find((item) => item.bots.includes(bot)), card = cardOf(bot)
    if (!lane || !card) return `V${now}`
    // 얼굴 위를 지나지 않게, 얼굴의 테두리에서 끊고 아래쪽 가운데에서 다시 잇는다.
    const y = card.dots.find((dot) => dot.id === job)?.y ?? card.last, end = card.head + FACE / 2 + EDGE
    return `${joinAt(lane.x, now)}${trunkAt(now)}${branchAt(card.head, rail - FACE / 2 - EDGE)}${y > end ? `M${rail} ${end}V${y}` : ''}`
  }
  const arrows = layout.events.flatMap((event): Arrow[] => {
    const y = rowY(event.id), from = event.pass && layout.lane(event.pass.from), to = layout.lane(event.bot), row = layout.rows.find((item) => item.id === layout.rowOf.get(event.id))
    return event.pass && y != null && from && to && row ? [{ event, y, from: from.x, x: to.x, count: countIn(row, to.bots), path: pathTo(event.bot, event.type === 'start' ? event.id : event.pass.job) }] : []
  })
  return { busy, alone, arrows, now, pathTo, cardOf, head: box.querySelector<HTMLElement>('.heads')?.offsetHeight ?? 0 }
}

const DOT = 3.5, COUNT = 7 // 시작점의 반지름. 여러 건이 모인 시작점은 숫자가 들어갈 만큼 크다
const arrow = ({ event: { type }, y, from, x, count }: Arrow) => {
  const side = Math.sign(x - from), tip = x - side * (type === 'start' ? (count > 1 ? COUNT : DOT) + 2.5 : 2.5), path = `M${from} ${y}H${tip - side * 4}`
  return `<g class="give ${type}" style="--tone:${PASS}"><path class="gap" d="${path}"/><path class="shaft" pathLength="1" d="${path}"/><circle cx="${from}" cy="${y}" r="2.5"/><path class="tip" d="M${tip - side * 6} ${y - 4}L${tip} ${y}L${tip - side * 6} ${y + 4}Z"/></g>`
}
/** 한 줄에서 같은 봇으로 가는 화살표는 하나만 그린다. 먼 것부터 그려 가까운 화살촉이 위에 놓인다. */
const distinct = (arrows: readonly Arrow[]) => [...new Map(arrows.filter((item) => item.from !== item.x).map((item) => [`${item.event.type} ${item.y} ${item.from} ${item.x}`, item])).values()].sort((a, b) => Math.abs(b.x - b.from) - Math.abs(a.x - a.from))

/** 작업이 시작된 점. 한 줄에 모인 일이 둘 이상이면 몇 건인지 적는다. */
const startDot = (color: string, x: number, y: number, count: number) => count > 1
  ? `<g class="many" style="--tone:${color}"><circle cx="${x}" cy="${y}" r="${COUNT}"/><text x="${x}" y="${y}">${count > 99 ? '99' : count}</text></g>`
  : `<g style="--tone:${color}"><circle cx="${x}" cy="${y}" r="${DOT}"/></g>`

/** 흐르는 줄무늬를 담는 그림. 줄무늬 가림막과 그 안의 그림은 함께 만들어 두고 내용만 바꾼다. 따로 다시 만들면 둘의 움직임이 어긋난다. */
const FLOW = '<div class="mask"><div class="dash"><svg></svg></div></div>'
const dashOf = (box: HTMLElement) => {
  const host = box.querySelector('.flows')
  if (host && !host.firstChild) host.innerHTML = FLOW
  return host?.querySelector<SVGSVGElement>('.dash > svg')
}
/** 머리는 스크롤해도 위에 붙어 있어 얼굴을 감싸는 테두리를 따로 그린다. 줄무늬는 아래의 봇 줄과 한 줄로 이어지도록 자리와 때를 맞춘다. */
const framesOf = (box: HTMLElement, head: number) => {
  const host = box.querySelector('.frames'), main = box.querySelectorAll('.flows > .mask, .flows .dash')
  if (host && !host.firstChild) {
    host.innerHTML = `<svg class="edges"></svg>${FLOW}`
    for (const [i, node] of host.querySelectorAll('.mask, .dash').entries()) { const [mine] = node.getAnimations(), [other] = main[i]?.getAnimations() ?? []; if (mine && other) mine.currentTime = other.currentTime }
  }
  const mask = host?.querySelector<HTMLElement>('.mask')
  mask?.style.setProperty('--phase', `${(box.offsetHeight - head) % DASH}px`)
  return { edges: host?.querySelector<SVGSVGElement>('.edges'), edgeDash: host?.querySelector<SVGSVGElement>('.dash > svg') }
}
/** 길이를 1로 두면, 긴 줄도 짧은 줄도 같은 시간에 그려지고 지워진다. */
const line = (key: string, name: string, color: string, d: string): Shape => ({ key, html: `<path class="${name}" style="--tone:${color}" pathLength="1" d="${d}"/>` })

/** 선을 다시 그리고, 넘긴 맥락마다 지나갈 길과 받은 봇의 색을 돌려준다. 한 줄에 모인 맥락은 그 줄의 이름으로도 찾을 수 있다. */
export const drawWires = (box: HTMLElement, plan: Layout, group: GroupFlow): Map<string, Route> => {
  const top = box.querySelector<SVGSVGElement>('.wires'), under = box.querySelector<SVGSVGElement>('.under'), dash = dashOf(box)
  if (!top || !under || !dash || !box.offsetHeight) return new Map()
  const layout = placed(box, plan), { busy, alone, arrows, now, pathTo, cardOf, head } = measure(box, layout), { rail } = layout, moves = busy.filter((lane) => lane.live != null), joined = alone.filter((lane) => lane.joined), { edges, edgeDash } = framesOf(box, head)
  draw(under, 'lanes', layout.lanes.filter((lane) => !lane.jobs.length).map(({ id, x }) => ({ key: id, html: `<path pathLength="1" d="M${x} ${head}V${now}"/>` })))
  // 봇의 줄은 「지금」까지 제 색으로 내려오고, 거기서 회색 줄기 하나로 모여 카드마다 다시 제 색으로 갈라진다. 봇이 늘어도 카드 옆의 줄은 하나다.
  const trunk = (lanes: readonly Busy[], cards: typeof alone) => (lanes.length ? [line('trunk', '', 'var(--trunk)', `M${Math.max(...lanes.map((lane) => lane.x)) - TURN} ${now}${trunkAt(now)}V${Math.max(...[...lanes, ...cards].map((lane) => lane.head)) - BEND}`)] : [])
  // 봇의 줄은 얼굴을 감싼 테두리에서 시작한다. 언제 일이 시작됐는지는 줄 위의 시작점이 알린다.
  const threads = busy.map((lane) => ({ lane, down: `M${lane.x} ${head}${joinAt(lane.x, now)}`, color: tone(lane.id) })), wrap = (top: number) => ringAt(rail, top - FACE / 2, FACE)
  const frames = (list: readonly Busy[], name: string) => list.map((lane) => line(lane.id, name, tone(lane.id), `${ringAt(lane.x, HEAD_TOP, layout.face)}V${head}`))
  if (edges && edgeDash) { draw(edges, 'base', frames(busy, '')); draw(edges, 'held', frames(busy.filter((lane) => lane.live == null), '')); draw(edgeDash, 'lines', frames(moves, 'flow')) }
  // 옅은 바탕 줄은 끝까지 이어지고, 그 위로 줄무늬가 시작점에서 지금 하는 일 쪽으로 흐른다.
  draw(under, 'base', [...trunk(busy, joined), ...threads.map(({ lane, down, color }) => line(lane.id, '', color, `${down}${wrap(lane.head)}V${lane.last}`)), ...alone.map((lane) => line(`alone ${lane.id}`, '', tone(lane.id), `${wrap(lane.head)}V${lane.last}`))])
  // 줄무늬는 아래와 왼쪽으로만 흐른다. 카드로 꺾여 들어가는 짧은 가로줄은 오른쪽으로 가므로 움직이지 않는 줄로 둔다.
  draw(under, 'stubs', [...busy, ...joined].map((lane) => line(lane.id, '', tone(lane.id), `M${TRUNK} ${lane.head - BEND}${branchAt(lane.head, rail - FACE / 2 - EDGE)}`)))
  // 결과를 기다리는 일은 흐르지 않는다. 하는 일이 모두 기다리는 중인 봇은 줄 전체가 멈춘 줄이다.
  draw(under, 'held', [...threads.map(({ lane, down, color }) => ({ lane, color, start: down + wrap(lane.head) })), ...alone.map((lane) => ({ lane, color: tone(lane.id), start: wrap(lane.head) }))]
    .filter(({ lane }) => lane.live !== lane.last).map(({ lane, color, start }) => line(lane.id, '', color, `${lane.live == null ? start : `M${rail} ${lane.live}`}V${lane.last}`)))
  draw(dash, 'lines', [...trunk(moves, joined.filter((lane) => lane.live != null)), ...threads.flatMap(({ lane, down, color }) => (lane.live == null ? [] : [line(lane.id, 'flow', color, `${down}${wrap(lane.head)}V${lane.live}`)]))])
  // 혼자 일하는 봇은 카드 안에서 얼굴과 하는 일만 잇는다.
  draw(dash, 'solo', alone.flatMap((lane) => (lane.live == null ? [] : [line(lane.id, 'flow', tone(lane.id), `${wrap(lane.head)}V${lane.live}`)])))
  draw(top, 'gives', distinct(arrows).map((item) => ({ key: item.event.id, html: arrow(item) })))
  draw(top, 'starts', busy.flatMap((lane) => lane.started.map(({ key, y, count }) => ({ key: `${lane.id} ${key} ${count > 1}`, html: startDot(tone(lane.id), lane.x, y, count) }))))
  layer(top, 'picked')
  const routes = arrows.map(({ event, y, from, x, path }) => ({ row: layout.rowOf.get(event.id), id: event.pass?.id ?? '', parts: [{ path: `M${from} ${y}H${x}${path}`, tone: tone(event.bot) }] }))
  const shared = layout.rows.map((row) => routes.filter((route) => route.row === row.id)).flatMap((list): Route[] => (list.length > 1 ? [{ id: list.map((route) => route.id).join(' '), parts: list.flatMap((route) => route.parts) }] : []))
  // 내가 한 말에서 그 봇이 직접 하는 일까지, 그리고 그 봇이 넘긴 일을 하는 봇들까지.
  const told = layout.events.flatMap((event): Route[] => {
    const node = event.type === 'told' ? box.querySelector<HTMLElement>(`[data-told~="${CSS.escape(event.id)}"]`) : null, from = layout.lane(event.bot), found = node && relatedTo(group, event.id)
    if (!node || !from || !found) return []
    const start = `M${from.x} ${topOf(box, node) + node.offsetHeight}`, lane = cardOf(event.bot), given = arrows.filter((item) => item.event.type === 'start' && found.handed.includes(item.event.id))
    const own = lane?.dots.filter((dot) => found.own.includes(dot.id)).at(-1), turns = given.filter((item) => item.event.pass?.from === event.bot).map((item) => item.y)
    const down = lane && own ? pathTo(event.bot, own.id) : `V${turns.length ? Math.max(...turns) : now}`
    return [{ id: event.id, parts: [{ path: start + down, tone: lane && own ? tone(event.bot) : 'var(--mine)' }, ...given.map(({ event: { bot }, y, from: x, x: to, path }) => ({ path: `M${x} ${y}H${to}${path}`, tone: tone(bot) }))] }]
  })
  // 얼굴을 누르면 그 봇의 줄과, 그 봇이 받은 일과 넘긴 일이 켜진다.
  const own = layout.lanes.filter(({ id }) => id !== MORE).flatMap(({ id }): Route[] => {
    const lane = busy.find((item) => item.id === id), got = arrows.filter((item) => item.event.bot === id), gave = arrows.filter((item) => item.event.type === 'start' && item.event.pass?.from === id)
    const parts = [...(lane ? [{ path: `M${lane.x} ${head}${pathTo(id, null)}`, tone: tone(id) }] : []), ...got.map(({ y, from, x }) => ({ path: `M${from} ${y}H${x}`, tone: tone(id) })), ...gave.map(({ event: { bot }, y, from, x, path }) => ({ path: `M${from} ${y}H${x}${path}`, tone: tone(bot) }))]
    return parts.length ? [{ id: botKey(id), parts }] : []
  })
  return new Map([...routes, ...shared, ...told, ...own].map((route) => [route.id, route]))
}

/** 고른 맥락이 받는 봇의 지금까지 이어진 길을 진하게 하고 나머지를 흐리게 한다. */
export const point = (box: Element, route: Route | null): void => {
  const svg = box.querySelector<SVGSVGElement>('.wires')
  if (!svg) return
  svg.classList.toggle('pointing', !!route)
  draw(svg, 'picked', route?.parts.map((part, i) => line(`${route.id} ${i}`, 'route', part.tone, part.path)) ?? [])
}

/** 새로 넘어온 맥락이 보낸 봇에서 받는 봇의 지금까지 내려간다. */
export const send = (box: Element, fresh: readonly Route[]): void => {
  const svg = box.querySelector<SVGSVGElement>('.wires')
  if (!svg || !fresh.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const now = svg.getCurrentTime()
  layer(svg, 'signals').innerHTML = fresh.map((route, i) => {
    const begin = `${now + i * 0.25}s`
    return `<circle r="6" style="--tone:${route.parts[0]?.tone}" visibility="hidden"><set attributeName="visibility" to="visible" begin="${begin}" dur="1.8s"/><animateMotion path="${route.parts[0]?.path}" begin="${begin}" dur="1.8s" calcMode="spline" keyTimes="0;1" keySplines=".4 0 .3 1"/></circle>`
  }).join('')
}
