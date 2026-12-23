import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import * as z from 'zod/mini'
import { app } from '../orca/app.ts'
import { call } from '../orca/link.ts'
import type { Face } from '../types.ts'
import { put } from '../util/maps.ts'
import { messageOf, once } from '../util/run.ts'

// 봇의 얼굴은 orca 명령이 알려 주지 않아, 그 명령이 쓰는 연결 모듈로 읽기만 한다.
// 공개된 약속이 아니므로 Orca가 바뀌어 읽지 못하면 얼굴 대신 이름 첫 글자를 보여 준다.
const KEEP_MS = 60_000
const LOOKS = z.object({ bots: z.array(z.object({ id: z.string(), avatar: z.nullish(z.string()), avatarColor: z.catch(z.nullish(z.string().check(z.regex(/^#[0-9a-f]{6}$/))), null) })) })
const PICTURE = z.object({ png: z.nullish(z.string()) })
const BASE_COLOR = '#b3dbf4' // Orca의 캐릭터 그림에 칠해진 기본 배경색

export type Look = { avatar: string; color: string }
let kept: ReadonlyMap<string, { until: number; looks: ReadonlyMap<string, Look> }> = new Map()
/** 이미 아는 얼굴. 기다리지 않는다. */
export const looksNow = (host: string): ReadonlyMap<string, Look> => kept.get(host)?.looks ?? new Map()
/** 한 컴퓨터에 있는 봇마다 사용자가 정한 얼굴. */
export const looksOf = async (host: string): Promise<ReadonlyMap<string, Look>> => {
  const old = kept.get(host)
  return old && Date.now() < old.until ? old.looks : once(`looks ${host}`, () => readLooks(host))
}
const readLooks = async (host: string): Promise<ReadonlyMap<string, Look>> => {
  const old = kept.get(host)
  const looks: ReadonlyMap<string, Look> = await call('bots.list', undefined, host).then((result) => new Map(LOOKS.parse(result).bots.map(({ id, avatar, avatarColor }) => [id, { avatar: avatar ?? '', color: avatarColor ?? '' }]))).catch((error: unknown) => {
    console.error('봇 얼굴을 읽지 못했습니다:', messageOf(error))
    return old?.looks ?? new Map<string, Look>()
  })
  kept = put(kept, host, { until: Date.now() + KEEP_MS, looks })
  return looks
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
