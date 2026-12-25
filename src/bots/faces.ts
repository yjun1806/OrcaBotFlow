import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import * as z from 'zod/mini'
import { app } from '../orca/app.ts'
import { call } from '../orca/link.ts'
import type { Face, FacePart } from '../types.ts'
import { put } from '../util/maps.ts'
import { messageOf, once } from '../util/run.ts'

// 봇의 얼굴은 orca 명령이 알려 주지 않아, 그 명령이 쓰는 연결 모듈로 읽기만 한다.
// 공개된 약속이 아니므로 Orca가 바뀌어 읽지 못하면 얼굴 대신 이름 첫 글자를 보여 준다.
const KEEP_MS = 60_000, SOON_MS = 5_000 // 봇 기능을 꺼 둔 컴퓨터는 다시 켰는지 자주 본다
const LOOKS = z.object({ botsEnabled: z.catch(z.optional(z.boolean()), undefined), bots: z.array(z.object({ id: z.string(), avatar: z.nullish(z.string()), avatarColor: z.catch(z.nullish(z.string().check(z.regex(/^#[0-9a-f]{6}$/))), null) })) })
const PICTURE = z.object({ png: z.nullish(z.string()) })
const BASE_COLOR = '#b3dbf4' // Orca의 캐릭터 그림에 칠해진 기본 배경색

export type Look = { avatar: string; color: string }
type Seen = { looks: ReadonlyMap<string, Look>; off: boolean }
let kept: ReadonlyMap<string, Seen & { until: number }> = new Map()
/** 이미 아는 얼굴. 기다리지 않는다. */
export const looksNow = (host: string): ReadonlyMap<string, Look> => kept.get(host)?.looks ?? new Map()
/** Orca 설정에서 봇 기능을 꺼 둔 컴퓨터인지. */
export const isOff = (host: string): boolean => !!kept.get(host)?.off
/** 한 컴퓨터에 있는 봇마다 사용자가 정한 얼굴. */
export const looksOf = async (host: string): Promise<ReadonlyMap<string, Look>> => {
  const old = kept.get(host)
  return old && Date.now() < old.until ? old.looks : once(`looks ${host}`, () => readLooks(host))
}
const readLooks = async (host: string): Promise<ReadonlyMap<string, Look>> => {
  const old = kept.get(host)
  const seen: Seen = await call('bots.list', undefined, host).then((result) => {
    const { bots, botsEnabled } = LOOKS.parse(result)
    return { off: botsEnabled === false, looks: new Map(bots.map(({ id, avatar, avatarColor }) => [id, { avatar: avatar ?? '', color: avatarColor ?? '' }])) }
  }).catch((error: unknown) => {
    console.error('봇 얼굴을 읽지 못했습니다:', messageOf(error))
    return { looks: old?.looks ?? new Map<string, Look>(), off: !!old?.off }
  })
  kept = put(kept, host, { until: Date.now() + (seen.off ? SOON_MS : KEEP_MS), ...seen })
  return seen.looks
}

const mascot = async (name: string, color: string): Promise<string | null> => {
  const folder = join(app(), 'renderer', 'assets'), file = (await readdir(folder)).find((item) => item.startsWith(`${name}-`) && item.endsWith('.svg'))
  if (!file) return null
  const svg = await readFile(join(folder, file), 'utf8')
  return `data:image/svg+xml;base64,${Buffer.from(color ? svg.replaceAll(BASE_COLOR, color) : svg).toString('base64')}`
}

/** 캐릭터는 설치된 Orca의 그림을, 직접 올린 얼굴은 그 봇이 있는 컴퓨터에서 받아 온다. */
export const faceOf = async (id: string, host: string): Promise<Face> => {
  const { avatar = '', color = '' } = (await looksOf(host)).get(id) ?? {}
  if (!avatar) return { image: null, emoji: null }
  const [kind, value = ''] = avatar.split(':')
  if (kind === 'mascot') return { image: /^[A-Z]\d$/.test(value) ? await mascot(value, color) : null, emoji: null }
  if (kind !== 'upload') return { image: null, emoji: avatar }
  const { png } = PICTURE.parse(await call('bots.avatar.read', { botId: id }, host))
  return { image: png ? `data:image/png;base64,${png}` : null, emoji: null }
}

const PART = 700_000 // Orca는 화면에 보내는 답을 1MiB까지만 넘긴다
const LARGE = 8, PART_MS = 60_000
let large: ReadonlyMap<string, { image: string; at: number }> = new Map() // 나누어 보내는 중인 얼굴. 여럿을 번갈아 보내도 저마다 처음에 읽은 그림을 끝까지 보낸다
/** 얼굴을 한 번에 보낼 수 있는 만큼씩 나누어 준다. 작은 그림은 한 번에 끝난다. */
export const facePart = async (id: string, from: number, read: () => Promise<Face>): Promise<FacePart> => {
  const old = from ? large.get(id) : undefined, face = old ? { image: old.image, emoji: null } : await read(), { image } = face, end = from + PART, now = Date.now()
  if (!image || image.length <= PART) return face
  const more = end < image.length, rest = [...large].filter(([other, { at }]) => other !== id && now - at < PART_MS)
  large = new Map(more ? [...rest.slice(1 - LARGE), [id, { image, at: now }]] : rest)
  return { emoji: null, image: image.slice(from, end), ...(more ? { next: end } : {}) }
}
