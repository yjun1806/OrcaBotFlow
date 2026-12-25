import type { RawItem, RawItems } from '../orca/shapes.ts'
import type { Ask, Wait } from '../types.ts'
import { mask, spoken } from '../util/text.ts'

/** 봇이 묻는 말. 정할 것마다 질문이 따로 있으면 그것을, 없으면 요지나 첫 문단을 쓴다. */
const questionOf = (question: RawItem['question']) => {
  const each = (question?.decisions ?? []).map((item) => item.question).filter(Boolean)
  return spoken(each.length ? each.join(' ') : question?.gist || question?.text || '', 240)
}
/** 사람의 답을 기다리는 일. 사람이 미뤄 둔 것은 뺀다. 오래 기다린 것이 앞이다. */
export const asksOf = (items: readonly RawItem[], now: number): Ask[] => items.filter((item) => item.status === 'needs_you' && !((item.snoozedUntil ?? 0) > now))
  .map((item) => ({ id: item.uid, number: item.number ?? null, title: mask(item.title), text: questionOf(item.question), at: item.updatedAt ?? null, chat: item.chat?.id ?? null })).sort((a, b) => (a.at ?? 0) - (b.at ?? 0))
// 봇이 이유에 덧붙이는 Orca의 내부 번호. 사람에게는 뜻이 없다.
export const HANDLES = /\s*\((?:(?:dispatch|run|task|orca_session_id):[\w-]+|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\)/gi
/** 봇이 다른 봇이나 시험, 예약을 기다리며 적어 둔 이유. 이유가 없는 것은 알릴 것이 없어 뺀다. 방금 기다리기 시작한 것이 앞이다. */
export const waitsOf = ({ items }: RawItems, now: number): Wait[] => items.filter((item) => item.status === 'waiting' && item.wait?.text?.trim())
  .map((item) => ({ id: item.uid, title: mask(item.title), text: spoken((item.wait?.text ?? '').replace(HANDLES, ''), 240), at: item.wait?.at ?? null, wakes: (item.links ?? []).filter((link) => link.active && (link.wakesAt ?? 0) > now).map((link) => link.wakesAt ?? 0).sort((a, b) => a - b)[0] ?? null }))
  .sort((a, b) => (b.at ?? 0) - (a.at ?? 0))
