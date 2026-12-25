import { get, type Reader, READS } from '../orca/reads.ts'
import type { RawChat, RawTalk } from '../orca/shapes.ts'
import type { Bot, Letter } from '../types.ts'
import { put } from '../util/maps.ts'
import { messageOf, once } from '../util/run.ts'
import { type Heard, heardIn, joinLines, type Line, linesOf, markLines } from '../work/heard.ts'
import { type BotLists, isMates, timeOf } from '../work/lists.ts'
import { type Plans, readPlans } from '../work/plans.ts'

// 봇이 들은 말은 기억만 하고 파일로 남기지 않는다. Orca는 최근 100개만 주므로, 바쁜 봇에게 한 말은 한 시간도 안 돼 밀려난다.
const LIMIT = 100, CHATS = 3 // Home 대화와, 지금 움직이거나 요즘 가장 많이 쓴 다른 대화 둘
const REST_MS = 6_000, STALE_MS = 300_000 // 대화가 움직여도 앞의 것보다 자주 다시 읽지 않고, 움직인 줄 몰라도 뒤의 것마다 한 번은 다시 읽는다
const CHECK_MS = 10_000 // 그대로임을 확인한 때는 이만큼마다 적는다. 새 말이 들어온 때를 좁히는 데만 쓴다
const BUSY_MS = 15_000 // 이 안에 끝부분을 읽은 대화는 지금 움직이는 것이다
const FORGET_MS = 24 * 3_600_000, PAGES = 300 // 봇 100개까지는 읽은 것이 밀려나지 않는다
const TAIL_MS = 3_600_000 // 끝부분은 대화마다 하나씩 쌓이므로 더 일찍 잊는다
/** marked는 어느 메시지 목록까지 보고 시각을 적었는지다. */
type Page = { read: number; checked: number; moved: string; lines: Line[]; marked: string }
let pages: ReadonlyMap<string, Page> = new Map()
const store = (id: string, page: Page, now: number): Page => {
  pages = new Map([...put(pages, id, page)].filter(([, item]) => now - item.checked < FORGET_MS).sort((a, b) => a[1].checked - b[1].checked).slice(-PAGES))
  return page
}

/** 일하는 대화의 끝부분에서 본 마지막 말. Orca의 대화 목록에는 봇이 일하는 중에 끼워 넣은 말이 적히지 않아, 이것이 바뀌어도 대화가 움직인 것으로 본다. */
let tails: ReadonlyMap<string, { sign: string; at: number }> = new Map()
export const noteTail = (chat: string, { entries }: RawTalk, now = Date.now()): void => {
  const last = entries.findLast((entry) => entry.role === 'user' && entry.text)?.text
  tails = new Map([...put(tails, chat, { sign: last ? `${last.length} ${last.slice(0, 80)}` : tails.get(chat)?.sign ?? '', at: now })].filter(([, item]) => now - item.at < TAIL_MS))
}

const movedAt = (chat: RawChat) => String(chat.lastActivityAt ?? ''), keyOf = (chat: RawChat) => `${movedAt(chat)} ${tails.get(chat.id)?.sign ?? ''}`
const busy = (chat: RawChat, now: number) => now - (tails.get(chat.id)?.at ?? 0) < BUSY_MS
const pickChats = (chats: readonly RawChat[], now: number) => chats.filter((chat) => !isMates(chat)).map((chat) => ({ chat, home: Number(!!chat.home), busy: Number(busy(chat, now)), at: timeOf(chat.lastActivityAt) ?? 0 })).sort((a, b) => b.home - a.home || b.busy - a.busy || b.at - a.at).slice(0, CHATS).map(({ chat }) => chat)
type Where = { bot: string; host: string; planned: Plans }
/** 대화가 움직인 때와, 읽은 지 오래된 때만 다시 읽는다. 예약을 못 읽은 동안에는 새로 온 말이 사람의 말인지 알 수 없어 미룬다. */
const readPage = async ({ bot, host, planned }: Where, chat: RawChat, now: number, read: Reader): Promise<void> => {
  const old = pages.get(chat.id), moved = keyOf(chat)
  if (old?.moved === moved && now - old.read < STALE_MS) return void (now - old.checked < CHECK_MS || store(chat.id, { ...old, checked: now }, now))
  if (!planned.ok || (old && now - old.read < REST_MS)) return
  try {
    // 움직인 줄 몰랐는데 새 말이 있으면, 그 말은 마지막으로 확인한 때가 아니라 마지막으로 읽은 때 뒤에 들어온 것이다.
    const last = (old?.moved === moved ? old.read : old?.checked) ?? null, fresh = linesOf(await read(READS.chat(chat.id, LIMIT), host), { bot, chat: chat.id, plans: planned.known, runs: planned.runs })
    store(chat.id, { read: now, checked: now, moved, marked: '', lines: joinLines(old?.lines ?? [], fresh, last, now) }, now)
  } catch (error) {
    console.error('봇이 들은 말을 읽지 못했습니다:', messageOf(error))
  }
}

type From = { bot: Pick<BotLists, 'id' | 'host' | 'chats'>; planned: Plans; letters: readonly Letter[] }
/** 이미 기억하는 것. 기다리지 않는다. */
export const heardNow = ({ bot, letters }: From, now = Date.now()): Heard[] => {
  const marked = `${letters.length} ${letters[0]?.id ?? ''}`, place = (item: Heard) => item.at ?? item.after ?? 0
  return pickChats(bot.chats, now).flatMap((chat) => {
    const page = pages.get(chat.id)
    if (!page) return []
    const lines = page.marked === marked ? page.lines : store(chat.id, { ...page, marked, lines: markLines(page.lines, letters) }, now).lines
    return heardIn(lines, bot.id, chat.id)
  }).sort((a, b) => place(a) - place(b))
}
const refresh = ({ bot, planned }: Omit<From, 'letters'>, now: number, read: Reader) => Promise.all(pickChats(bot.chats, now).map((chat) => once(`heard ${chat.id}`, () => readPage({ bot: bot.id, host: bot.host, planned }, chat, now, read))))
/** 봇 하나가 사람에게 직접 들은 말. 오래된 것이 앞이다. */
export const readHeard = async (from: From, now = Date.now(), read: Reader = get): Promise<Heard[]> => {
  await refresh(from, now, read)
  return heardNow(from, now)
}
/** 그 사이에 한 말이 대화에서 밀려나기 전에 기억한다. */
export const keepHeard = async ({ id, name, host }: Bot, read: Reader = get): Promise<void> => {
  const [{ chats }, planned] = await Promise.all([read(READS.chats({ id, name }), host), readPlans(host)])
  await refresh({ bot: { id, host, chats: chats.filter((chat) => !chat.closed) }, planned }, Date.now(), read)
}
