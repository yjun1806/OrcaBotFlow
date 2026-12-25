import { mock } from 'node:test'
import type { Bot } from '../src/types.ts'

// 화면의 주 프로그램(panel/main.ts)을 브라우저 없이 돌린다. 화면은 넣은 HTML만 기억하고, 시계는 손으로 넘긴다. 읽기와 저장이 겹칠 때의 순서를 확인하는 데 쓴다.
type Listener = (event: { target: unknown }) => void
type Node = { html: string; textContent: string; hidden: boolean; onclick: (() => void) | null; on: Map<string, Listener> }
class FakeElement {}
class FakeInput extends FakeElement { dataset: Record<string, string> = {}; value = '' }
const nothing = () => {}
const makeNode = (): Node => {
  const node: Node = { html: '', textContent: '', hidden: false, onclick: null, on: new Map() }
  const clone = { childNodes: [], set innerHTML(html: string) { node.html = html } }
  return Object.assign(node, {
    clientWidth: 0, dataset: {}, childNodes: [], firstChild: null, firstElementChild: null, cloneNode: () => clone, // 폭이 0이면 흐름은 그리지 않는다
    classList: { toggle: nothing, add: nothing, remove: nothing }, setAttribute: nothing, toggleAttribute: nothing, addEventListener: (name: string, run: Listener) => { node.on.set(name, run) },
    querySelectorAll: () => [], querySelector: () => null, contains: () => false, appendChild: nothing, getAnimations: () => []
  })
}
const flush = async () => { for (const _ of Array(10)) await new Promise((done) => { setImmediate(done) }) }
const wait = (ms: number) => new Promise<void>((done) => { setTimeout(done, ms) })

/** 저장소. bad이면 읽지 못하고, slow이면 그만큼 늦게 준다. 다음 저장마다의 시간과 실패는 plan에 적는다. */
export type Store = { bad: boolean; slow: number; plan: { ms: number; fails: boolean }[]; values: Record<string, unknown>; reads: number }
export type Team = { id: string; name: string; bots: string[] }
const BOTS: Bot[] = ['1', '2'].map((id) => ({ id, name: `봇 ${id}`, about: '', host: '', look: '' }))
let opened = 0
/** 화면 하나를 새로 연다. */
export const open = async (store: Store) => {
  const nodes = new Map<string, Node>(), node = (id: string): Node => { const found = nodes.get(id) ?? makeNode(); nodes.set(id, found); return found }
  const page = Object.assign(makeNode(), { body: makeNode(), documentElement: makeNode(), head: makeNode(), getElementById: node, createElementNS: makeNode, getAnimations: () => [] })
  mock.timers.reset()
  mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_700_000_000_000 })
  Object.assign(globalThis, {
    window: globalThis, document: page, Element: FakeElement, HTMLElement: FakeElement, HTMLInputElement: FakeInput, matchMedia: () => ({ matches: true }), requestAnimationFrame: nothing, getSelection: () => null,
    ResizeObserver: class { observe() {} }, IntersectionObserver: class { observe() {}; disconnect() {} }, CSS: { escape: (text: string) => text },
    orca: {
      locale: 'ko',
      storage: {
        get: async (key: string) => { if (key === 'groups') store.reads += 1; if (store.bad) throw new Error('읽지 못함'); const value = structuredClone(store.values[key] ?? null); if (store.slow) await wait(store.slow); return value },
        set: async (key: string, value: unknown) => { const next = store.plan.shift(), copy = structuredClone(value); if (next) { await wait(next.ms); if (next.fails) throw new Error('저장하지 못함') } store.values = { ...store.values, [key]: copy } }
      },
      plugin: { request: async (name: string) => (name === 'bots.list' ? { bots: BOTS, offline: [], off: [], hosts: [] } : name === 'flow.read' ? { at: Date.now(), truncated: false, partial: [], offline: [], off: [], people: [], hosts: [], groups: [] } : null) }
    }
  })
  opened += 1
  await import(`${'../panel/main.ts'}?${opened}`) // 열 때마다 처음 상태에서 시작한다
  await flush()
  const go = async (ms: number) => { for (const _ of Array(Math.ceil(ms / 50))) { mock.timers.tick(50); await flush() } }
  const press = async (data: Record<string, string>) => {
    const target = Object.assign(new FakeElement(), { closest: (query: string) => { const name = /^\[data-(\w+)\]$/.exec(query)?.[1]; return name === undefined || !(name in data) ? null : Object.assign(new FakeElement(), { dataset: data }) } })
    page.on.get('click')?.({ target }); await flush()
  }
  return {
    node, go, press,
    click: async (id: string) => { node(id).onclick?.(); await flush() },
    type: (group: string, name: string) => { node('settings').on.get('input')?.({ target: Object.assign(new FakeInput(), { dataset: { name: group }, value: name }) }) },
    hide: (hidden: boolean) => { Object.assign(page, { hidden }) },
    /** 고르는 화면에 켜져 있는 봇의 수. */
    picked: () => node('settings').html.match(/aria-pressed="true"/g)?.length ?? 0,
    saved: () => store.values.groups as Team[]
  }
}
export const storeOf = (groups: Team[] | null, more: Partial<Store> = {}): Store => ({ bad: false, slow: 0, plan: [], values: { groups, folded: [], notify: false, lang: 'ko' }, reads: 0, ...more })
