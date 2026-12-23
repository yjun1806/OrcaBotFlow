import { get, type Reader, READS } from '../orca/reads.ts'
import type { Letter } from '../types.ts'
import { add, put, without } from '../util/maps.ts'
import { letterOf } from './handoffs.ts'

const HOUR = 3_600_000, KEEP = 3_000 // 아무리 많아도 이만큼만 둔다
const FIRST = 300, NEW = [6, 100, KEEP], BACK = [1_000, KEEP] // 새 메시지는 몇 개뿐이라 조금만 받아 보고, 아는 메시지까지 닿지 않으면 더 받는다
type Box = { letters: Letter[]; ids: ReadonlySet<string>; whole: boolean }
let boxes: ReadonlyMap<string, Box> = new Map() // 컴퓨터마다 { letters: 새것이 앞, ids, whole: 더 오래된 것이 없음 }
let filling: ReadonlySet<string> = new Set()

const store = (host: string, letters: Letter[], whole: boolean): Letter[] => {
  boxes = put(boxes, host, { letters, ids: new Set(letters.map((letter) => letter.id)), whole })
  return letters
}
const receive = async (host: string, limit: number, read: Reader) => (await read(READS.inbox(limit), host)).messages.map(letterOf)
const merge = (old: Box, found: readonly Letter[]) => [...found.filter((letter) => !old.ids.has(letter.id)), ...old.letters].sort((a, b) => b.at - a.at).slice(0, KEEP)

/** 한 컴퓨터의 최근 메시지. 바뀐 것이 없으면 같은 목록을 돌려준다. */
export const readMail = async (host: string, read: Reader = get): Promise<Letter[]> => {
  const box = boxes.get(host)
  if (!box) {
    const letters = await receive(host, FIRST, read)
    return store(host, letters, letters.length < FIRST)
  }
  for (const limit of NEW) {
    const found = await receive(host, limit, read), old = boxes.get(host) ?? box
    if (found.every((letter) => old.ids.has(letter.id))) return old.letters
    if (found.length < limit || limit === KEEP || found.some((letter) => old.ids.has(letter.id))) return store(host, merge(old, found), old.whole)
  }
  return mailOf(host)
}

/** since까지 거슬러 올라가도록 오래된 메시지를 채우고, 그보다 한참 오래된 것은 버린다. */
export const reachBack = async (host: string, since: number, read: Reader = get): Promise<void> => {
  const box = boxes.get(host), oldest = box?.letters.at(-1)?.at ?? 0
  if (!box || filling.has(host)) return
  if (oldest <= since || box.whole) {
    const needed = box.letters.filter((letter, i) => i < FIRST || letter.at > since - HOUR)
    if (box.letters.length - needed.length > FIRST) store(host, needed, false)
    return
  }
  filling = add(filling, host)
  try {
    const limit = BACK.find((size) => size > box.letters.length) ?? KEEP, found = await receive(host, limit, read)
    store(host, merge(boxes.get(host) ?? box, found), found.length < limit || limit === KEEP)
  } finally {
    filling = without(filling, host)
  }
}
/** 이미 받아 둔 메시지. */
export const mailOf = (host: string): Letter[] => boxes.get(host)?.letters ?? []
