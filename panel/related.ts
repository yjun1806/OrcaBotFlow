import type { GroupFlow, Work } from '../src/types.ts'
import { leftAt } from '../src/util/start.ts'
import { everyone, moving } from './layout.ts'

/** 내가 한 말 하나로 이어진 것. own은 그 말을 들은 봇이 직접 하는 일, handed는 그 봇이 넘겨서 다른 봇이 하는 일이다. 이어진 일이 없으면 아무것도 흐리지 않게 null이다. */
export type Related = { bot: string; own: readonly string[]; handed: readonly string[] }
type Item = { bot: string; work: Work }
/** 상단의 얼굴을 눌렀을 때의 이름. 메시지의 이름과 섞이지 않게 한다. */
export const botKey = (id: string): string => `bot:${id}`
export const isBot = (key: string): boolean => key.startsWith(botKey(''))

/** 봇 하나가 지금 하는 일과, 그 봇이 다른 봇에게 넘긴 일. */
const ofBot = (group: GroupFlow, id: string): Related | null => {
  const works = everyone(group).flatMap(({ id: bot, work }): Item[] => work.filter(moving).map((item) => ({ bot, work: item }))), own = works.filter((item) => item.bot === id), handed = works.filter((item) => item.bot !== id && item.work.by?.from === id)
  return own.length + handed.length ? { bot: id, own: own.map(({ work }) => work.id), handed: handed.map(({ work }) => work.id) } : null
}

const CLOSE = 1_000 // 때를 모르는 말들이 이만큼 붙어 있으면 자리만 짐작한 것이다
/** 말을 들은 뒤 같은 봇이 다음 말을 듣기 전까지 시작된 일을 그 말로 시작된 것으로 본다. Orca에는 어느 말로 시작됐는지가 남지 않는다. 사이에 무엇이 시작됐는지 모르는 말들은 같은 일로 잇는다. counts는 어떤 일까지 볼지다. */
export const relatedTo = (group: GroupFlow, id: string, counts: (work: Work) => boolean = moving): Related | null => {
  const bot = group.bots.find((item) => botKey(item.id) === id)?.id
  if (bot) return ofBot(group, bot)
  const said = group.told.find((item) => item.id === id)
  if (!said) return null
  const later = group.told.filter((item) => item.bot === said.bot && item.at > said.at && (item.exact || item.at - said.at > CLOSE)).map((item) => item.at), until = Math.min(Infinity, ...later)
  const within = (at: number | null) => at != null && at >= said.at && at < until, last = !group.told.some((item) => item.chat === said.chat && item.at > said.at)
  const items = everyone(group).flatMap(({ id: bot, work }): Item[] => work.filter(counts).map((item) => ({ bot, work: item })))
  // 어느 대화에서 넘겼는지 적혀 있으면 이 말을 한 대화에서 나온 것만, 적혀 있지 않으면 말을 들은 봇이 그 뒤에 넘긴 것을 모두 잇는다.
  const from = (work: Work, guess: () => boolean) => { const left = leftAt(work, said.chat); return left === undefined ? guess() : within(left) }
  const first = items.filter(({ bot, work }) => bot !== said.bot && from(work, () => work.by?.from === said.bot && within(work.by.at)))
  const jobs = items.filter(({ bot, work }) => bot === said.bot && from(work, () => work.kind === 'job' && within(work.by?.at ?? work.at) && (!work.by || work.by.from === bot)))
  // 아직 일로 넘기지 않은 말은 그 대화에서 다루는 중이다.
  const own = [...items.filter(({ bot, work }) => bot === said.bot && work.kind === 'chat' && work.id === said.chat && (last || !(first.length + jobs.length))), ...jobs]
  // 넘겨받은 봇이 다시 넘긴 일. 그 봇이 하는 일이 하나뿐일 때만 잇는다. 여럿이면 어느 일에서 나왔는지 알 수 없다.
  const follow = (found: readonly Item[]): readonly Item[] => {
    const ids = new Set([...own, ...found].map(({ work }) => work.id)), sure = found.filter(({ bot }) => items.filter((item) => item.bot === bot).length === 1)
    const next = items.filter(({ bot, work }) => !ids.has(work.id) && (work.by?.work ? found : sure).some((item) => (work.by?.work ? item.work.id === work.by.work : item.bot !== bot && item.bot === work.by?.from) && (work.by?.at ?? 0) >= (item.work.at ?? 0)))
    return next.length ? follow([...found, ...next]) : found
  }
  const handed = follow(first)
  return own.length + handed.length ? { bot: said.bot, own: own.map(({ work }) => work.id), handed: handed.map(({ work }) => work.id) } : null
}
