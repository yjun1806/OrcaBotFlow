// 3초마다 다시 그려도 초점과 스크롤이 유지되도록 바뀐 곳만 고친다.
const drawn = new WeakMap<Element, string>()
export const patch = (box: Element, html: string): boolean => {
  if (drawn.get(box) === html) return false
  const next = box.cloneNode(false) as Element
  next.innerHTML = html
  reconcile(box, next)
  drawn.set(box, html)
  settle()
  return true
}
/** 작은 자리 하나의 글자만 고친다. 있는 글자를 그대로 두고 값만 바꾸므로, 초마다 불러도 브라우저가 스타일을 다시 계산하지 않는다. */
export const refill = (box: Element, html: string): void => {
  const next = box.cloneNode(false) as Element
  next.innerHTML = html
  reconcile(box, next)
}
const isElement = (node: Node | null): node is Element => node?.nodeType === 1
// 사라지는 것 가운데 .fade(줄과 카드)와 .pop(작은 표시)은 사라지는 움직임이 끝날 때까지 남겨 둔다. 그 사이에 같은 것이 다시 나오면 되살려, 접히던 자리에서 다시 펼쳐진다.
const leaving = (node: Node) => isElement(node) && node.hasAttribute('data-leaving')
let gone: readonly Element[] = []
const drop = (node: ChildNode) => {
  if (leaving(node)) return
  if (!isElement(node) || !node.matches('.fade, .pop')) return node.remove()
  node.setAttribute('data-leaving', '')
  node.setAttribute('inert', '')
  gone = [...gone, node]
}
/** 접히는 전환이 끝나면 뺀다. 전환이 없으면(처음 그릴 때, 움직임을 줄인 화면) 바로 뺀다. */
const settle = () => {
  const nodes = gone
  gone = []
  for (const node of nodes) {
    const moves = node.getAnimations().filter((motion) => motion instanceof CSSTransition)
    if (!moves.length) { node.remove(); continue }
    void Promise.allSettled(moves.map((motion) => motion.finished)).then(() => { if (leaving(node)) node.remove() })
  }
}
/** 새로 들어오는 덩어리는 맨 바깥 것만 펼쳐진다. 안에 든 것까지 저마다 펼쳐지면 움직임이 겹쳐 굼떠 보인다. */
const enter = (node: ChildNode) => {
  if (isElement(node)) for (const inner of node.querySelectorAll('.fade')) inner.setAttribute('data-with', '')
  return node
}
// 자리를 옮겨도 움직임이 처음부터 다시 돌지 않게, 되는 곳에서는 moveBefore를 쓴다.
type Movable = Node & { moveBefore?: (node: Node, before: Node | null) => void }
const move = (parent: Movable, node: Node, before: Node | null) => { if (parent.moveBefore) parent.moveBefore(node, before); else parent.insertBefore(node, before) }
const keyOf = (node: Node) => (isElement(node) ? node.getAttribute('data-key') || node.id || '' : '')
const sync = (current: Node, source: Node) => {
  if (!isElement(current) || !isElement(source)) { if (current.nodeValue !== source.nodeValue) current.nodeValue = source.nodeValue; return }
  for (const { name } of [...current.attributes]) if (!source.hasAttribute(name)) current.removeAttribute(name)
  for (const { name, value } of source.attributes) if (current.getAttribute(name) !== value) current.setAttribute(name, value)
  if (!current.hasAttribute('data-keep')) reconcile(current, source) // 흐름 선은 따로 그린다
}
const reconcile = (current: Element, source: Element) => {
  const keyed = new Map([...current.childNodes].filter(keyOf).map((node) => [keyOf(node), node]))
  // 사라진 줄을 먼저 뺀다. 남겨 두면 그 아래 줄을 모두 옮겨 끼우게 되고, 바뀌지 않은 문장까지 강조가 다시 켜진다.
  const kept = new Set([...source.childNodes].map(keyOf))
  for (const [key, node] of keyed) if (!kept.has(key)) drop(node)
  // 접히는 중인 것은 제자리에 두고 건너뛴다.
  const skip = (node: ChildNode | null) => { let next = node; while (next && leaving(next) && !kept.has(keyOf(next))) next = next.nextSibling; return next }
  let position = skip(current.firstChild)
  for (const node of [...source.childNodes]) {
    const key = keyOf(node), old = key ? keyed.get(key) : position && !keyOf(position) ? position : null
    if (!old || old.nodeName !== node.nodeName) { current.insertBefore(enter(node), position); continue }
    if (old !== position) move(current, old, position)
    sync(old, node)
    position = skip(old.nextSibling)
  }
  while (position) { const after = skip(position.nextSibling); position.remove(); position = after }
}
