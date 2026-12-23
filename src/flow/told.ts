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
type Page = { read: number; checked: number; moved: string; lines: Line[]; letters: readonly Letter[] | null }
let pages: ReadonlyMap<string, Page> = new Map()

const movedAt = (chat: RawChat) => String(chat.lastActivityAt ?? '')
type Where = { bot: string; host: string; planned: Plans }
/** 대화가 움직인 때만 다시 읽는다. */
const readPage = async ({ bot, host, planned }: Where, chat: RawChat, now: number, read: Reader): Promise<Page | null> => {
  const old = pages.get(chat.id) ?? null
  if (old && old.moved !== movedAt(chat) && now - old.read < REST_MS) return old
  try {
    const page: Page = old?.moved === movedAt(chat) ? { ...old, checked: now } : {
      read: now, checked: now, moved: movedAt(chat), letters: null,
      lines: joinLines(old?.lines ?? [], linesOf(await read(READS.chat(chat.id, LIMIT), host), { bot, chat: chat.id, plans: planned.known, runs: planned.runs }), old?.checked ?? null, now)
    }
    pages = put(pages, chat.id, page)
    return page
  } catch (error) {
    console.error('봇이 들은 말을 읽지 못했습니다:', messageOf(error))
    return old
  }
}

type From = { bot: Pick<BotLists, 'id' | 'host' | 'chats'>; planned: Plans; letters: readonly Letter[] | null }
/** 봇 하나가 사람에게 직접 들은 말. 오래된 것이 앞이다. */
export const readHeard = async ({ bot, planned, letters }: From, now = Date.now(), read: Reader = get): Promise<Heard[]> => {
  const chats = [...bot.chats].sort((a, b) => Number(!!b.home) - Number(!!a.home) || movedAt(b).localeCompare(movedAt(a), 'en', { numeric: true })).slice(0, CHATS)
  const found = await Promise.all(chats.map(async (chat) => {
    const page = await once(`heard ${chat.id}`, () => readPage({ bot: bot.id, host: bot.host, planned }, chat, now, read))
    if (!page || !letters) return []
    if (page.letters === letters) return heardIn(page.lines, bot.id, chat.id)
    const lines = markLines(page.lines, letters)
    pages = put(pages, chat.id, { ...page, lines, letters })
    return heardIn(lines, bot.id, chat.id)
  }))
  const place = (item: Heard) => item.at ?? item.after ?? 0
  return found.flat().sort((a, b) => place(a) - place(b))
}

/** 화면을 닫아 둔 동안에도 가끔 읽어, 그 사이에 한 말이 밀려나기 전에 기억한다. */
export const keepHeard = async ({ id, name, host }: Bot, read: Reader = get): Promise<void> => {
  const [{ chats }, planned] = await Promise.all([read(READS.chats({ id, name }), host), readPlans(host)])
  await readHeard({ bot: { id, host, chats: chats.filter((chat) => !chat.closed) }, planned, letters: null }, Date.now(), read)
}
