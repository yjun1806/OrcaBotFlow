import { t } from './words.ts'

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
export const esc = (value: string | null | undefined): string => (value ?? '').replaceAll('\uE000', t.link).replace(/[&<>"']/g, (c) => ENTITIES[c] ?? c)

const pad = (n: number) => String(n).padStart(2, '0')
export const clock = (time: number): string => { const d = new Date(time); return `${pad(d.getHours())}:${pad(d.getMinutes())}` }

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

/** CSS에 적힌 시간을 밀리초로 읽는다. 빌드가 `200ms`를 `.2s`로 줄여 적는다. */
export const millis = (css: string): number => parseFloat(css) * (css.trim().endsWith('ms') ? 1 : 1_000)

const ICONS = {
  pause: '<path d="M5.5 3.5v9M10.5 3.5v9"/>',
  play: '<path d="M5 3.2v9.6L12.6 8Z"/>',
  sliders: '<path d="M2.5 5h6M12 5h1.5M2.5 11H4M7.5 11h6"/><circle cx="10.2" cy="5" r="1.7"/><circle cx="5.8" cy="11" r="1.7"/>',
  // 실행 환경: Orca와 같은 Lucide의 monitor와 server
  local: '<g transform="scale(.6667)" stroke-width="2"><rect width="20" height="14" x="2" y="3" rx="2"/><path d="M8 21h8M12 17v4"/></g>',
  server: '<g transform="scale(.6667)" stroke-width="2"><rect width="20" height="8" x="2" y="2" rx="2"/><rect width="20" height="8" x="2" y="14" rx="2"/><path d="M6 6h.01M6 18h.01"/></g>',
  chat: '<path d="M13.5 10a1.5 1.5 0 0 1-1.5 1.5H5.2l-2.7 2.6V3.6a1.5 1.5 0 0 1 1.5-1.5h8a1.5 1.5 0 0 1 1.5 1.5Z"/>',
  plus: '<path d="M8 3.5v9M3.5 8h9"/>',
  check: '<path d="M3.5 8.4 6.6 11.5 12.5 4.8"/>',
  trash: '<path d="M3 4.5h10M6.5 4.5v-1h3v1M4.5 4.5l.5 8h6l.5-8"/>',
  person: '<circle cx="8" cy="5.6" r="2.6"/><path d="M3.2 13.4c.5-2.7 2.4-4.1 4.8-4.1s4.3 1.4 4.8 4.1"/>',
  chevron: '<path d="M4 6l4 4 4-4"/>',
  alert: '<circle cx="8" cy="8" r="5.75"/><path d="M8 5.2v3.3M8 10.8h.01"/>'
}
export type Icon = keyof typeof ICONS
export const icon = (name: Icon, more = ''): string => `<svg class="icon${more && ` ${more}`}" viewBox="0 0 16 16" aria-hidden="true">${ICONS[name]}</svg>`
