import { roomNow } from '../orca/room.ts'
import type { Signal } from '../orca/signal.ts'
import type { BotLists } from '../work/lists.ts'

/** 자기 대화가 사용 한도에 걸려 멈춘 봇. 대화 여럿이 걸렸으면 지금 이어서 할 수 있는 것을, 없으면 Orca의 앱처럼 가장 먼저 풀리는 것을 고른다. */
export const limitsOf = (bots: readonly Pick<BotLists, 'id' | 'host' | 'chats'>[], signal: Signal | null, now: number, room = roomNow) => new Map(bots.map(({ id, host, chats }) => {
  const found = chats.flatMap((chat) => { const limit = signal?.limit(chat.id, now), since = signal?.at(chat.id) ?? null; return limit ? [{ ...limit, since, ...(room({ host, session: chat.id, limit, since }, now) ? { open: true } : {}) }] : [] })
  return [id, found.sort((a, b) => Number(!!b.open) - Number(!!a.open) || a.at - b.at)[0] ?? null] as const
}))
