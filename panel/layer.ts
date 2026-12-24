// 선을 이름으로 맞춰 달라진 것만 고친다. 통째로 다시 만들면 새 선이 그려지고 끝난 선이 지워지는 움직임이 매번 처음부터 돈다.
const NS = 'http://www.w3.org/2000/svg'
const calm = matchMedia('(prefers-reduced-motion: reduce)')

/** 그림 하나. key가 같으면 같은 것으로 보고 속성만 고친다. */
export type Shape = { key: string; html: string }
type Drawn = ReadonlyMap<string, { node: Element; html: string }>
const drawn = new WeakMap<Element, Drawn>()

export const layer = (svg: SVGSVGElement, name: string): SVGGElement => {
  const found = svg.querySelector<SVGGElement>(`.${name}`)
  if (found) return found
  const made = document.createElementNS(NS, 'g')
  made.setAttribute('class', name)
  return svg.appendChild(made)
}
const table = document.createElementNS(NS, 'g')
const make = (html: string): Element | null => { table.innerHTML = html; const node = table.firstElementChild; node?.remove(); return node }
const sync = (old: Element, next: Element): void => {
  for (const { name, value } of next.attributes) if (old.getAttribute(name) !== value) old.setAttribute(name, value)
  for (const [i, child] of [...next.children].entries()) { const mine = old.children[i]; if (mine) sync(mine, child) }
}
/** 사라지는 그림은 지워지는 움직임이 끝나면 뺀다. */
const leave = (node: Element): void => {
  node.setAttribute('data-motion', 'out')
  const moves = calm.matches ? [] : node.getAnimations({ subtree: true })
  if (moves.length) void Promise.allSettled(moves.map((move) => move.finished)).then(() => node.remove())
  else node.remove()
}
export const draw = (svg: SVGSVGElement, name: string, shapes: readonly Shape[]): void => {
  const group = layer(svg, name), old: Drawn = drawn.get(group) ?? new Map()
  if (!shapes.length && !old.size) return
  // 뒤에서부터 놓아, 새로 들어오는 것이 제 차례의 앞에 끼워진다. 있던 것은 옮기지 않는다. 옮기면 움직임이 다시 돈다.
  const next = shapes.reduceRight<{ list: [string, { node: Element; html: string }][]; before: Element | null }>(({ list, before }, { key, html }) => {
    const kept = old.get(key), node = kept?.node ?? make(html)
    if (!node) return { list, before }
    if (!kept) { node.setAttribute('data-motion', 'in'); group.insertBefore(node, before) }
    else if (kept.html !== html) { const fresh = make(html); if (fresh) sync(node, fresh) }
    return { list: [...list, [key, { node, html }]], before: node }
  }, { list: [], before: null })
  const now: Drawn = new Map(next.list)
  for (const [key, { node }] of old) if (!now.has(key)) leave(node)
  drawn.set(group, now)
}
