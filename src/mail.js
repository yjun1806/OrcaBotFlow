import { letterOf } from './handoffs.js'
import { READS, get } from './orca.js'

const HOUR = 3_600_000, KEEP = 3_000 // 아무리 많아도 이만큼만 둔다
const FIRST = 300, NEW = [6, 100, KEEP], BACK = [1_000, KEEP] // 새 메시지는 몇 개뿐이라 조금만 받아 보고, 아는 메시지까지 닿지 않으면 더 받는다
let boxes = new Map() // 컴퓨터마다 { letters: 새것이 앞, ids, whole: 더 오래된 것이 없음 }
let filling = new Set()

const store = (host, letters, whole) => {
  boxes = new Map([...boxes, [host, { letters, ids: new Set(letters.map((letter) => letter.id)), whole }]])
  return letters
}
const receive = async (host, limit, read) => (await read(READS.inbox(limit), host)).messages.map(letterOf)
const merge = (old, found) => [...found.filter((letter) => !old.ids.has(letter.id)), ...old.letters].sort((a, b) => b.at - a.at).slice(0, KEEP)

/** 한 컴퓨터의 최근 메시지. 바뀐 것이 없으면 같은 목록을 돌려준다. */
export const readMail = async (host, read = get) => {
  if (!boxes.has(host)) {
    const letters = await receive(host, FIRST, read)
    return store(host, letters, letters.length < FIRST)
  }
  for (const limit of NEW) {
    const found = await receive(host, limit, read), old = boxes.get(host)
    if (found.every((letter) => old.ids.has(letter.id))) return old.letters
    if (found.length < limit || limit === KEEP || found.some((letter) => old.ids.has(letter.id))) return store(host, merge(old, found), old.whole)
  }
}

/** since까지 거슬러 올라가도록 오래된 메시지를 채우고, 그보다 한참 오래된 것은 버린다. */
export const reachBack = async (host, since, read = get) => {
  const box = boxes.get(host), oldest = box?.letters.at(-1)?.at ?? 0
  if (!box || filling.has(host)) return
  if (oldest <= since || box.whole) {
    const needed = box.letters.filter((letter, i) => i < FIRST || letter.at > since - HOUR)
    if (box.letters.length - needed.length > FIRST) store(host, needed, false)
    return
  }
  filling = new Set([...filling, host])
  try {
    const limit = BACK.find((size) => size > box.letters.length) ?? KEEP, found = await receive(host, limit, read)
    store(host, merge(boxes.get(host), found), found.length < limit || limit === KEEP)
  } finally {
    filling = new Set([...filling].filter((item) => item !== host))
  }
}
/** 이미 받아 둔 메시지. */
export const mailOf = (host) => boxes.get(host)?.letters ?? []
