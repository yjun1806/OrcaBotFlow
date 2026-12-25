import type { Flow, Machine } from '../src/types.ts'
import { icon } from './icons.ts'
import { esc } from './text.ts'
import { t } from './words.ts'

// 이름과 얼굴은 봇의 고유 번호에 붙고, 사용자가 Orca에서 정한 그대로다.
type Person = Flow['people'][number]
let people: ReadonlyMap<string, Person> = new Map()
let hosts: readonly Machine[] = []

export const know = (list: readonly Person[]): void => { people = new Map([...people, ...list.map((bot) => [bot.id, bot] as const)]) }
export const isKnown = (id: string): boolean => people.has(id)
export const nameOf = (id: string): string => people.get(id)?.name ?? t.someBot
export const knowHosts = (list: readonly Machine[]): void => { hosts = list }
/** 실행 환경의 이름은 Orca가 쓰는 그대로다. 연결된 컴퓨터는 등록된 이름, 이 컴퓨터는 「로컬 Mac」처럼 적는다. */
export const hostName = (id: string): string => (id ? hosts.find((host) => host.id === id)?.name ?? id : t.local[hosts.find((host) => !host.id)?.os ?? ''] ?? t.here)
export const hostIcon = (id: string): string => `<span class="where" title="${esc(hostName(id))}" role="img" aria-label="${esc(hostName(id))}">${icon(id ? 'server' : 'local')}</span>`
/** 사람이 Orca에서 일시정지한 봇인지. */
export const isPaused = (id: string): boolean => !!people.get(id)?.paused
/** 봇의 실행 환경. 컴퓨터가 하나뿐이면 알릴 것이 없다. */
export const whereOf = (id: string): string | null => (hosts.length > 1 ? people.get(id)?.host ?? null : null)
/** 얼굴. 이름이 옆에 적혀 있으면 화면 낭독기가 건너뛰고, 얼굴만 있는 자리(named)에서는 이름을 읽고 손을 대면 이름이 뜬다. */
export const avatar = (id: string, { size = '', named = false }: { size?: 'tiny' | ''; named?: boolean } = {}): string => `<span class="avatar ${size}" data-bot="${esc(id)}" ${named ? `role="img" aria-label="${esc(nameOf(id))}" title="${esc(nameOf(id))}"` : 'aria-hidden="true"'}><b>${esc([...nameOf(id)][0])}</b></span>`
