import { esc, icon } from './util.js'
import { t } from './words.js'

// 이름, 얼굴, 색은 봇의 고유 번호에 붙는다. 이름과 얼굴은 사용자가 Orca에서 정한 그대로다.
const SLOTS = 5 // 색각 이상과 두 테마에서 모든 쌍이 구분되는 색의 수. 넘치면 회색에 얼굴로 구분한다.
let people = new Map()
let tones = {}
let hosts = []

export const know = (list) => { people = new Map([...people, ...list.map((bot) => [bot.id, bot])]) }
export const nameOf = (id) => people.get(id)?.name ?? t.someBot
export const knowHosts = (list) => { hosts = list ?? [] }
/** 실행 환경의 이름은 Orca가 쓰는 그대로다. 연결된 컴퓨터는 등록된 이름, 이 컴퓨터는 「로컬 Mac」처럼 적는다. */
export const hostName = (id) => id ? hosts.find((host) => host.id === id)?.name ?? id : t.local[hosts.find((host) => !host.id)?.os] ?? t.here
export const hostIcon = (id) => `<span class="where" title="${esc(hostName(id))}" role="img" aria-label="${esc(hostName(id))}">${icon(id ? 'server' : 'local')}</span>`
/** 봇의 실행 환경. 컴퓨터가 하나뿐이면 알릴 것이 없다. */
export const whereOf = (id) => (hosts.length > 1 && people.has(id) ? people.get(id).host ?? '' : null)
export const tone = (id) => `var(--tone-${tones[id] ?? 'other'})`
/** 얼굴. 이름이 옆에 적혀 있으면 화면 낭독기가 건너뛰고, 얼굴만 있는 자리(named)에서는 이름을 읽고 손을 대면 이름이 뜬다. */
export const avatar = (id, { size = '', named = false } = {}) => `<span class="avatar ${size}" data-bot="${esc(id)}" ${named ? `role="img" aria-label="${esc(nameOf(id))}" title="${esc(nameOf(id))}"` : 'aria-hidden="true"'}><b>${esc([...nameOf(id)][0])}</b></span>`

/** 줄이 새로 생긴 봇에게 남은 색을 준다. 이미 색이 있는 봇은 바뀌지 않고, 색이 모자라면 지금 줄이 없는 봇의 색을 넘겨받는다. */
export const assignTones = (held, ids) => ids.reduce((out, id) => {
  if (out[id]) return out
  const used = new Set(Object.values(out)), free = Array.from({ length: SLOTS }, (_, i) => i + 1).find((slot) => !used.has(slot))
  if (free) return { ...out, [id]: free }
  const away = Object.keys(out).find((other) => !ids.includes(other))
  return away ? { ...Object.fromEntries(Object.entries(out).filter(([other]) => other !== away)), [id]: out[away] } : out
}, held)
export const setTones = (next) => { tones = next }

// 얼굴은 한 번만 받아 작게 줄여 둔다. 화면의 모든 얼굴이 규칙 하나를 함께 쓴다.
const PIXELS = 96
let looks = new Map()
let rules = new Map()
const sheet = () => document.getElementById('faces') ?? document.head.appendChild(Object.assign(document.createElement('style'), { id: 'faces' }))
const shrink = async (src) => {
  const image = Object.assign(new Image(), { src })
  await image.decode()
  const canvas = Object.assign(document.createElement('canvas'), { width: PIXELS, height: PIXELS }), pen = canvas.getContext('2d')
  pen.imageSmoothingQuality = 'high'
  pen.drawImage(image, 0, 0, PIXELS, PIXELS)
  return canvas.toDataURL('image/png')
}
const ruleOf = async (id, { image, emoji }) => {
  const spot = `.avatar[data-bot="${CSS.escape(id)}"]`
  if (image) return `${spot}{background:url(${await shrink(image)}) center/cover}${spot} b{display:none}`
  return emoji ? `${spot} b{font-size:0}${spot} b::before{content:${JSON.stringify(emoji)};font-size:calc(var(--size) * .6)}` : ''
}
export const loadFaces = (list, ask) => Promise.all(list.filter(({ id, look }) => look && looks.get(id) !== look).map(async ({ id, look }) => {
  looks = new Map([...looks, [id, look]])
  try {
    const rule = await ruleOf(id, await ask(id))
    rules = new Map([...rules, [id, rule]])
    sheet().textContent = [...rules.values()].join('\n')
  } catch (error) {
    console.error('봇 얼굴을 그리지 못했습니다:', error)
  }
}))
