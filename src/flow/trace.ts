import { aliasesOf, type Handoffs, handoffs, type Traced } from '../mail/handoffs.ts'
import type { Bot, Letter } from '../types.ts'

type Known = { letters: readonly Letter[][]; jobs: readonly Traced[]; sessionBot: readonly (readonly [string, string])[]; all: readonly Bot[] }
let kept: { key: string; found: Handoffs } | null = null

/** 메시지, 작업, 세션이 그대로면 앞서 찾은 연결을 다시 쓴다. 한 시간 안의 메시지만 고르므로 1분마다는 다시 찾는다. */
export const trace = ({ letters, jobs, sessionBot, all }: Known): Handoffs => {
  const now = Date.now(), key = JSON.stringify([
    Math.floor(now / 60_000), letters.map((box) => [box.length, box[0]?.id, box.at(-1)?.id]), jobs.map(({ id, bot, dispatch, run, title, at }) => [id, bot, dispatch, run, title, at]), sessionBot, all.map(({ id, name }) => [id, name])
  ])
  if (kept?.key === key) return kept.found
  const found = handoffs({ messages: letters.flat(), jobs, sessionBot: new Map(sessionBot), aliases: aliasesOf(all), now })
  kept = { key, found }
  return found
}
