import { millis } from './text.ts'

// 화면이 바뀔 때의 움직임. 시간과 곡선은 panel.css에 적힌 것을 쓴다.
const calm = matchMedia('(prefers-reduced-motion: reduce)')
const isTransition = (motion: Animation): motion is CSSTransition => motion instanceof CSSTransition
const resizing = () => document.getAnimations().some((motion) => motion.id === 'grow' || (isTransition(motion) && ['height', 'left'].includes(motion.transitionProperty)))

let following = 0
/** 높이나 얼굴의 자리가 변하는 동안에만 프레임마다 선을 다시 재서, 선이 글과 함께 움직인다. 전환이 끝나면 멈춘다. */
export const follow = (wire: () => void): void => {
  if (following || !resizing()) return
  const step = () => { wire(); following = resizing() ? requestAnimationFrame(step) : 0 }
  following = requestAnimationFrame(step)
}

type Heights = ReadonlyMap<HTMLElement, number>
/** 펼치면 제목과 상태 글의 줄 수가 한 번에 바뀐다. 그 글줄의 높이를 바뀌기 전에 재 둔다. */
export const heights = (flow: Element): Heights => (calm.matches ? new Map() : new Map([...flow.querySelectorAll<HTMLElement>(':is(.job, .rest, .stop, .told) > button, .part > .line, .top, .turned:not([data-leaving])')].map((node) => [node, node.offsetHeight + parseFloat(getComputedStyle(node).marginBottom)])))
/** 말풍선의 폭이 커지는 도중에 재면 글이 좁은 폭에 접혀 높이가 몇 배로 나온다. 폭의 전환을 끝으로 감아 다 펼친 높이를 재고, 하던 자리로 되돌린다. left는 폭이 다 커질 때까지 남은 시간이다. */
const settled = (node: HTMLElement, motions: readonly Animation[]): { height: number; left: number } => {
  const widening = motions.filter((motion) => isTransition(motion) && ['width', '--open'].includes(motion.transitionProperty)).map((motion) => ({ motion, at: Number(motion.currentTime ?? 0), end: Number(motion.effect?.getComputedTiming().endTime ?? 0) }))
  for (const { motion, end } of widening) motion.currentTime = end
  const height = node.offsetHeight
  for (const { motion, at } of widening) motion.currentTime = at
  return { height, left: Math.max(0, ...widening.map(({ at, end }) => end - at)) }
}
/** 늘 때는 높이를 키우며 넘치는 글을 자르고, 줄 때는 아래 여백을 줄인다. 버튼은 남는 높이의 가운데에 글을 놓아, 높이를 줄이면 글이 내려갔다 올라온다. */
export const grow = (before: Heights): void => {
  const style = getComputedStyle(document.documentElement), timing = { duration: millis(style.getPropertyValue('--t2')), easing: style.getPropertyValue('--ease').trim(), id: 'grow' }
  for (const [node, from] of before) {
    // 도중에 다시 누르면 하던 것을 그만두고, 보이던 높이에서 새로 잇는다.
    const motions = node.getAnimations()
    for (const motion of motions) if (motion.id === 'grow') motion.cancel()
    const { height: to, left } = node.isConnected ? settled(node, motions) : { height: from, left: 0 }
    // 말풍선은 꼬리가 밖으로 나와 있어 자르지 않는다. 폭이 다 커질 때까지는 다 펼친 높이가 지금과 같아도 붙잡는다. 놓아두면 좁은 폭에 접힌 글의 높이로 길쭉해진다.
    if (node.closest('.told') && (to > from || (to === from && left > 0))) node.animate({ height: [`${from}px`, `${to}px`] }, { ...timing, duration: Math.max(timing.duration, left) })
    else if (to > from) node.animate({ height: [`${from}px`, `${to}px`], overflowY: ['clip', 'clip'] }, timing)
    if (to < from) node.animate({ marginBottom: [`${from - to}px`, '0px'] }, timing)
  }
}

/** 새로 나온 문장의 강조. 접었다 펴거나 폭이 바뀌어 다시 그려진 문장은 새 소식이 아니다. */
export const arriving = (flow: Element): Animation[] => flow.getAnimations({ subtree: true }).filter((motion) => motion instanceof CSSAnimation && motion.animationName === 'arrive')
export const hush = (flow: Element, known: ReadonlySet<Animation> = new Set()): void => { for (const motion of arriving(flow)) if (!known.has(motion)) motion.finish() }

// 화면 밖으로 나간 그룹은 흐르는 줄무늬와 실행 중 점의 움직임을 멈춘다.
// 다시 그리면 표시가 지워지므로 그룹의 그림마다 화면 밖인지 적어 두었다가 되찾는다.
const away = new WeakSet<Element>()
let watched: readonly Element[] = []
const watcher = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    if (isIntersecting) away.delete(target)
    else away.add(target)
    target.classList.toggle('away', !isIntersecting)
  }
})
export const watchAway = (boxes: readonly Element[]): void => {
  for (const box of watched) if (!box.isConnected) watcher.unobserve(box)
  watched = boxes
  for (const box of boxes) { box.classList.toggle('away', away.has(box)); watcher.observe(box) }
}

// 질문이 화면 밖으로 나갔는지. 머리가 보이는 동안에는 거기에 「내 답 필요」가 적혀 있어 알약을 띄우지 않는다.
const EDGE = 32 // 위에 붙는 봇 얼굴 줄에 가려진 만큼은 보이지 않는 것으로 친다
const seen = new Map<Element, boolean>()
/** 머리(header)와 질문이 있는 자리(data-asking)를 지켜보다가, 보이지 않는 그룹이 달라지면 알린다. */
export const watchAsks = (header: Element, change: (unseen: readonly string[]) => void): ((marks: readonly HTMLElement[]) => void) => {
  let told = '', marks: readonly HTMLElement[] = []
  const tell = () => {
    const unseen = seen.get(header) === false ? marks.filter((mark) => seen.get(mark) === false).map((mark) => mark.dataset.asking ?? '') : [], text = unseen.join()
    if (text !== told) { told = text; change(unseen) }
  }
  const watcher = new IntersectionObserver((entries) => { for (const { target, isIntersecting } of entries) seen.set(target, isIntersecting); tell() }, { rootMargin: `-${EDGE}px 0px 0px` })
  watcher.observe(header)
  return (next) => {
    for (const mark of marks) if (!next.includes(mark)) { watcher.unobserve(mark); seen.delete(mark) }
    for (const mark of next) if (!marks.includes(mark)) watcher.observe(mark)
    marks = next
    tell()
  }
}
