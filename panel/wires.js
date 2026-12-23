import { tone } from './bots.js'

const PASS = 'var(--pass)' // 봇끼리 넘긴 것은 회색이다. 봇의 색은 지금 이어지는 일에만 쓴다.
const EVENT_Y = 8, HEAD_Y = 18, JOB_Y = 10 // 줄마다 첫 글줄의 가운데. panel.css의 줄 높이와 맞물린다.
const topOf = (box, node) => node.getBoundingClientRect().top - box.getBoundingClientRect().top

/** 줄 높이를 재서 좌표를 정한다. 봇의 줄은 첫 작업이 갈라진 때부터 「지금」까지 내려와, 왼쪽 묶음을 타고 그 봇의 작업 점들까지 간다. */
const measure = (box, layout) => {
  const yOf = (attr, dy) => new Map([...box.querySelectorAll(`[data-${attr}]`)].map((node) => [node.dataset[attr], topOf(box, node) + dy]))
  const rows = yOf('row', EVENT_Y), tips = yOf('tip', JOB_Y), heads = yOf('lane', HEAD_Y), line = box.querySelector('.now-line'), now = line ? topOf(box, line) + line.offsetHeight / 2 : 0
  const { rail } = layout, rowY = (id) => rows.get(layout.rowOf.get(id))
  const lanes = layout.lanes.map((lane) => {
    if (!lane.jobs.length) return { ...lane, route: () => `V${now}` }
    const { x, cable } = lane, y = now + lane.level, head = heads.get(lane.id), r = 7, q = 6
    const down = `V${y - r}Q${x} ${y} ${x - r} ${y}H${cable + r}Q${cable} ${y} ${cable} ${y + r}V${head - q}`, stub = `Q${cable} ${head} ${cable + q} ${head}H${rail}` // 모서리는 봇 얼굴 뒤에 놓인다
    const dots = lane.jobs.map((work) => ({ id: work.id, y: tips.get(work.id) })), started = [...new Set(lane.jobs.map((work) => rowY(work.id)).filter((top) => top != null))]
    return { ...lane, dots, started, head, down, stub, top: Math.min(now, ...started), last: dots.at(-1).y, route: (id) => `${down}${stub}V${dots.find((dot) => dot.id === id)?.y ?? dots.at(-1).y}` }
  })
  const alone = layout.alone.map((lane) => ({ ...lane, top: heads.get(lane.id), last: tips.get(lane.jobs.at(-1).id) }))
  const events = layout.events.filter((event) => event.pass).map((event) => {
    const to = lanes.find((lane) => lane.id === event.bot)
    return { ...event, y: rowY(event.id), from: layout.lane(event.pass.from).x, x: to.x, path: to.route(event.type === 'start' ? event.id : event.pass.job) }
  })
  return { lanes, alone, events, now, head: box.querySelector('.heads')?.offsetHeight ?? 0 }
}

const arrow = ({ type, y, from, x }) => {
  const side = Math.sign(x - from), tip = x - side * (type === 'start' ? 6 : 2.5), path = `M${from} ${y}H${tip - side * 4}`
  return `<g class="give ${type}" style="--tone:${PASS}"><path class="gap" d="${path}"/><path d="${path}"/><circle cx="${from}" cy="${y}" r="2.5"/><path class="tip" d="M${tip - side * 6} ${y - 4}L${tip} ${y}L${tip - side * 6} ${y + 4}Z"/></g>`
}
/** 한 줄에서 같은 봇으로 가는 화살표는 하나만 그린다. 먼 것부터 그려 가까운 화살촉이 위에 놓인다. */
const arrows = (events) => [...new Map(events.map((event) => [`${event.type} ${event.y} ${event.from} ${event.x}`, event])).values()].sort((a, b) => Math.abs(b.x - b.from) - Math.abs(a.x - a.from))

const layer = (svg, name) => {
  const found = svg.querySelector(`.${name}`)
  if (found) return found
  const made = document.createElementNS('http://www.w3.org/2000/svg', 'g')
  made.setAttribute('class', name)
  return svg.appendChild(made)
}
const draw = (svg, name, html) => { const group = layer(svg, name); if (group.dataset.drawn !== html) { group.innerHTML = html; group.dataset.drawn = html } }
/** 흐르는 줄무늬를 담는 그림. 줄무늬 가림막과 그 안의 그림은 함께 만들어 두고 내용만 바꾼다. 따로 다시 만들면 둘의 움직임이 어긋난다. */
const dashOf = (box) => {
  const host = box.querySelector('.flows')
  if (!host.firstChild) host.innerHTML = '<div class="mask"><div class="dash"><svg></svg></div></div>'
  return host.querySelector('svg')
}
const path = (name, color, d) => `<path class="${name}" style="--tone:${color}" d="${d}"/>`

/** 선을 다시 그리고, 넘긴 맥락마다 지나갈 길과 받은 봇의 색을 돌려준다. 한 줄에 모인 맥락은 그 줄의 이름으로도 찾을 수 있다. */
export const drawWires = (box, layout) => {
  const top = box.querySelector('.wires'), under = box.querySelector('.under')
  if (!top || !under || !box.offsetHeight) return new Map()
  const { lanes, alone, events, now, head } = measure(box, layout), busy = lanes.filter((lane) => lane.dots), dash = dashOf(box)
  draw(under, 'lanes', lanes.map(({ x }) => `<path d="M${x} ${head}V${now}"/>`).join(''))
  // 옅은 바탕 줄은 끝까지 이어지고, 그 위로 줄무늬가 시작점에서 지금 하는 일 쪽으로 흐른다.
  draw(under, 'base', [...busy.map((lane) => path('base', tone(lane.id), `M${lane.x} ${lane.top}${lane.route()}`)), ...alone.map((lane) => path('base', PASS, `M${layout.rail} ${lane.top}V${lane.last}`))].join(''))
  // 줄무늬는 아래와 왼쪽으로만 흐른다. 카드로 꺾여 들어가는 짧은 가로줄은 오른쪽으로 가므로 움직이지 않는 줄로 둔다.
  draw(under, 'stubs', busy.map((lane) => path('stub', tone(lane.id), `M${lane.cable} ${lane.head - 6}${lane.stub}`)).join(''))
  draw(dash, 'lines', busy.map((lane) => path('flow', tone(lane.id), `M${lane.x} ${lane.top}${lane.down}M${layout.rail} ${lane.head}V${lane.last}`)).join(''))
  // 혼자 일하는 봇은 카드 안에서 얼굴과 하는 일만 잇는다.
  draw(dash, 'solo', alone.map((lane) => path('flow', PASS, `M${layout.rail} ${lane.top}V${lane.last}`)).join(''))
  draw(top, 'gives', arrows(events).map(arrow).join(''))
  draw(top, 'starts', busy.flatMap((lane) => lane.started.map((y) => `<circle style="--tone:${tone(lane.id)}" cx="${lane.x}" cy="${y}" r="3.5"/>`)).join(''))
  layer(top, 'picked') // 강조한 길은 시작점 위에, 새로 넘어온 맥락의 점 아래에 놓인다
  const routes = events.map((event) => ({ row: layout.rowOf.get(event.id), id: event.pass.id, path: `M${event.from} ${event.y}H${event.x}${event.path}`, tone: tone(event.bot) }))
  const shared = layout.rows.map((row) => routes.filter((route) => route.row === row.id)).filter((list) => list.length > 1)
  return new Map([...routes.map((route) => [route.id, route]), ...shared.map((list) => [list.map((route) => route.id).join(' '), { path: list.map((route) => route.path).join(''), tone: list[0].tone }])])
}

/** 고른 맥락이 받는 봇의 지금까지 이어진 길을 진하게 하고 나머지를 흐리게 한다. */
export const point = (box, route) => {
  const svg = box.querySelector('.wires')
  if (!svg) return
  svg.classList.toggle('pointing', !!route)
  const html = route ? `<path class="route" style="--tone:${route.tone}" d="${route.path}"/>` : ''
  draw(svg, 'picked', html)
}

/** 새로 넘어온 맥락이 보낸 봇에서 받는 봇의 지금까지 내려간다. */
export const send = (box, fresh) => {
  const svg = box.querySelector('.wires')
  if (!svg || !fresh.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const now = svg.getCurrentTime()
  layer(svg, 'signals').innerHTML = fresh.map((route, i) => {
    const begin = `${now + i * 0.25}s`
    return `<circle r="6" style="--tone:${route.tone}" visibility="hidden"><set attributeName="visibility" to="visible" begin="${begin}" dur="1.8s"/><animateMotion path="${route.path}" begin="${begin}" dur="1.8s" calcMode="spline" keyTimes="0;1" keySplines=".4 0 .3 1"/></circle>`
  }).join('')
}
