import type { Face, FacePart, Flow, Lang, Opened, Roster } from '../src/types.ts'
import type { Spot } from './story.ts'

/** 화면이 작업자에게 묻는 것. src/index.ts의 이름과 맞물린다. */
export type Wanted = { groups: { id: string; bots: string[] }[]; lang: Lang }
type Requests = {
  'bots.list': [Record<string, never>, Roster]
  'bots.face': [{ id: string; from?: number }, FacePart]
  'flow.read': [Wanted, Flow]
  'flow.last': [Wanted, Flow | null]
  'chat.open': [{ bot: string } & Spot, Opened]
}
declare global {
  var orca: {
    readonly locale: string
    readonly storage: { get(key: string): Promise<unknown>; set(key: string, value: unknown): Promise<void> }
    readonly plugin: { request<K extends keyof Requests>(name: K, input: Requests[K][0], options?: { timeoutMs: number }): Promise<Requests[K][1]> }
  }
}
export const request = <K extends keyof Requests>(name: K, input: Requests[K][0], timeoutMs: number): Promise<Requests[K][1]> => orca.plugin.request(name, input, { timeoutMs })
/** 저장했는지. */
export const save = async (key: string, value: unknown): Promise<boolean> => {
  try { await orca.storage.set(key, value); return true } catch (error) { console.error('설정을 저장하지 못했습니다:', error); return false }
}
/** 이름마다 일을 차례로 한다. 저장이 겹치면 먼저 시작한 것이 나중에 끝나, 앞의 값이 남거나 뒤의 실패가 감춰진다. */
export const inTurn = () => {
  let last: Readonly<Record<string, Promise<void>>> = {}
  return (name: string, run: () => Promise<void>): Promise<void> => { const next = (last[name] ?? Promise.resolve()).then(run); last = { ...last, [name]: next.catch(() => {}) }; return next }
}
/** 저장해 둔 값. 읽지 못한 것(ok가 false)을 저장한 적이 없는 것과 가른다. 섞으면 화면이 처음 쓰는 것처럼 열리고, 새로 고른 것이 앞의 그룹을 덮어쓴다. */
export type Saved = { ok: boolean; value: unknown }
export const load = async (key: string): Promise<Saved> => {
  try { return { ok: true, value: await orca.storage.get(key) } } catch (error) { console.error('저장해 둔 것을 읽지 못했습니다:', error); return { ok: false, value: null } }
}
/** 화면을 새로 읽지 못한 까닭. late는 답이 늦은 것, down은 작업자가 멈췄거나 시작하지 못한 것, draw는 읽었지만 그리지 못한 것이다. */
export type Cause = 'late' | 'down' | 'draw' | 'other'
const CAUSES: Readonly<Record<string, Cause>> = { timeout: 'late', unavailable: 'down' }
export const causeOf = (error: unknown): Cause => (typeof error === 'object' && error !== null && 'code' in error ? CAUSES[String(error.code)] : undefined) ?? 'other'
/** 봇의 얼굴. 큰 그림은 Orca가 한 번에 넘겨주지 않아 나누어 받아 잇는다. */
export const askFace = async (id: string, from = 0): Promise<Face> => {
  const { image, emoji, next } = await request('bots.face', { id, from }, 20_000)
  return { emoji, image: image && next ? image + ((await askFace(id, next)).image ?? '') : image }
}
