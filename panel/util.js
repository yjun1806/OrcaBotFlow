import { t } from './words.js'

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
export const esc = (value) => String(value ?? '').replaceAll('\uE000', t.link).replace(/[&<>"']/g, (c) => ENTITIES[c])

const pad = (n) => String(n).padStart(2, '0')
export const clock = (time) => { const d = new Date(time); return `${pad(d.getHours())}:${pad(d.getMinutes())}` }

export const duration = (ms) => {
  const minutes = Math.floor(ms / 60_000)
  if (minutes < 1) return t.underMinute
  if (minutes < 60) return t.minutes(minutes)
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return t.hours(hours, minutes % 60)
  return t.days(Math.floor(hours / 24), hours % 24)
}

// 지금 하는 일이 얼마나 이어졌는지. 1초마다 바뀐다.
export const elapsed = (ms) => {
  const seconds = Math.max(0, Math.floor(ms / 1_000))
  if (seconds < 60) return t.seconds(seconds)
  return seconds < 3_600 ? t.minSec(Math.floor(seconds / 60), seconds % 60) : duration(ms)
}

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
  chevron: '<path d="M4 6l4 4 4-4"/>',
  alert: '<circle cx="8" cy="8" r="5.75"/><path d="M8 5.2v3.3M8 10.8h.01"/>'
}
export const icon = (name, more = '') => `<svg class="icon${more && ` ${more}`}" viewBox="0 0 16 16" aria-hidden="true">${ICONS[name]}</svg>`

// 4초마다 다시 그려도 초점과 스크롤이 유지되도록 바뀐 곳만 고친다.
const drawn = new WeakMap()
export const patch = (box, html) => {
  if (drawn.get(box) === html) return false
  const next = box.cloneNode(false)
  next.innerHTML = html
  reconcile(box, next)
  drawn.set(box, html)
  return true
}
const keyOf = (node) => (node.nodeType === 1 ? node.getAttribute('data-key') || node.id || '' : '')
const sync = (current, source) => {
  if (current.nodeType === 3) { if (current.data !== source.data) current.data = source.data; return }
  for (const { name } of [...current.attributes]) if (!source.hasAttribute(name)) current.removeAttribute(name)
  for (const { name, value } of source.attributes) if (current.getAttribute(name) !== value) current.setAttribute(name, value)
  if (!current.hasAttribute('data-keep')) reconcile(current, source) // 흐름 선은 따로 그린다
}
const reconcile = (current, source) => {
  const keyed = new Map([...current.childNodes].filter(keyOf).map((node) => [keyOf(node), node]))
  // 사라진 줄을 먼저 뺀다. 남겨 두면 그 아래 줄을 모두 옮겨 끼우게 되고, 바뀌지 않은 문장까지 강조가 다시 켜진다.
  const kept = new Set([...source.childNodes].map(keyOf))
  for (const [key, node] of keyed) if (!kept.has(key)) node.remove()
  let position = current.firstChild
  for (const node of [...source.childNodes]) {
    const key = keyOf(node)
    const old = key ? keyed.get(key) : position && !keyOf(position) ? position : null
    if (!old || old.nodeName !== node.nodeName) { current.insertBefore(node, position); continue }
    if (old !== position) current.insertBefore(old, position)
    sync(old, node)
    position = old.nextSibling
  }
  while (position) { const after = position.nextSibling; position.remove(); position = after }
}
