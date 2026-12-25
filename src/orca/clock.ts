import { put } from '../util/maps.ts'

// 다른 컴퓨터의 시계가 어긋나 있으면, 그쪽이 적은 시각을 이 컴퓨터의 지금과 그대로 뺄 수 없다.
// Orca는 자기 시각을 따로 알려 주지 않으므로, 에이전트가 달라질 때 새로 적힌 시각을 받은 때와 견주어 차이를 잰다.
const OFF_MS = 30_000 // 이보다 작은 차이는 회선이 느린 것과 구분되지 않아 그대로 둔다
const AGREE_MS = 10_000 // 여러 번 잰 값이 이 안에서 같아야 믿는다
const SAMPLES = 3, APART_MS = 5_000 // 밀린 소식이 한꺼번에 오면 모두 같은 만큼 늦으므로, 떨어진 때에 잰 것만 센다
type Sample = { at: number; ahead: number }
let samples: ReadonlyMap<string, readonly Sample[]> = new Map()
let offsets: ReadonlyMap<string, number> = new Map()

/** 그 컴퓨터의 시계가 이 컴퓨터보다 앞선 만큼. */
export const offsetOf = (host: string): number => offsets.get(host) ?? 0
/** 방금 새로 적힌 시각에서 배운다. stamp는 이미 맞춰 둔 시각이다. */
export const learn = (host: string, stamp: number, now = Date.now()): void => {
  const off = offsetOf(host), old = samples.get(host) ?? [], last = old.at(-1), ahead = stamp + off - now
  const list = last && now - last.at < APART_MS ? [...old.slice(0, -1), { at: last.at, ahead: Math.max(last.ahead, ahead) }] : [...old, { at: now, ahead }].slice(-SAMPLES)
  samples = put(samples, host, list)
  const most = Math.max(...list.map((item) => item.ahead)), least = Math.min(...list.map((item) => item.ahead)), next = Math.abs(most) < OFF_MS ? 0 : most
  if (list.length < SAMPLES || most - least > AGREE_MS || next === off || (next && Math.abs(next - off) < AGREE_MS)) return
  offsets = put(offsets, host, next)
  console.error(next ? `다른 컴퓨터의 시계가 ${Math.round(next / 1_000)}초 어긋나 있어 맞춰 읽습니다` : '다른 컴퓨터의 시계가 다시 맞습니다')
}

const EPOCH = Date.UTC(2020, 0), TIME = /(?:^at|^since|timestamp|At|_at|Until)$/
const FIXED = /resets/i // 사용 한도가 풀리는 때는 그 컴퓨터가 아니라 서비스가 정한다
const timeIn = (key: string, value: unknown, by: number): unknown => {
  if (!TIME.test(key) || FIXED.test(key)) return value
  if (typeof value === 'number') return value > EPOCH ? value - by : value
  const time = typeof value === 'string' ? Date.parse(value) : Number.NaN
  return time > EPOCH ? new Date(time - by).toISOString() : value
}
/** 답에 적힌 모든 시각을 이 컴퓨터의 시계에 맞춘 사본. 시계가 맞으면 그대로 돌려준다. */
export const shifted = <T>(value: T, by: number): T => {
  if (!by || typeof value !== 'object' || value === null) return value
  if (Array.isArray(value)) return value.map((item: unknown) => shifted(item, by)) as T
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, typeof item === 'object' ? shifted(item, by) : timeIn(key, item, by)])) as T
}
