import type { Flow, Machine } from '../src/types.ts'
import { icon } from './icons.ts'
import { esc } from './text.ts'
import { t } from './words.ts'

// 이름, 얼굴, 색은 봇의 고유 번호에 붙는다. 이름과 얼굴은 사용자가 Orca에서 정한 그대로다.
const SLOTS = 5 // 색각 이상과 두 테마에서 모든 쌍이 구분되는 색의 수. 넘치면 회색에 얼굴로 구분한다.
type Person = Flow['people'][number]
/** 봇마다 몇 번째 색을 쓰는지. */
export type Tones = Readonly<Record<string, number>>
let people: ReadonlyMap<string, Person> = new Map()
let tones: Tones = {}
let hosts: readonly Machine[] = []

export const know = (list: readonly Person[]): void => { people = new Map([...people, ...list.map((bot) => [bot.id, bot] as const)]) }
export const isKnown = (id: string): boolean => people.has(id)
export const nameOf = (id: string): string => people.get(id)?.name ?? t.someBot
export const knowHosts = (list: readonly Machine[]): void => { hosts = list }
/** 실행 환경의 이름은 Orca가 쓰는 그대로다. 연결된 컴퓨터는 등록된 이름, 이 컴퓨터는 「로컬 Mac」처럼 적는다. */
export const hostName = (id: string): string => (id ? hosts.find((host) => host.id === id)?.name ?? id : t.local[hosts.find((host) => !host.id)?.os ?? ''] ?? t.here)
export const hostIcon = (id: string): string => `<span class="where" title="${esc(hostName(id))}" role="img" aria-label="${esc(hostName(id))}">${icon(id ? 'server' : 'local')}</span>`
/** 봇의 실행 환경. 컴퓨터가 하나뿐이면 알릴 것이 없다. */
export const whereOf = (id: string): string | null => (hosts.length > 1 ? people.get(id)?.host ?? null : null)
export const tone = (id: string): string => `var(--tone-${tones[id] ?? 'other'})`
/** 얼굴. 이름이 옆에 적혀 있으면 화면 낭독기가 건너뛰고, 얼굴만 있는 자리(named)에서는 이름을 읽고 손을 대면 이름이 뜬다. */
export const avatar = (id: string, { size = '', named = false }: { size?: 'tiny' | ''; named?: boolean } = {}): string => `<span class="avatar ${size}" data-bot="${esc(id)}" ${named ? `role="img" aria-label="${esc(nameOf(id))}" title="${esc(nameOf(id))}"` : 'aria-hidden="true"'}><b>${esc([...nameOf(id)][0])}</b></span>`

/** 줄이 새로 생긴 봇에게 남은 색을 준다. 이미 색이 있는 봇은 바뀌지 않고, 색이 모자라면 지금 줄이 없는 봇의 색을 넘겨받는다. */
export const assignTones = (held: Tones, ids: readonly string[]): Tones => ids.reduce<Tones>((out, id) => {
  if (out[id]) return out
  const used = new Set(Object.values(out)), free = Array.from({ length: SLOTS }, (_, i) => i + 1).find((slot) => !used.has(slot))
  if (free) return { ...out, [id]: free }
  const away = Object.keys(out).find((other) => !ids.includes(other))
  return away ? { ...Object.fromEntries(Object.entries(out).filter(([other]) => other !== away)), [id]: out[away] ?? 1 } : out
}, held)
const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)
/** 저장된 색 가운데 실제로 있는 색만 살린다. */
export const restoreTones = (saved: unknown): Record<string, Tones> => Object.fromEntries(Object.entries(isRecord(saved) ? saved : {}).flatMap(([group, held]) => (isRecord(held)
  ? [[group, Object.fromEntries(Object.entries(held).filter((entry): entry is [string, number] => Number.isInteger(entry[1]) && Number(entry[1]) >= 1 && Number(entry[1]) <= SLOTS))]]
  : [])))
export const setTones = (next: Tones): void => { tones = next }
