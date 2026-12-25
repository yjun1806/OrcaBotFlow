import { hostName, nameOf } from './bots.ts'
import { chosen } from './groups.ts'
import type { State } from './state.ts'
import { past } from './text.ts'
import { summary } from './view.ts'
import { t } from './words.ts'

export const headline = ({ data, error, editing }: State): string => {
  if (editing) return t.choose
  if (!data) return error === 'saved' ? t.savedFailed : error ? t.failed : t.loading
  const { bots, unread } = summary(data.groups)
  return bots ? t.working(bots) : unread ? t.unsure : t.quiet
}
/** 봇을 아직 하나도 만들지 않아 고를 것이 없는지. */
export const empty = ({ bots, groups }: Pick<State, 'bots' | 'groups'>): boolean => bots?.length === 0 && !chosen(groups ?? []).length
/** 그룹이 하나면 내 답을 기다리는 일이 바로 아래에 나온다. 여러 그룹이면 화면 밖에 있을 수 있어 여기서 모두 합쳐 알린다. */
export const subline = ({ data, error, recalled, paused, editing, bots, groups }: State, now = Date.now()): string => {
  if (editing) return empty({ bots, groups }) ? '' : t.chooseHint
  if (!data) return ''
  if (paused) return t.pausedAt(past(data.at, now))
  if (error) return t.staleAt(past(data.at, now)) // 갱신이 멈춘 동안의 건수는 지금 것이 아니라서 적지 않는다
  if (recalled) return t.recalledAt(past(data.at, now))
  const { needs } = summary(data.groups)
  return data.groups.length > 1 && needs ? t.needs(needs) : ''
}
/** 읽지 못한 까닭과 할 일. 아직 아무것도 못 읽었으면 무엇이 안 됐는지는 머리글이 이미 말했다. */
const trouble = ({ data, error, cause, editing }: State) => (!error ? [] : [!data && !editing ? '' : `${error === 'list' ? t.listFailed : t.failed}.`, error === 'saved' ? t.savedSafe : t.causes[cause]])
/** 일부만 읽었으면 무엇이 빠졌는지 적는다. */
const missing = ({ data, editing, off: seen }: State) => {
  const off = editing ? seen : data?.off ?? [], closed = off.length ? t.botsOff(t.list(off.map(hostName))) : ''
  if (!data || editing) return [closed]
  const { offline, partial, truncated } = data
  return [closed, offline.length ? t.offline(t.list(offline.map((id) => id || hostName('')))) : '', partial.length ? t.partial(t.list(partial.map(nameOf))) : '', offline.length || partial.length ? t.others : '', truncated ? t.truncated : '']
}
export const notice = (state: State): string => [state.flash, state.unsaved.length ? t.unsaved : '', ...trouble(state), ...missing(state)].filter(Boolean).join(' ')
