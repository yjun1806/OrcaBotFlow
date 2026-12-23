import { get, type Reader, READS } from '../orca/reads.ts'
import type { RawChat } from '../orca/shapes.ts'
import type { Bot, Letter } from '../types.ts'
import { put } from '../util/maps.ts'
import { messageOf, once } from '../util/run.ts'
import { type Heard, heardIn, joinLines, type Line, linesOf, markLines } from '../work/heard.ts'
import type { BotLists } from '../work/lists.ts'
import { type Plans, readPlans } from '../work/plans.ts'

// 봇이 들은 말은 기억만 하고 파일로 남기지 않는다. Orca는 최근 100개만 주므로, 바쁜 봇에게 한 말은 한 시간도 안 돼 밀려난다.
const LIMIT = 100, CHATS = 2 // Home 대화와, 요즘 가장 많이 쓴 다른 대화 하나
const REST_MS = 10_000 // 대화가 움직여도 이보다 자주 다시 읽지 않는다
const FORGET_MS = 24 * 3_600_000, PAGES = 100
/** marked는 어느 메시지 목록까지 보고 시각을 적었는지다. */
type Page = { read: number; checked: number; moved: string; lines: Line[]; marked: string }
let pages: ReadonlyMap<string, Page> = new Map()
const store = (id: string, page: Page, now: number): Page => {
  pages = new Map([...put(pages, id, page)].filter(([, item]) => now - item.checked < FORGET_MS).sort((a, b) => a[1].checked - b[1].checked).slice(-PAGES))
  return page
}

const movedAt = (chat: RawChat) => String(chat.lastActivityAt ?? '')
const pickChats = (chats: readonly RawChat[]) => [...chats].sort((a, b) => Number(!!b.home) - Number(!!a.home) || movedAt(b).localeCompare(movedAt(a), 'en', { numeric: true })).slice(0, CHATS)
type Where = { bot: string; host: string; planned: Plans }
/** 대화가 움직인 때만 다시 읽는다. 예약을 못 읽은 동안에는 새로 온 말이 사람의 말인지 알 수 없어 미룬다. */
const readPage = async ({ bot, host, planned }: Where, chat: RawChat, now: number, read: Reader): Promise<void> => {
  const old = pages.get(chat.id), moved = movedAt(chat)
  if (old?.moved === moved) return void store(chat.id, { ...old, checked: now }, now)
  if (!planned.ok || (old && now - old.read < REST_MS)) return
  try {
    const fresh = linesOf(await read(READS.chat(chat.id, LIMIT), host), { bot, chat: chat.id, plans: planned.known, runs: planned.runs })
    store(chat.id, { read: now, checked: now, moved, marked: '', lines: joinLines(old?.lines ?? [], fresh, old?.checked ?? null, now) }, now)
  } catch (error) {
    console.error('봇이 들은 말을 읽지 못했습니다:', messageOf(error))
  }
}

type From = { bot: Pick<BotLists, 'id' | 'host' | 'chats'>; planned: Plans; letters: readonly Letter[] }
/** 이미 기억하는 것. 기다리지 않는다. */
export const heardNow = ({ bot, letters }: From, now = Date.now()): Heard[] => {
  const marked = `${letters.length} ${letters[0]?.id ?? ''}`, place = (item: Heard) => item.at ?? item.after ?? 0
  return pickChats(bot.chats).flatMap((chat) => {
    const page = pages.get(chat.id)
    if (!page) return []
    const lines = page.marked === marked ? page.lines : store(chat.id, { ...page, marked, lines: markLines(page.lines, letters) }, now).lines
    return heardIn(lines, bot.id, chat.id)
  }).sort((a, b) => place(a) - place(b))
}
const refresh = ({ bot, planned }: Omit<From, 'letters'>, now: number, read: Reader) => Promise.all(pickChats(bot.chats).map((chat) => once(`heard ${chat.id}`, () => readPage({ bot: bot.id, host: bot.host, planned }, chat, now, read))))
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
