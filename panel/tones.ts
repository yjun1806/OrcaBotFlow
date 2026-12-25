import { MORE } from './layout.ts'
// 줄의 색은 봇의 얼굴에서 가장 눈에 띄는 색이다. 얼굴이 곧 범례라, 선만 보아도 어느 봇의 일인지 안다.
/** OKLCH 색. h는 도(°)로 적는다. */
export type Shade = { l: number; c: number; h: number }
type Lab = readonly [number, number, number]

const linear = (value: number) => { const v = value / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
const labOf = (red: number, green: number, blue: number): Lab => {
  const [r, g, b] = [linear(red), linear(green), linear(blue)] as const
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
}
const chroma = ([, a, b]: Lab) => Math.hypot(a, b)
const hue = ([, a, b]: Lab) => (Math.atan2(b, a) * 180 / Math.PI + 360) % 360
const apart = (one: Lab, two: Lab) => Math.hypot(one[0] - two[0], one[1] - two[1], one[2] - two[2])
const shadeOf = (lab: Lab): Shade => ({ l: lab[0], c: chroma(lab), h: hue(lab) })
/** 진한 점일수록 크게 치는 평균. */
const blend = (list: readonly Lab[]): Lab => {
  const sum = list.reduce((total, lab) => total + chroma(lab), 0) || 1, part = (i: 0 | 1 | 2) => list.reduce((total, lab) => total + lab[i] * chroma(lab), 0) / sum
  return [part(0), part(1), part(2)]
}

const VIVID = 0.05, BINS = 24, NEAR_BACK = 0.06, SHARE = 0.05 // 색으로 칠 만큼 진한 정도, 색상환을 나누는 칸, 배경으로 볼 거리, 후보가 되는 데 필요한 넓이
/** 그림의 가장자리에서 가장 넓은 색. 캐릭터는 배경색이 모두 같아, 배경을 빼지 않으면 모든 봇이 같은 색이 된다. */
const backOf = (edge: readonly Lab[]): Lab | null => {
  const [best] = edge.map((lab) => ({ lab, count: edge.filter((other) => apart(lab, other) < NEAR_BACK).length })).sort((a, b) => b.count - a.count)
  return best && best.count > edge.length * 0.35 ? best.lab : null
}
/** 그림에서 눈에 띄는 색을 큰 것부터 고른다. 배경색은 5분의 1로 치므로, 그림에 뚜렷한 색이 없을 때만 앞에 온다. 배경에도 색이 없는 회색 얼굴이면 그 회색을 쓴다. */
export const shadesIn = (pixels: Uint8ClampedArray, side: number): Shade[] => {
  const at = (x: number, y: number): Lab | null => { const i = (y * side + x) * 4; return (pixels[i + 3] ?? 0) > 127 ? labOf(pixels[i] ?? 0, pixels[i + 1] ?? 0, pixels[i + 2] ?? 0) : null }
  const spots = Array.from({ length: side * side }, (_, i) => ({ x: i % side, y: Math.floor(i / side) })), rim = Math.round(side / 24)
  const pick = (list: typeof spots) => list.flatMap(({ x, y }) => { const lab = at(x, y); return lab ? [lab] : [] })
  const all = pick(spots), back = backOf(pick(spots.filter(({ x, y }) => x === rim || y === rim || x === side - 1 - rim || y === side - 1 - rim)))
  const shape = back ? all.filter((lab) => apart(lab, back) >= NEAR_BACK) : all, front = shape.filter((lab) => chroma(lab) > VIVID)
  const binOf = (lab: Lab) => Math.floor(hue(lab) / 360 * BINS) % BINS, gap = (one: number, two: number) => Math.min(Math.abs(one - two), BINS - Math.abs(one - two))
  const peaks = (left: readonly Lab[]): Lab[][] => {
    const weights = Array.from({ length: BINS }, (_, bin) => left.reduce((sum, lab) => sum + (gap(binOf(lab), bin) <= 1 ? chroma(lab) : 0), 0)), top = weights.indexOf(Math.max(...weights)), found = left.filter((lab) => gap(binOf(lab), top) <= 1)
    return !found.length || found.length < all.length * SHARE ? [] : [found, ...peaks(left.filter((lab) => gap(binOf(lab), top) > 2))]
  }
  const own = peaks(front).map((list) => ({ shade: shadeOf(blend(list)), weight: list.length * chroma(blend(list)) }))
  const behind = back && chroma(back) > VIVID * 0.8 ? [{ shade: shadeOf(back), weight: (all.length - shape.length) * chroma(back) / 5 }] : []
  const found = [...own, ...behind].sort((a, b) => b.weight - a.weight).map(({ shade }) => shade)
  return found.length || !shape.length ? found : [shadeOf(blend(shape))]
}

const GRAY = 0.035 // 이보다 옅으면 회색 얼굴이다. 진하게 올리면 얼굴에 없는 색이 된다
const within = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))
/** 두 테마의 바탕에서 보이면서 부담스럽지 않은 밝기로 맞춘다. 색상은 그대로 둔다. */
const fit = ({ l, c, h }: Shade, dark: boolean): Shade => ({ l: dark ? within(l, 0.68, 0.82) : within(l, 0.6, 0.74), c: c < GRAY ? c : within(c, 0.1, 0.17), h })
const SPARE: readonly Shade[] = [255, 145, 350, 290, 215, 15, 110, 320].map((h) => ({ l: 0.67, c: 0.14, h })) // 얼굴에 색이 없거나 같은 얼굴이 여럿일 때 쓴다
const CLOSE = 0.055
/** 얼굴의 색과 닮았지만 구별되는 색. 색상을 조금씩 돌리고, 그래도 겹치면 밝기를 바꾼다. */
const kin = (shade: Shade | undefined): Shade[] => (!shade ? [] : shade.c < GRAY ? [0.62, 0.74].map((l) => ({ ...shade, l })) : [25, -25, 45, -45].map((turn) => ({ ...shade, h: (shade.h + turn + 360) % 360 })))
const place = (shade: Shade): Lab => { const { l, c, h } = fit(shade, false), turn = h * Math.PI / 180; return [l, c * Math.cos(turn), c * Math.sin(turn)] }
/** 한 그룹의 봇에게 색을 하나씩 준다. 앞선 봇과 거의 같은 색이면 그 얼굴의 다음 색이나 얼굴과 닮은 색을 주고, 그것도 다 쓰였으면 겹치더라도 제 얼굴의 색을 준다. 얼굴에 색이 없는 봇만 남은 색을 받는다. */
export const share = (ids: readonly string[], shades: ReadonlyMap<string, readonly Shade[]>): ReadonlyMap<string, Shade> => ids.reduce<ReadonlyMap<string, Shade>>((given, id) => {
  const own = shades.get(id)
  if (!own) return given
  const free = (own.length ? [...own, ...kin(own[0])] : SPARE).find((shade) => [...given.values()].every((other) => apart(place(shade), place(other)) >= CLOSE)) ?? own[0] ?? SPARE[given.size % SPARE.length]
  return free ? new Map([...given, [id, free]]) : given
}, new Map())

type Team = { id: string; bots: readonly string[] }
type Around = { id: string; outside: readonly { id: string }[]; items?: readonly { bot: string }[] }
/** 색을 함께 나눌 봇들. 업무를 나눠 맡은 다른 봇은 제 그룹에서 고른 색을 그대로 쓰고, 어느 그룹에도 없으면 처음 나온 그룹에서 색을 받는다. */
export const palettesOf = (teams: readonly Team[], groups: readonly Around[]): string[][] => {
  const near = teams.map(({ id, bots }) => [...bots, ...(groups.find((group) => group.id === id)?.outside.map((bot) => bot.id) ?? [])]), placed = new Set(near.flat())
  const first = new Map(groups.flatMap(({ id, items }) => (items ?? []).flatMap(({ bot }) => (placed.has(bot) ? [] : [[bot, id] as const]))).toReversed())
  return near.map((bots, i) => [...new Set([...bots, ...[...first].flatMap(([bot, group]) => (group === teams[i]?.id ? [bot] : []))])])
}

const nameOf = (id: string) => `--tone-${id.replace(/[^\w-]/g, '_')}`
/** 얼굴을 아직 받지 못한 봇은 회색이다. 여러 봇을 모은 줄은 줄기와 같은 색이다. 받으면 화면을 다시 그리지 않아도 색이 바뀐다. */
export const tone = (id: string): string => id === MORE ? 'var(--trunk)' : `var(${nameOf(id)}, var(--pass))`
/** 두 테마의 색을 적은 스타일. */
export const rulesOf = (given: ReadonlyMap<string, Shade>): string => {
  const list = (dark: boolean) => [...given].map(([id, shade]) => { const { l, c, h } = fit(shade, dark); return `${nameOf(id)}:oklch(${l.toFixed(3)} ${c.toFixed(3)} ${h.toFixed(1)})` }).join(';')
  return given.size ? `:root{${list(false)}}:root.dark{${list(true)}}` : ''
}
