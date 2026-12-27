import { get, type Reader, READS } from '../orca/reads.ts'
import type { RawChat, RawSession, RawTalk } from '../orca/shapes.ts'
import { type Moved, quiet, type Signal } from '../orca/signal.ts'
import type { Doing, Lang, Live, Work } from '../types.ts'
import { only, put } from '../util/maps.ts'
import { mask } from '../util/text.ts'
import { askedOf, type Handed, handedIn, moreOf, type Plan, type Run, watcher } from './asked.ts'
import { helpersOf, waitingOn } from './helpers.ts'
import { type BotLists, isMates } from './lists.ts'
import { askedIn, liveChat, needsHuman } from './live.ts'

let watches: ReadonlyMap<string, ReturnType<typeof watcher>> = new Map() // 컴퓨터마다 따로 지켜본다
export const watchOf = (host: string): ReturnType<typeof watcher> => {
  const old = watches.get(host)
  if (old) return old
  const made = watcher()
  watches = put(watches, host, made)
  return made
}

const KEEP_MS = 120_000 // 이만큼 다시 읽지 않은 대화는 멈춘 것이라 버린다. 수로 자르면 그보다 많은 대화가 일할 때 매번 모두 다시 읽는다
let talks: ReadonlyMap<string, { at: number; mark: number | null; read: RawTalk }> = new Map()
/** 대화의 끝부분. 앞서 읽은 뒤로 달라지지 않았으면 그것을 쓴다. */
const readTalk = async (chat: string, host: string, mark: Moved | null, ask: Reader): Promise<RawTalk | null> => {
  const old = talks.get(chat), now = Date.now()
  if (old && quiet(old, mark, now)) return old.read
  const read = await ask(READS.chat(chat), host).catch(() => null)
  if (read) talks = only(put(talks, chat, { at: now, mark: mark?.rev ?? null, read }), ({ at }) => now - at < KEEP_MS)
  return read
}

/** handed는 다른 대화가 맡긴 일의 머리말이다. */
export type LiveTalk = Omit<Work, 'by' | 'got' | 'root'> & Pick<Live, 'run'> & { kind: 'chat'; bot: string; host: string; dispatch: null; sign: string | null; source?: null; handed?: Handed | null }
type Talk = { bot: Pick<BotLists, 'id' | 'host'>; chat: RawChat; session: RawSession }
/** 봇이 사람이나 예약에게 직접 받은 일. 읽은 대화는 seen에도 알린다. */
export const readChat = async ({ bot, chat, session }: Talk, { known, runs }: { known: readonly Plan[]; runs: readonly Run[] }, lang: Lang, seen: (chat: string, read: RawTalk) => void = () => {}, signal: Signal | null = null, ask: Reader = get): Promise<LiveTalk> => {
  const read = await readTalk(chat.id, bot.host, signal?.of(chat.id) ?? null, ask)
  if (read) seen(chat.id, read)
  const watch = watchOf(bot.host), where = { plans: known, runs, bot: bot.id, chat: chat.id }
  const heard = askedOf({ ...where, texts: read ? askedIn(read) : [] }) ?? watch.recall(chat.id, askedOf({ ...where, texts: [chat.lastAsked] }))
  const asked = heard?.kind === 'direct' && !heard.mine && isMates(chat) ? { ...heard, kind: 'message' as const } : heard
  // 메시지는 자주 와서 그때마다 새 시작으로 보지 않는다.
  const at = asked && ['schedule', 'direct'].includes(asked.kind) ? asked.at ?? watch.startOf({ bot: bot.id, chat: chat.id, asked }, Date.now()) : null
  const title = asked && (chat.home || asked.kind === 'schedule') ? asked.title : chat.home ? '' : mask(chat.title)
  const moved = signal?.at(chat.id) ?? session.updatedAt ?? null
  const live: Live = liveChat(read ?? { entries: [] }, moved, lang) // 대화를 읽을 수 없는 에이전트도 일하는 중인 것은 Orca가 안다
  const sure = asked && (!asked.long || at !== null) // 긴 말은 지켜보던 중에 들어온 것만 사람이 시킨 일로 본다
  const helpers = helpersOf(signal, chat.id), doing: Doing | null = needsHuman(session.state) ? { kind: 'blocked', since: moved } : waitingOn(live.doing, helpers, !!signal?.behind(chat.id))
  return { ...live, doing, helpers, id: chat.id, bot: bot.id, host: bot.host, kind: 'chat', title, home: !!chat.home, agent: session.agent ?? '', where: '', state: 'working', at, dispatch: null, sign: sure ? asked.sign ?? null : null, handed: watch.task(chat.id, handedIn([...(read ? askedIn(read) : []), chat.lastAsked])), asked: sure ? { kind: asked.kind, text: asked.text, body: moreOf(asked), ...(asked.pictures ? { pictures: asked.pictures } : {}), ...(asked.reply ? { reply: true } : {}) } : null }
}
