import type { Bot, Face } from '../src/types.ts'

// 얼굴은 한 번만 받아 작게 줄여 둔다. 화면의 모든 얼굴이 규칙 하나를 함께 쓴다.
const PIXELS = 96
let looks: ReadonlyMap<string, string> = new Map()
let rules: ReadonlyMap<string, string> = new Map()
const sheet = () => document.getElementById('faces') ?? document.head.appendChild(Object.assign(document.createElement('style'), { id: 'faces' }))
const shrink = async (src: string) => {
  const image = Object.assign(new Image(), { src })
  await image.decode()
  const canvas = Object.assign(document.createElement('canvas'), { width: PIXELS, height: PIXELS }), pen = canvas.getContext('2d')
  if (!pen) return src
  pen.imageSmoothingQuality = 'high'
  pen.drawImage(image, 0, 0, PIXELS, PIXELS)
  return canvas.toDataURL('image/png')
}
const ruleOf = async (id: string, { image, emoji }: Face) => {
  const spot = `.avatar[data-bot="${CSS.escape(id)}"]`
  if (image) return `${spot}{background:url(${await shrink(image)}) center/cover}${spot} b{display:none}`
  return emoji ? `${spot} b{font-size:0}${spot} b::before{content:${JSON.stringify(emoji)};font-size:calc(var(--size) * .6)}` : ''
}
export const loadFaces = async (list: readonly Pick<Bot, 'id' | 'look'>[], ask: (id: string) => Promise<Face>): Promise<void> => { await Promise.all(list.filter(({ id, look }) => look && looks.get(id) !== look).map(async ({ id, look }) => {
  looks = new Map([...looks, [id, look]])
  try {
    const rule = await ruleOf(id, await ask(id))
    rules = new Map([...rules, [id, rule]])
    sheet().textContent = [...rules.values()].join('\n')
  } catch (error) {
    console.error('봇 얼굴을 그리지 못했습니다:', error)
  }
})) }
