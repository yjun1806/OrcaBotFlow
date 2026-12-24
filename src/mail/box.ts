import { get, type Reader, READS } from '../orca/reads.ts'
import { type Signal, still } from '../orca/signal.ts'
import type { Letter } from '../types.ts'
import { add, put, without } from '../util/maps.ts'
import { letterOf } from './handoffs.ts'

const HOUR = 3_600_000, KEEP = 3_000 // 아무리 많아도 이만큼만 둔다
const FIRST = 300, NEW = [6, 100, KEEP], BACK = [1_000, KEEP] // 새 메시지는 몇 개뿐이라 조금만 받아 보고, 아는 메시지까지 닿지 않으면 더 받는다
type Box = { letters: Letter[]; ids: ReadonlySet<string>; whole: boolean }
let boxes: ReadonlyMap<string, Box> = new Map() // 컴퓨터마다 { letters: 새것이 앞, ids, whole: 더 오래된 것이 없음 }
let filling: ReadonlySet<string> = new Set()
// 메시지를 보내는 것도 에이전트가 하는 일이라, 달라진 에이전트가 없으면 새 메시지도 없다. 누가 일을 시작하거나 멈추면 곧바로, 하던 일을 하는 동안에는 조금 드물게 읽는다.
const BUSY_MS = 9_000
let checked: ReadonlyMap<string, { at: number; mark: number; turn: number }> = new Map()

const store = (host: string, letters: Letter[], whole: boolean): Letter[] => {
  boxes = put(boxes, host, { letters, ids: new Set(letters.map((letter) => letter.id)), whole })
  return letters
}
const receive = async (host: string, limit: number, read: Reader) => {
  const { messages } = await read(READS.inbox(limit), host)
  return { found: messages.flatMap((item) => (item ? [letterOf(item)] : [])), last: messages.length < limit } // last: 더 오래된 것이 없음
}
const merge = (old: Box, found: readonly Letter[]) => [...found.filter((letter) => !old.ids.has(letter.id)), ...old.letters].sort((a, b) => b.at - a.at).slice(0, KEEP)

/** 한 컴퓨터의 최근 메시지. 바뀐 것이 없으면 같은 목록을 돌려준다. */
export const readMail = async (host: string, read: Reader = get, signal: Signal | null = null, now = Date.now()): Promise<Letter[]> => {
  const old = checked.get(host)
  if (boxes.has(host) && signal && old && (still(old, signal, now) || (old.turn === signal.turn && now - old.at < BUSY_MS))) return mailOf(host)
  const letters = await update(host, read)
  if (signal) checked = put(checked, host, { at: now, mark: signal.rev, turn: signal.turn })
  return letters
}
const update = async (host: string, read: Reader): Promise<Letter[]> => {
  const box = boxes.get(host)
  if (!box) {
    const { found, last } = await receive(host, FIRST, read)
    return store(host, found, last)
  }
  for (const limit of NEW) {
    const { found, last } = await receive(host, limit, read), old = boxes.get(host) ?? box
    if (found.every((letter) => old.ids.has(letter.id))) return old.letters
    if (last || limit === KEEP || found.some((letter) => old.ids.has(letter.id))) return store(host, merge(old, found), old.whole)
  }
  return mailOf(host)
}

/** since까지 거슬러 올라가도록 오래된 메시지를 채우고, 그보다 한참 오래된 것은 버린다. */
export const reachBack = async (host: string, since: number, read: Reader = get): Promise<void> => {
  const box = boxes.get(host), oldest = box?.letters.at(-1)?.at ?? 0
  if (!box || filling.has(host)) return
  if (oldest <= since || box.whole) {
    // since보다 앞선 것 하나는 남긴다. 그것까지 버리면 어디까지 읽었는지 몰라 다시 받게 된다.
    const past = box.letters.findIndex((letter) => letter.at <= since - HOUR), needed = past < 0 ? box.letters : box.letters.slice(0, Math.max(FIRST, past + 1))
    if (box.letters.length - needed.length > FIRST) store(host, needed, false)
    return
  }
  filling = add(filling, host)
  try {
    const limit = BACK.find((size) => size > box.letters.length) ?? KEEP, { found, last } = await receive(host, limit, read)
    store(host, merge(boxes.get(host) ?? box, found), last || limit === KEEP)
  } finally {
    filling = without(filling, host)
  }
}
/** 이미 받아 둔 메시지. */
export const mailOf = (host: string): Letter[] => boxes.get(host)?.letters ?? []
