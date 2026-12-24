import type { Bot, Face } from '../src/types.ts'
import { rulesOf, type Shade, shadesIn, share } from './tones.ts'

// 얼굴은 한 번만 받아 작게 줄여 둔다. 화면의 모든 얼굴이 규칙 하나를 함께 쓴다. 봇의 색도 이때 얼굴에서 고른다.
const PIXELS = 96, SAMPLE = 48
let looks: ReadonlyMap<string, string> = new Map()
let rules: ReadonlyMap<string, string> = new Map()
let shades: ReadonlyMap<string, readonly Shade[]> = new Map()
let teams: readonly (readonly string[])[] = []
const sheet = (id: string) => document.getElementById(id) ?? document.head.appendChild(Object.assign(document.createElement('style'), { id }))
const write = (id: string, css: string) => { const node = sheet(id); if (node.textContent !== css) node.textContent = css }

const board = (side: number, paint: (pen: CanvasRenderingContext2D) => void) => {
  const canvas = Object.assign(document.createElement('canvas'), { width: side, height: side }), pen = canvas.getContext('2d', { willReadFrequently: true })
  if (!pen) throw new Error('그림을 그릴 수 없습니다')
  pen.imageSmoothingQuality = 'high'
  paint(pen)
  return { url: () => canvas.toDataURL('image/png'), shades: () => shadesIn(pen.getImageData(0, 0, side, side).data, side) }
}
const looked = async (id: string, { image, emoji }: Face): Promise<{ rule: string; shades: readonly Shade[] }> => {
  const spot = `.avatar[data-bot="${CSS.escape(id)}"]`
  if (image) {
    const picture = Object.assign(new Image(), { src: image })
    await picture.decode()
    const small = (side: number) => board(side, (pen) => pen.drawImage(picture, 0, 0, side, side))
    return { rule: `${spot}{background:url(${small(PIXELS).url()}) center/cover}${spot} b{display:none}`, shades: small(SAMPLE).shades() }
  }
  if (!emoji) return { rule: '', shades: [] }
  const drawn = board(SAMPLE, (pen) => { pen.font = `${SAMPLE * 0.8}px sans-serif`; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.fillText(emoji, SAMPLE / 2, SAMPLE / 2) })
  return { rule: `${spot} b{font-size:0}${spot} b::before{content:${JSON.stringify(emoji)};font-size:calc(var(--size) * .6)}`, shades: drawn.shades() }
}
/** 그룹마다 봇의 색을 정한다. 같은 그룹에서는 거의 같은 색이 둘 나오지 않는다. */
export const tint = (groups: readonly (readonly string[])[] = teams): void => {
  teams = groups
  write('tones', rulesOf(new Map(groups.flatMap((ids) => [...share(ids, shades)]))))
}
export const loadFaces = async (list: readonly Pick<Bot, 'id' | 'look'>[], ask: (id: string) => Promise<Face>): Promise<void> => { await Promise.all(list.filter(({ id, look }) => looks.get(id) !== look).map(async ({ id, look }) => {
  looks = new Map([...looks, [id, look]])
  const none = { rule: '', shades: [] }, found = look ? await ask(id).then((face) => looked(id, face)).catch((error: unknown) => { console.error('봇 얼굴을 그리지 못했습니다:', error); return none }) : none
  rules = new Map([...rules, [id, found.rule]])
  shades = new Map([...shades, [id, found.shades]])
  write('faces', [...rules.values()].join('\n'))
  tint()
})) }
