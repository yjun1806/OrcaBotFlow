import type { Letter } from '../types.ts'

export const WINDOW = 45 * 60_000
const LATE = 60_000, ENOUGH = 2.4
type Started = { id: string; bot: string; title: string; at: number }
export type Origin = { id: string; bot: string; title: string; at?: number | null }
type Sent = Pick<Letter, 'id' | 'from' | 'to' | 'kind' | 'title' | 'body' | 'at'>
export type Aliases = ReadonlyMap<string, readonly string[]>
const wordsOf = (text: string) => [...new Set(text.toLowerCase().match(/[a-z0-9]{2,}|[가-힣]{2,}/g) ?? [])]
// 조사를 떼려고 긴 한글 낱말은 끝 글자를 뺀 앞부분만 맞춰 본다.
const stem = (word: string) => (/[가-힣]/.test(word) && word.length > 2 ? word.slice(0, -1) : word)
const shared = (stems: readonly string[], text: string) => (stems.length ? stems.filter((word) => text.includes(word)).length / stems.length : 0)

/** 낱말이 겹치는 만큼, 시작과 가까운 만큼, 맥락을 넘긴 메시지일수록 높다. 제목이 봇 이름으로 시작하면 그 봇이 보낸 것만 본다. */
const scoreOf = (job: Started, stems: readonly string[], named: string | undefined, item: Sent): number => {
  if (named && named !== item.from) return 0
  const words = 3 * shared(stems, item.title.toLowerCase()) + 1.5 * shared(stems, (item.body ?? '').toLowerCase())
  return words < 0.6 && !named ? 0 : words + (1 - Math.abs(job.at - item.at) / WINDOW) + (item.kind === 'handoff' ? 1 : 0) + (named ? 1.5 : 0)
}

/** 작업마다 그 일을 시킨 메시지를 고른다. Orca에 기록이 없어 시작 직전에 받은 것 중 가장 잘 맞는 것으로 정하고, 뚜렷하지 않으면 비운다. */
export const originsOf = <T extends Sent>(jobs: readonly Origin[], messages: readonly T[], aliases: Aliases = new Map()): Map<string, T> => {
  const senders = [...new Set(messages.map((item) => item.from))], byTo = Map.groupBy(messages, (item) => item.to)
  const pairs = jobs.flatMap((job) => (job.at ? [{ ...job, at: job.at }] : [])).flatMap((job) => {
    const stems = wordsOf(job.title).map(stem), named = senders.find((bot) => bot !== job.bot && (aliases.get(bot) ?? [bot]).some((name) => job.title.startsWith(name)))
    return (byTo.get(job.bot) ?? []).filter((item) => item.from !== job.bot && item.at <= job.at + LATE && item.at > job.at - WINDOW).map((item) => ({ job, item, score: scoreOf(job, stems, named, item) }))
  }).filter(({ score }) => score >= ENOUGH).sort((a, b) => b.score - a.score)
  // 메시지 하나는 가장 잘 맞는 작업 하나의 출발점만 된다.
  const used = new Set<string>()
  return pairs.reduce((out, { job, item, score }) => {
    if (out.has(job.id) || used.has(item.id)) return out
    used.add(item.id)
    return new Map([...out, [job.id, item]])
  }, new Map<string, T>())
}
