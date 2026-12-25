import { offsetOf } from '../orca/clock.ts'
import { get, type Reader, READS } from '../orca/reads.ts'
import { type Signal, still } from '../orca/signal.ts'
import type { Letter } from '../types.ts'
import { add, put, without } from '../util/maps.ts'
import { letterOf } from './handoffs.ts'

const HOUR = 3_600_000, KEEP = 3_000 // 아무리 많아도 이만큼만 둔다
const FIRST = 300, NEW = [6, 100], BACK = [1_000, KEEP] // 새 메시지는 몇 개뿐이라 조금만 받아 본다. 많이 받는 것은 뒤에서 한다
const REST_MS = 600_000, FIRST_REST_MS = 60_000 // 많이 받는 요청은 느린 회선에서 끝나지 않을 수 있다. 실패하면 이만큼 지난 뒤에 다시 묻는다
/** 새것이 앞이다. whole은 더 오래된 것이 없음, gap은 한꺼번에 많이 와서 아직 비어 있는 곳 바로 뒤의 메시지, clock은 읽을 때 맞춘 시계 차이다. */
type Box = { letters: Letter[]; ids: ReadonlySet<string>; whole: boolean; gap: string | null; clock: number }
let boxes: ReadonlyMap<string, Box> = new Map() // 컴퓨터마다 하나
let filling: ReadonlySet<string> = new Set()
let resting: ReadonlyMap<string, number> = new Map()
// 메시지를 보내는 것도 에이전트가 하는 일이라, 달라진 에이전트가 없으면 새 메시지도 없다. 누가 일을 시작하거나 멈추면 곧바로, 하던 일을 하는 동안에는 조금 드물게 읽는다.
const BUSY_MS = 9_000
let checked: ReadonlyMap<string, { at: number; mark: number; turn: number }> = new Map()

const rests = (host: string, now: number) => (resting.get(host) ?? 0) > now
const store = (host: string, letters: Letter[], { whole, gap = null }: Pick<Box, 'whole'> & Partial<Pick<Box, 'gap'>>): Letter[] => {
  boxes = put(boxes, host, { letters, ids: new Set(letters.map((letter) => letter.id)), whole, gap, clock: offsetOf(host) })
  return letters
}
const receive = async (host: string, limit: number, read: Reader) => {
  const { messages } = await read(READS.inbox(limit), host)
  return { found: messages.flatMap((item) => (item ? [letterOf(item)] : [])), last: messages.length < limit } // last: 더 오래된 것이 없음
}
/** 많이 받는다. 실패하면 한동안 쉰다. */
const receiveMany = (host: string, limit: number, read: Reader, now: number, rest: number) => receive(host, limit, read).catch((error: unknown) => { resting = put(resting, host, now + rest); throw error })
const merge = (old: Box, found: readonly Letter[]) => [...found.filter((letter) => !old.ids.has(letter.id)), ...old.letters].sort((a, b) => b.at - a.at).slice(0, KEEP)

/** 한 컴퓨터의 최근 메시지. 바뀐 것이 없으면 같은 목록을 돌려준다. */
export const readMail = async (host: string, read: Reader = get, signal: Signal | null = null, now = Date.now()): Promise<Letter[]> => {
  const old = checked.get(host)
  if (boxes.has(host) && signal && old && (still(old, signal, now) || (old.turn === signal.turn && now - old.at < BUSY_MS))) return mailOf(host)
  const letters = await update(host, read, now)
  if (signal) checked = put(checked, host, { at: now, mark: signal.rev, turn: signal.turn })
  return letters
}
const update = async (host: string, read: Reader, now: number): Promise<Letter[]> => {
  const box = boxes.get(host)
  if (!box || box.clock !== offsetOf(host)) {
    if (rests(host, now)) return mailOf(host)
    const { found, last } = await receiveMany(host, FIRST, read, now, FIRST_REST_MS)
    return store(host, found, { whole: last })
  }
  let latest: readonly Letter[] = []
  for (const limit of NEW) {
    const { found, last } = await receive(host, limit, read), old = boxes.get(host) ?? box
    if (found.every((letter) => old.ids.has(letter.id))) return old.letters
    if (last || found.some((letter) => old.ids.has(letter.id))) return store(host, merge(old, found), old)
    latest = found
  }
  // 아는 메시지까지 닿지 않았다. 새것부터 쓰고, 사이에 빈 것은 reachBack이 채운다.
  const old = boxes.get(host) ?? box, near = old.letters[0]?.id ?? null
  return store(host, merge(old, latest), { whole: old.whole && !!near, gap: old.gap ?? near })
}

/** since까지 거슬러 올라가도록 오래된 메시지와 사이에 빈 것을 채우고, 그보다 한참 오래된 것은 버린다. */
export const reachBack = async (host: string, since: number, read: Reader = get, now = Date.now()): Promise<void> => {
  const box = boxes.get(host), oldest = box?.letters.at(-1)?.at ?? 0
  if (!box || filling.has(host)) return
  if (!box.gap && (oldest <= since || box.whole)) {
    // since보다 앞선 것 하나는 남긴다. 그것까지 버리면 어디까지 읽었는지 몰라 다시 받게 된다.
    const past = box.letters.findIndex((letter) => letter.at <= since - HOUR), needed = past < 0 ? box.letters : box.letters.slice(0, Math.max(FIRST, past + 1))
    if (box.letters.length - needed.length > FIRST) store(host, needed, { whole: false })
    return
  }
  if (rests(host, now)) return
  filling = add(filling, host)
  try {
    for (const limit of box.gap ? BACK : [BACK.find((size) => size > box.letters.length) ?? KEEP]) {
      const { found, last } = await receiveMany(host, limit, read, now, REST_MS), old = boxes.get(host) ?? box, end = last || limit === KEEP
      const gap = old.gap && !end && !found.some((letter) => letter.id === old.gap) ? old.gap : null
      store(host, merge(old, found), { whole: end || old.whole, gap })
      if (!gap) return
    }
  } finally {
    filling = without(filling, host)
  }
}
/** 이미 받아 둔 메시지. */
export const mailOf = (host: string): Letter[] => boxes.get(host)?.letters ?? []
