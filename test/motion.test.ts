import assert from 'node:assert/strict'
import { test } from 'node:test'

// 브라우저가 없으므로, 폭이 다 커지기 전에는 글이 접혀 높게 재지는 말풍선을 흉내 낸다.
class FakeTransition {
  id = ''; transitionProperty: string; currentTime: number; effect: { getComputedTiming: () => { endTime: number } }
  constructor(property: string, at: number, endTime: number) { this.transitionProperty = property; this.currentTime = at; this.effect = { getComputedTiming: () => ({ endTime }) } }
}
const T2 = 320
Object.assign(globalThis, {
  matchMedia: () => ({ matches: false }), CSSTransition: FakeTransition, IntersectionObserver: class { observe() {} }, document: { documentElement: {} },
  getComputedStyle: () => ({ getPropertyValue: (name: string) => (name === '--t2' ? `${T2}ms` : 'ease') })
})
const { grow } = await import('../panel/motion.ts')

type Played = { frames: { height?: string[]; marginBottom?: string[] }; timing: { duration: number } }
const FOLDED = 1014, OPEN = 42
const bubble = (motions: readonly FakeTransition[]) => {
  const played: Played[] = [], open = () => motions.every((motion) => motion.currentTime >= motion.effect.getComputedTiming().endTime)
  const node = { isConnected: true, get offsetHeight() { return open() ? OPEN : FOLDED }, getAnimations: () => motions, closest: () => ({}), animate: (frames: Played['frames'], timing: Played['timing']) => { played.push({ frames, timing }) } }
  return { node: node as unknown as HTMLElement, played }
}

test('말풍선이 넓어지는 도중에 눌러도 다 펼친 높이까지만 커진다', () => {
  const motions = [new FakeTransition('width', 90, 380), new FakeTransition('--open', 90, 380)], { node, played } = bubble(motions)
  grow(new Map([[node, 24]]))
  assert.deepEqual(played.map(({ frames }) => frames.height), [['24px', `${OPEN}px`]])
  assert.deepEqual(motions.map(({ currentTime }) => currentTime), [90, 90], '폭은 하던 자리에서 이어서 커진다')
})

test('폭이 다 커질 때까지 높이를 붙잡는다', () => {
  const late = bubble([new FakeTransition('width', 0, 380)]), soon = bubble([new FakeTransition('width', 300, 380)])
  grow(new Map([[late.node, 24], [soon.node, 24]]))
  assert.equal(late.played[0]?.timing.duration, 380)
  assert.equal(soon.played[0]?.timing.duration, T2, '평소의 시간보다 짧아지지는 않는다')
})

test('다 펼쳐도 한 줄이면 넓어지는 동안 그 높이를 붙잡는다', () => {
  const widening = bubble([new FakeTransition('width', 90, 380)]), still = bubble([])
  grow(new Map([[widening.node, OPEN], [still.node, OPEN]]))
  assert.deepEqual(widening.played.map(({ frames }) => frames.height), [[`${OPEN}px`, `${OPEN}px`]])
  assert.deepEqual(still.played, [], '움직이지 않는 말풍선은 건드리지 않는다')
})

test('다 펼친 뒤에 누르면 그대로 잰다', () => {
  const { node, played } = bubble([])
  grow(new Map([[node, 24]]))
  assert.deepEqual(played.map(({ frames, timing }) => [frames.height, timing.duration]), [[['24px', `${OPEN}px`], T2]])
})
