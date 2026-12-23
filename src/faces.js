import { readFile, readdir, realpath } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { z } from 'zod'
import { CLI } from './orca.js'

// 봇의 얼굴은 orca 명령이 알려 주지 않아, 그 명령이 쓰는 연결 모듈로 읽기만 한다.
// 공개된 약속이 아니므로 Orca가 바뀌어 읽지 못하면 얼굴 대신 이름 첫 글자를 보여 준다.
const KEEP_MS = 60_000
const LOOKS = z.object({ bots: z.array(z.object({ id: z.string(), avatar: z.string().nullish(), avatarColor: z.string().regex(/^#[0-9a-f]{6}$/).nullish().catch(null) })) })
const PICTURE = z.object({ png: z.string().nullish() })
const BASE_COLOR = '#b3dbf4' // Orca의 캐릭터 그림에 칠해진 기본 배경색

let kept = new Map()
const app = async () => join(dirname(await realpath(CLI)), '..', 'app.asar.unpacked', 'out')
/** 다른 컴퓨터의 연결 정보는 orca 명령처럼 이 프로세스에서 바로 읽는다. 따로 띄우는 방식은 플러그인 안에서 파일 위치를 찾지 못한다. */
const load = async () => {
  const from = await app(), use = createRequire(import.meta.url)
  use(join(from, 'shared', 'remote-runtime', 'host-store', 'runtime-environment-store-execution.js')).useInlineEnvironmentStoreForCli()
  return use(join(from, 'cli', 'runtime', 'client.js')).RuntimeClient
}
let client = null
const connect = async (host) => {
  client ??= load()
  const RuntimeClient = await client
  return new RuntimeClient(undefined, 9_000, null, host || null)
}

/** 한 컴퓨터에 있는 봇마다 사용자가 정한 얼굴. */
export const looksOf = async (host) => {
  const old = kept.get(host)
  if (old && Date.now() < old.until) return old.looks
  const looks = await connect(host).then((client) => client.call('bots.list')).then(({ result }) => new Map(LOOKS.parse(result).bots.map(({ id, avatar, avatarColor }) => [id, { avatar: avatar ?? '', color: avatarColor ?? '' }]))).catch((error) => {
    console.error('봇 얼굴을 읽지 못했습니다:', error?.message)
    return old?.looks ?? new Map()
  })
  kept = new Map([...kept, [host, { until: Date.now() + KEEP_MS, looks }]])
  return looks
}

const mascot = async (name, color) => {
  const folder = join(await app(), 'renderer', 'assets'), file = (await readdir(folder)).find((item) => item.startsWith(`${name}-`) && item.endsWith('.svg'))
  if (!file) return null
  const svg = await readFile(join(folder, file), 'utf8')
  return `data:image/svg+xml;base64,${Buffer.from(color ? svg.replaceAll(BASE_COLOR, color) : svg).toString('base64')}`
}

/** 캐릭터는 설치된 Orca의 그림을, 직접 올린 얼굴은 그 봇이 있는 컴퓨터에서 받아 온다. */
export const faceOf = async (id, host) => {
  const { avatar = '', color = '' } = (await looksOf(host)).get(id) ?? {}
  if (!avatar) return { image: null, emoji: null }
  const [kind, value = ''] = avatar.split(':')
  if (kind === 'mascot') return { image: /^[A-Z]\d$/.test(value) ? await mascot(value, color) : null, emoji: null }
  if (kind !== 'upload') return { image: null, emoji: avatar }
  const { png } = PICTURE.parse((await (await connect(host)).call('bots.avatar.read', { botId: id })).result)
  return { image: png ? `data:image/png;base64,${png}` : null, emoji: null }
}
