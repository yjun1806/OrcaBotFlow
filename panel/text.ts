import { t } from './words.ts'

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
export const esc = (value: string | null | undefined): string => (value ?? '').replaceAll('\uE000', t.link).replace(/[&<>"']/g, (c) => ENTITIES[c] ?? c)

const pad = (n: number) => String(n).padStart(2, '0')
export const clock = (time: number): string => { const d = new Date(time); return `${pad(d.getHours())}:${pad(d.getMinutes())}` }
/** 앞으로 올 때. 오늘이 아니면 날짜도 적는다. 한 주짜리 한도는 며칠 뒤에 풀린다. */
export const moment = (time: number, now: number): string => { const d = new Date(time); return d.toDateString() === new Date(now).toDateString() ? clock(time) : t.onDay(d.getMonth(), d.getDate(), clock(time)) }

const HALF_DAY = 43_200_000
/** 시각만으로는 오늘로 읽히는 지난 때. 자정을 막 넘긴 뒤의 어젯밤은 시각만 적어도 안다. */
const isOld = (time: number, now: number): boolean => now - time > HALF_DAY && new Date(time).toDateString() !== new Date(now).toDateString()
/** 지난 때. 오래된 것은 날짜도 적는다. */
export const past = (time: number, now: number): string => (isOld(time, now) ? moment(time, now) : clock(time))
/** 좁은 자리에 적는 지난 때. 오래된 것은 시각 대신 날짜만 적는다. */
export const stamp = (time: number, now: number): string => { const d = new Date(time); return isOld(time, now) ? t.day(d.getMonth(), d.getDate()) : clock(time) }

export const duration = (ms: number): string => {
  const minutes = Math.floor(ms / 60_000)
  if (minutes < 1) return t.underMinute
  if (minutes < 60) return t.minutes(minutes)
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return t.hours(hours, minutes % 60)
  return t.days(Math.floor(hours / 24), hours % 24)
}

// 지금 하는 일이 얼마나 이어졌는지. 1초마다 바뀐다.
export const elapsed = (ms: number): string => {
  const seconds = Math.max(0, Math.floor(ms / 1_000))
  if (seconds < 60) return t.seconds(seconds)
  return seconds < 3_600 ? t.minSec(Math.floor(seconds / 60), seconds % 60) : duration(ms)
}

/** 흐른 시간의 단위를 숫자보다 작게 적는다. 초마다 바뀌는 숫자가 먼저 읽힌다. */
export const measured = (time: string): string => esc(time).replace(/(\d+)(\D+)/g, '$1<small>$2</small>')

/** CSS에 적힌 시간을 밀리초로 읽는다. 빌드가 `200ms`를 `.2s`로 줄여 적는다. */
export const millis = (css: string): number => parseFloat(css) * (css.trim().endsWith('ms') ? 1 : 1_000)
/** 멈춘 지 얼마나 됐는지. */
export const heldFor = (ms: number): string => (ms < 60_000 ? t.justNow : t.held(duration(ms)))
