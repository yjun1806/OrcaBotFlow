import { hostName, nameOf } from './bots.ts'
import type { State } from './state.ts'
import { clock } from './text.ts'
import { summary } from './view.ts'
import { t } from './words.ts'

export const headline = ({ data, error, editing }: State): string => {
  if (editing) return t.choose
  if (!data) return error ? t.failed : t.loading
  const { bots, unread } = summary(data.groups)
  return bots ? t.working(bots) : unread ? t.unsure : t.quiet
}
/** 그룹이 하나면 내 답을 기다리는 일이 바로 아래에 나온다. 여러 그룹이면 화면 밖에 있을 수 있어 여기서 모두 합쳐 알린다. */
export const subline = ({ data, error, recalled, paused, editing }: State): string => {
  if (editing) return t.chooseHint
  if (!data) return ''
  if (paused) return t.pausedAt(clock(data.at))
  if (error) return t.staleAt(clock(data.at)) // 갱신이 멈춘 동안의 건수는 지금 것이 아니라서 적지 않는다
  if (recalled) return t.recalledAt(clock(data.at))
  const { needs } = summary(data.groups)
  return data.groups.length > 1 && needs ? t.needs(needs) : ''
}
/** 읽지 못한 까닭. 아직 아무것도 못 읽었으면 머리글이 이미 말했으므로 할 일만 적는다. */
const trouble = ({ data, error, editing }: State) => (!error ? '' : !data && !editing ? t.checkOrca : `${error === 'list' ? t.listFailed : t.failed}. ${t.checkOrca}`)
/** 일부만 읽었으면 무엇이 빠졌는지 적는다. */
const missing = ({ data, editing }: State) => {
  if (!data || editing) return []
  const { offline, partial, truncated } = data
  return [offline.length ? t.offline(t.list(offline.map((id) => id || hostName('')))) : '', partial.length ? t.partial(t.list(partial.map(nameOf))) : '', offline.length || partial.length ? t.others : '', truncated ? t.truncated : '']
}
export const notice = (state: State): string => [state.flash, trouble(state), ...missing(state)].filter(Boolean).join(' ')
