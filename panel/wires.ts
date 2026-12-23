import { tone } from './bots.ts'
import type { Lane, Layout, Past, Solo } from './layout.ts'

const PASS = 'var(--pass)' // 봇끼리 넘긴 것은 회색이다. 봇의 색은 지금 이어지는 일에만 쓴다.
const EVENT_Y = 8, HEAD_Y = 18, JOB_Y = 10 // 줄마다 첫 글줄의 가운데. panel.css의 줄 높이와 맞물린다.
const topOf = (box: Element, node: Element) => node.getBoundingClientRect().top - box.getBoundingClientRect().top

/** 넘긴 맥락 하나가 보낸 봇에서 받는 봇의 지금까지 지나갈 길. */
export type Route = { id: string; path: string; tone: string }
type Busy = Lane & { dots: { id: string; y: number }[]; started: number[]; head: number; down: string; stub: string; top: number; last: number }
type Arrow = { event: Past; y: number; from: number; x: number; path: string }

/** 줄 높이를 재서 좌표를 정한다. 봇의 줄은 첫 작업이 갈라진 때부터 「지금」까지 내려와, 왼쪽 묶음을 타고 그 봇의 작업 점들까지 간다. */
const measure = (box: HTMLElement, layout: Layout) => {
  const yOf = (attr: string, dy: number) => new Map([...box.querySelectorAll<HTMLElement>(`[data-${attr}]`)].map((node) => [node.dataset[attr] ?? '', topOf(box, node) + dy]))
  const rows = yOf('row', EVENT_Y), tips = yOf('tip', JOB_Y), heads = yOf('lane', HEAD_Y), line = box.querySelector<HTMLElement>('.now-line'), now = line ? topOf(box, line) + line.offsetHeight / 2 : 0
  const { rail } = layout, rowY = (id: string) => rows.get(layout.rowOf.get(id) ?? '')
  const busy = layout.lanes.filter((lane) => lane.jobs.length).map((lane): Busy => {
    const { x, cable } = lane, y = now + lane.level, head = heads.get(lane.id) ?? now, r = 7, q = 6
    const down = `V${y - r}Q${x} ${y} ${x - r} ${y}H${cable + r}Q${cable} ${y} ${cable} ${y + r}V${head - q}`, stub = `Q${cable} ${head} ${cable + q} ${head}H${rail}` // 모서리는 봇 얼굴 뒤에 놓인다
    const dots = lane.jobs.map((work) => ({ id: work.id, y: tips.get(work.id) ?? head })), started = [...new Set(lane.jobs.flatMap((work) => rowY(work.id) ?? []))]
    return { ...lane, dots, started, head, down, stub, top: Math.min(now, ...started), last: dots.at(-1)?.y ?? head }
  })
  // 카드가 없는 봇에게 넘긴 맥락은 「지금」 선까지만 간다.
  const pathTo = (bot: string, job: string | null) => {
    const lane = busy.find((item) => item.id === bot)
    return lane ? `${lane.down}${lane.stub}V${lane.dots.find((dot) => dot.id === job)?.y ?? lane.last}` : `V${now}`
  }
  const alone = layout.alone.map((lane: Solo) => ({ top: heads.get(lane.id) ?? 0, last: tips.get(lane.jobs.at(-1)?.id ?? '') ?? 0 }))
  const arrows = layout.events.flatMap((event): Arrow[] => {
    const y = rowY(event.id), from = event.pass && layout.lane(event.pass.from), to = layout.lane(event.bot)
    return event.pass && y != null && from && to ? [{ event, y, from: from.x, x: to.x, path: pathTo(event.bot, event.type === 'start' ? event.id : event.pass.job) }] : []
  })
  return { busy, alone, arrows, now, head: box.querySelector<HTMLElement>('.heads')?.offsetHeight ?? 0 }
}

const arrow = ({ event: { type }, y, from, x }: Arrow) => {
  const side = Math.sign(x - from), tip = x - side * (type === 'start' ? 6 : 2.5), path = `M${from} ${y}H${tip - side * 4}`
  return `<g class="give ${type}" style="--tone:${PASS}"><path class="gap" d="${path}"/><path d="${path}"/><circle cx="${from}" cy="${y}" r="2.5"/><path class="tip" d="M${tip - side * 6} ${y - 4}L${tip} ${y}L${tip - side * 6} ${y + 4}Z"/></g>`
}
/** 한 줄에서 같은 봇으로 가는 화살표는 하나만 그린다. 먼 것부터 그려 가까운 화살촉이 위에 놓인다. */
const distinct = (arrows: readonly Arrow[]) => [...new Map(arrows.map((item) => [`${item.event.type} ${item.y} ${item.from} ${item.x}`, item])).values()].sort((a, b) => Math.abs(b.x - b.from) - Math.abs(a.x - a.from))

const layer = (svg: SVGSVGElement, name: string): SVGGElement => {
  const found = svg.querySelector<SVGGElement>(`.${name}`)
  if (found) return found
  const made = document.createElementNS('http://www.w3.org/2000/svg', 'g')
  made.setAttribute('class', name)
  return svg.appendChild(made)
}
const draw = (svg: SVGSVGElement, name: string, html: string) => { const group = layer(svg, name); if (group.dataset.drawn !== html) { group.innerHTML = html; group.dataset.drawn = html } }
/** 흐르는 줄무늬를 담는 그림. 줄무늬 가림막과 그 안의 그림은 함께 만들어 두고 내용만 바꾼다. 따로 다시 만들면 둘의 움직임이 어긋난다. */
const dashOf = (box: HTMLElement) => {
  const host = box.querySelector('.flows')
  if (host && !host.firstChild) host.innerHTML = '<div class="mask"><div class="dash"><svg></svg></div></div>'
  return host?.querySelector('svg')
}
const line = (name: string, color: string, d: string) => `<path class="${name}" style="--tone:${color}" d="${d}"/>`

/** 선을 다시 그리고, 넘긴 맥락마다 지나갈 길과 받은 봇의 색을 돌려준다. 한 줄에 모인 맥락은 그 줄의 이름으로도 찾을 수 있다. */
export const drawWires = (box: HTMLElement, layout: Layout): Map<string, Route> => {
  const top = box.querySelector<SVGSVGElement>('.wires'), under = box.querySelector<SVGSVGElement>('.under'), dash = dashOf(box)
  if (!top || !under || !dash || !box.offsetHeight) return new Map()
  const { busy, alone, arrows, now, head } = measure(box, layout), { rail } = layout
  draw(under, 'lanes', layout.lanes.map(({ x }) => `<path d="M${x} ${head}V${now}"/>`).join(''))
  // 옅은 바탕 줄은 끝까지 이어지고, 그 위로 줄무늬가 시작점에서 지금 하는 일 쪽으로 흐른다.
  draw(under, 'base', [...busy.map((lane) => line('base', tone(lane.id), `M${lane.x} ${lane.top}${lane.down}${lane.stub}V${lane.last}`)), ...alone.map((lane) => line('base', PASS, `M${rail} ${lane.top}V${lane.last}`))].join(''))
  // 줄무늬는 아래와 왼쪽으로만 흐른다. 카드로 꺾여 들어가는 짧은 가로줄은 오른쪽으로 가므로 움직이지 않는 줄로 둔다.
  draw(under, 'stubs', busy.map((lane) => line('stub', tone(lane.id), `M${lane.cable} ${lane.head - 6}${lane.stub}`)).join(''))
  draw(dash, 'lines', busy.map((lane) => line('flow', tone(lane.id), `M${lane.x} ${lane.top}${lane.down}M${rail} ${lane.head}V${lane.last}`)).join(''))
  // 혼자 일하는 봇은 카드 안에서 얼굴과 하는 일만 잇는다.
  draw(dash, 'solo', alone.map((lane) => line('flow', PASS, `M${rail} ${lane.top}V${lane.last}`)).join(''))
  draw(top, 'gives', distinct(arrows).map(arrow).join(''))
  draw(top, 'starts', busy.flatMap((lane) => lane.started.map((y) => `<circle style="--tone:${tone(lane.id)}" cx="${lane.x}" cy="${y}" r="3.5"/>`)).join(''))
  layer(top, 'picked')
  const routes = arrows.map(({ event, y, from, x, path }) => ({ row: layout.rowOf.get(event.id), id: event.pass?.id ?? '', path: `M${from} ${y}H${x}${path}`, tone: tone(event.bot) }))
  const shared = layout.rows.map((row) => routes.filter((route) => route.row === row.id)).flatMap((list): Route[] => (list[1] && list[0] ? [{ id: list.map((route) => route.id).join(' '), path: list.map((route) => route.path).join(''), tone: list[0].tone }] : []))
  return new Map([...routes, ...shared].map((route) => [route.id, route]))
}

/** 고른 맥락이 받는 봇의 지금까지 이어진 길을 진하게 하고 나머지를 흐리게 한다. */
export const point = (box: Element, route: Route | null): void => {
  const svg = box.querySelector<SVGSVGElement>('.wires')
  if (!svg) return
  svg.classList.toggle('pointing', !!route)
  const html = route ? `<path class="route" style="--tone:${route.tone}" d="${route.path}"/>` : ''
  draw(svg, 'picked', html)
}

/** 새로 넘어온 맥락이 보낸 봇에서 받는 봇의 지금까지 내려간다. */
export const send = (box: Element, fresh: readonly Route[]): void => {
  const svg = box.querySelector<SVGSVGElement>('.wires')
  if (!svg || !fresh.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const now = svg.getCurrentTime()
  layer(svg, 'signals').innerHTML = fresh.map((route, i) => {
    const begin = `${now + i * 0.25}s`
    return `<circle r="6" style="--tone:${route.tone}" visibility="hidden"><set attributeName="visibility" to="visible" begin="${begin}" dur="1.8s"/><animateMotion path="${route.path}" begin="${begin}" dur="1.8s" calcMode="spline" keyTimes="0;1" keySplines=".4 0 .3 1"/></circle>`
  }).join('')
}
