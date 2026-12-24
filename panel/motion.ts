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
export const heights = (flow: Element): Heights => (calm.matches ? new Map() : new Map([...flow.querySelectorAll<HTMLElement>(':is(.job, .rest, .stop, .told) > button')].map((node) => [node, node.offsetHeight + parseFloat(getComputedStyle(node).marginBottom)])))
/** 늘 때는 높이를 키우며 넘치는 글을 자르고, 줄 때는 아래 여백을 줄인다. 버튼은 남는 높이의 가운데에 글을 놓아, 높이를 줄이면 글이 내려갔다 올라온다. */
export const grow = (before: Heights): void => {
  const style = getComputedStyle(document.documentElement), timing = { duration: millis(style.getPropertyValue('--t2')), easing: style.getPropertyValue('--ease').trim(), id: 'grow' }
  for (const [node, from] of before) {
    // 도중에 다시 누르면 하던 것을 그만두고, 보이던 높이에서 새로 잇는다.
    for (const motion of node.getAnimations()) if (motion.id === 'grow') motion.cancel()
    const to = node.isConnected ? node.offsetHeight : from
    if (to > from && node.closest('.told')) node.animate({ height: [`${from}px`, `${to}px`] }, timing) // 말풍선은 꼬리가 밖으로 나와 있어 자르지 않는다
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
