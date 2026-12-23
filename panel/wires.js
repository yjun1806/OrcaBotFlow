import { tone } from './bots.js'

const EVENT_Y = 9, HEAD_Y = 20, JOB_Y = 12 // 줄마다 첫 글줄의 가운데
const topOf = (box, node) => node.getBoundingClientRect().top - box.getBoundingClientRect().top

/** 줄 높이를 재서 좌표를 정한다. 봇의 줄은 첫 작업이 갈라진 때부터 「지금」까지 내려와, 왼쪽 묶음을 타고 그 봇의 작업 점들까지 간다. */
const measure = (box, layout) => {
  const yOf = (attr, dy) => new Map([...box.querySelectorAll(`[data-${attr}]`)].map((node) => [node.dataset[attr], topOf(box, node) + dy]))
  const rows = yOf('row', EVENT_Y), tips = yOf('tip', JOB_Y), heads = yOf('lane', HEAD_Y), line = box.querySelector('.now-line'), now = line ? topOf(box, line) + line.offsetHeight / 2 : 0
  const { rail } = layout
  const lanes = layout.lanes.map((lane) => {
    if (!lane.jobs.length) return { ...lane, route: () => `V${now}` }
    const { x, cable } = lane, y = now + lane.level, head = heads.get(lane.id), r = 7, q = 6
    const down = `V${y - r}Q${x} ${y} ${x - r} ${y}H${cable + r}Q${cable} ${y} ${cable} ${y + r}V${head - q}Q${cable} ${head} ${cable + q} ${head}H${rail}` // 모서리는 봇 얼굴 뒤에 놓인다
    const dots = lane.jobs.map((work) => ({ id: work.id, y: tips.get(work.id) })), started = lane.jobs.map((work) => rows.get(work.id)).filter((top) => top != null)
    return { ...lane, dots, started, top: Math.min(now, ...started), route: (id) => `${down}V${dots.find((dot) => dot.id === id)?.y ?? dots.at(-1).y}` }
  })
  const alone = layout.alone.map((lane) => ({ ...lane, top: heads.get(lane.id), dots: lane.jobs.map((work) => ({ y: tips.get(work.id) })) }))
  const events = layout.events.filter((event) => event.pass).map((event) => {
    const to = lanes.find((lane) => lane.id === event.bot)
    return { ...event, y: rows.get(event.id), from: layout.lane(event.pass.from).x, x: to.x, path: to.route(event.type === 'start' ? event.id : event.pass.job) }
  })
  return { lanes, alone, events, now, head: box.querySelector('.heads')?.offsetHeight ?? 0 }
}

const arrow = ({ type, pass, y, from, x }) => {
  const side = Math.sign(x - from), tip = x - side * (type === 'start' ? 6 : 2.5), path = `M${from} ${y}H${tip - side * 4}`
  return `<g class="give ${type}" style="--tone:${tone(pass.from)}"><path class="gap" d="${path}"/><path d="${path}"/><circle cx="${from}" cy="${y}" r="2.5"/><path class="tip" d="M${tip - side * 6} ${y - 4}L${tip} ${y}L${tip - side * 6} ${y + 4}Z"/></g>`
}

const layer = (svg, name) => {
  const found = svg.querySelector(`.${name}`)
  if (found) return found
  const made = document.createElementNS('http://www.w3.org/2000/svg', 'g')
  made.setAttribute('class', name)
  return svg.appendChild(made)
}

/** 선을 다시 그리고, 넘긴 맥락마다 지나갈 길과 보낸 봇의 색을 돌려준다. */
export const drawWires = (box, layout) => {
  const svg = box.querySelector('.wires')
  if (!svg || !box.offsetHeight) return new Map()
  const { lanes, alone, events, now, head } = measure(box, layout), busy = lanes.filter((lane) => lane.dots)
  const draw = (name, html) => { const group = layer(svg, name); if (group.dataset.drawn !== html) { group.innerHTML = html; group.dataset.drawn = html } }
  draw('lanes', lanes.map(({ x }) => `<path d="M${x} ${head}V${now}"/>`).join(''))
  // 옅은 바탕 줄 위로 줄무늬가 시작점에서 지금 하는 일 쪽으로 흐른다.
  draw('lines', busy.map((lane) => ['base', 'flow'].map((name) => `<path class="${name}" style="--tone:${tone(lane.id)}" d="M${lane.x} ${lane.top}${lane.route()}"/>`).join('')).join(''))
  // 혼자 일하는 봇은 카드 안에서 얼굴과 하는 일만 잇는다.
  draw('solo', alone.map((lane) => ['base', 'flow'].map((name) => `<path class="${name}" style="--tone:var(--tone-other)" d="M${layout.rail} ${lane.top}V${lane.dots.at(-1).y}"/>`).join('')).join(''))
  draw('gives', events.map(arrow).join(''))
  draw('starts', busy.flatMap((lane) => lane.started.map((y) => `<circle style="--tone:${tone(lane.id)}" cx="${lane.x}" cy="${y}" r="3.5"/>`)).join(''))
  layer(svg, 'picked') // 강조한 줄이 지금 하는 일의 점을 덮지 않게 먼저 만든다
  draw('ends', [...busy, ...alone].flatMap((lane) => lane.dots.map(({ y }) => `<circle class="halo" cx="${layout.rail}" cy="${y}" r="4"/><circle class="run" cx="${layout.rail}" cy="${y}" r="4"/>`)).join(''))
  return new Map(events.map((event) => [event.pass.id, { path: `M${event.from} ${event.y}H${event.x}${event.path}`, tone: tone(event.pass.from) }]))
}

/** 고른 맥락 하나가 받는 봇의 지금까지 이어진 길을 진하게 하고 나머지를 흐리게 한다. */
export const point = (box, route) => {
  const svg = box.querySelector('.wires')
  if (!svg) return
  svg.classList.toggle('pointing', !!route)
  layer(svg, 'picked').innerHTML = route ? `<path class="route" style="--tone:${route.tone}" d="${route.path}"/>` : ''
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
