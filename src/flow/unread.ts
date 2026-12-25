import type { Machine } from '../types.ts'

/** 연결하지 못한 컴퓨터의 이름. 명단은 이름으로, 읽다가 실패한 것은 고유 번호로 알려 준다. */
export const offlineIn = (listed: readonly string[], away: readonly string[], machines: readonly Machine[]): string[] => [...new Set([...listed, ...away.map((id) => machines.find((item) => id && item.id === id)?.name ?? id)])]
type Seen = { read: ReadonlySet<string>; known: ReadonlySet<string>; away: boolean }
/** 고른 봇 가운데 무엇을 하는지 읽지 못한 것. 명단에도 없는 봇은 지운 봇일 수 있어, 연결하지 못한 컴퓨터가 있을 때만 거기 있는 것으로 본다. */
export const unreadIn = (bots: readonly string[], { read, known, away }: Seen): string[] => bots.filter((id) => !read.has(id) && (known.has(id) || away))
