import { mask, spoken } from './text.js'

/** 봇이 묻는 말. 정할 것마다 질문이 따로 있으면 그것을, 없으면 요지나 첫 문단을 쓴다. */
const questionOf = (question) => {
  const each = (question?.decisions ?? []).map((item) => item.question).filter(Boolean)
  return spoken(each.length ? each.join(' ') : question?.gist || question?.text || '', 240)
}
/** 사람의 답을 기다리는 일. 사람이 미뤄 둔 것은 뺀다. 오래 기다린 것이 앞이다. */
export const asksOf = (items, now) => items.filter((item) => item.status === 'needs_you' && !(item.snoozedUntil > now))
  .map((item) => ({ id: item.uid, title: mask(item.title), text: questionOf(item.question), at: item.updatedAt ?? null, chat: item.chat?.id ?? null })).sort((a, b) => (a.at ?? 0) - (b.at ?? 0))
