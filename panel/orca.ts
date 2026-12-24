import type { Face, Flow, Lang, Opened, Roster } from '../src/types.ts'
import type { Spot } from './story.ts'

/** 화면이 작업자에게 묻는 것. src/index.ts의 이름과 맞물린다. */
export type Wanted = { groups: { id: string; bots: string[] }[]; lang: Lang }
type Requests = {
  'bots.list': [Record<string, never>, Roster]
  'bots.face': [{ id: string }, Face]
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
/** 저장하지 못해도 화면은 그대로 쓸 수 있으므로 기록만 남긴다. */
export const save = (key: string, value: unknown): void => { void Promise.resolve(orca.storage.set(key, value)).catch((error: unknown) => console.error('설정을 저장하지 못했습니다:', error)) }
export const load = (key: string): Promise<unknown> => Promise.resolve(orca.storage.get(key)).catch(() => null)
