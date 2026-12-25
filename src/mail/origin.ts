import type { Letter } from '../types.ts'

export const WINDOW = 45 * 60_000
const LATE = 60_000, ENOUGH = 2.4
type Started = { id: string; bot: string; title: string; at: number }
export type Origin = { id: string; bot: string; title: string; at?: number | null }
type Sent = Pick<Letter, 'id' | 'from' | 'to' | 'kind' | 'title' | 'body' | 'at'>
export type Aliases = ReadonlyMap<string, readonly string[]>
const plain = (text: string) => text.normalize('NFC').toLowerCase()
const DENSE = String.raw`[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー\p{Script=Thai}]` // 띄어쓰기로 낱말을 나누지 않는 글자
const WORD = new RegExp(String.raw`[\p{Script=Latin}\p{Nd}]{2,}|[가-힣]{2,}|${DENSE}{2,}|(?:(?![\p{Script=Latin}\p{Script=Hangul}]|${DENSE})[\p{L}\p{M}]){2,}`, 'gu'), PACKED = new RegExp(`^${DENSE}`, 'u')
/** 띄어 쓰지 않는 글은 두 글자씩 잘라 맞춰 본다. 어디에나 나오는 히라가나끼리는 뺀다. */
const pairs = (word: string): string[] => { const all = [...word]; return all.slice(1).map((letter, i) => `${all[i]}${letter}`).filter((pair) => !/^\p{Script=Hiragana}+$/u.test(pair)) }
const wordsOf = (text: string) => [...new Set((plain(text).match(WORD) ?? []).flatMap((word) => (PACKED.test(word) ? pairs(word) : [word])))]
// 조사를 떼려고 긴 한글 낱말은 끝 글자를 뺀 앞부분만 맞춰 본다.
const stem = (word: string) => (/[가-힣]/.test(word) && word.length > 2 ? word.slice(0, -1) : word)
const shared = (stems: readonly string[], text: string) => (stems.length ? stems.filter((word) => text.includes(word)).length / stems.length : 0)

/** 제목의 맨 앞에 나온 봇의 이름. sure는 「QA:」, 「QA 요청:」처럼 이름인 것이 분명한지다. 「QA 체크리스트: …」는 이름이 아닐 수 있고, 「DevOps」는 Dev의 이름이 아니다. */
const TITLED = /^\s*(?:봇|팀|님|bot|team)?(?:의|이|가)?\s*(?:요청|부탁|전달|인계|지시|결정|승인|검토|질문|답변|답|보고|메시지|request|asks?|handoff|decision|approval|review|message|question|reply|report)?\s*[:：]/i
const runsOn = (name: string, title: string) => /[\p{Script=Latin}\p{Nd}]$/u.test(name) && /^[\p{Script=Latin}\p{Nd}]/u.test(title.slice(name.length))
type Called = { bot: string; sure: boolean }
const calledIn = (title: string, bots: readonly string[], aliases: Aliases): Called | undefined => bots.flatMap((bot) => { const name = (aliases.get(bot) ?? [bot]).find((item) => title.startsWith(item) && !runsOn(item, title)); return name ? [{ bot, sure: TITLED.test(title.slice(name.length)) }] : [] })[0]
/** 낱말이 겹치는 만큼, 시작과 가까운 만큼, 맥락을 넘긴 메시지일수록 높다. 제목이 「QA 요청: …」처럼 봇 이름을 밝히고 시작하면 그 봇이 보낸 것만 본다. 「QA 체크리스트」처럼 이름과 우연히 같은 낱말일 수 있으면 조금 높게만 본다. */
const scoreOf = (job: Started, stems: readonly string[], called: Called | undefined, item: Sent): number => {
  const named = called?.bot === item.from
  if (called?.sure && !named) return 0
  const words = 3 * shared(stems, plain(item.title)) + 1.5 * shared(stems, plain(item.body ?? ''))
  return words < 0.6 && !named ? 0 : words + (1 - Math.abs(job.at - item.at) / WINDOW) + (item.kind === 'handoff' ? 1 : 0) + (named ? 1.5 : 0)
}

/** 작업마다 그 일을 시킨 메시지를 고른다. Orca에 기록이 없어 시작 직전에 받은 것 중 가장 잘 맞는 것으로 정하고, 뚜렷하지 않으면 비운다. */
export const originsOf = <T extends Sent>(jobs: readonly Origin[], messages: readonly T[], aliases: Aliases = new Map()): Map<string, T> => {
  const senders = [...new Set(messages.map((item) => item.from))], byTo = Map.groupBy(messages, (item) => item.to)
  const pairs = jobs.flatMap((job) => (job.at ? [{ ...job, at: job.at }] : [])).flatMap((job) => {
    const stems = wordsOf(job.title).map(stem), called = calledIn(job.title, senders.filter((bot) => bot !== job.bot), aliases)
    return (byTo.get(job.bot) ?? []).filter((item) => item.from !== job.bot && item.at <= job.at + LATE && item.at > job.at - WINDOW).map((item) => ({ job, item, score: scoreOf(job, stems, called, item) }))
  }).filter(({ score }) => score >= ENOUGH).sort((a, b) => b.score - a.score)
  // 메시지 하나는 가장 잘 맞는 작업 하나의 출발점만 된다.
  const used = new Set<string>()
  return pairs.reduce((out, { job, item, score }) => {
    if (out.has(job.id) || used.has(item.id)) return out
    used.add(item.id)
    return new Map([...out, [job.id, item]])
  }, new Map<string, T>())
}
