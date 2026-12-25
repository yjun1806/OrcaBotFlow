import test from 'node:test'
import assert from 'node:assert/strict'
import type { RawItem } from '../src/orca/shapes.ts'
import { asksOf, waitsOf } from '../src/work/asks.ts'
import { liveChat, liveOf } from '../src/work/live.ts'
import { korean, mask } from '../src/util/text.ts'
import type { Lang } from '../src/types.ts'
import { elapsed, esc } from '../panel/text.ts'
import { LANGUAGES, speak } from '../panel/words.ts'

const item = (uid: string, more: Partial<RawItem> = {}): RawItem => ({ uid, title: `일 ${uid}`, status: 'needs_you', updatedAt: 10, chat: { id: `c${uid}` }, question: { gist: '요지', text: '긴 글', decisions: [] }, ...more })

test('사람의 답이 필요한 일만 오래된 것부터 나오고, 미뤄 둔 것은 빠진다', () => {
  const found = asksOf([item('1', { updatedAt: 30 }), item('2'), item('3', { status: 'waiting' }), item('4', { snoozedUntil: 200 }), item('5', { snoozedUntil: 50, updatedAt: 20 })], 100)
  assert.deepEqual(found.map(({ id, chat }) => [id, chat]), [['2', 'c2'], ['5', 'c5'], ['1', 'c1']])
})
test('정할 것이 여럿이면 질문을 모두 잇고, 없으면 요지나 첫 문단을 쓴다', () => {
  const text = (question: RawItem['question']) => asksOf([item('1', { question })], 0)[0]?.text
  assert.equal(text({ gist: '요지', decisions: [{ question: '언제 할까요?' }, { question: '누가 할까요?' }] }), '언제 할까요? 누가 할까요?')
  assert.equal(text({ gist: '요지' }), '요지')
  assert.equal(text({ text: '첫 문단\n\n둘째 문단' }), '첫 문단')
  assert.equal(text(null), '')
})
test('기다리는 이유는 방금 적은 것부터 나오고, 이유가 없는 것은 빠지며, 아직 남은 예약만 적는다', () => {
  const held = (uid: string, at: number, more = {}) => ({ uid, title: `일 ${uid}`, status: 'waiting', wait: { text: `이유 ${uid}`, at }, links: [], ...more })
  const found = waitsOf({ items: [held('1', 10), held('2', 30, { wait: { text: '작업자(dispatch:ctx_74508d4e)의 이유(두 가지) 2', at: 30 }, links: [{ active: true, wakesAt: 90 }, { active: true, wakesAt: 70 }, { active: false, wakesAt: 60 }] }), held('3', 20, { wait: { text: ' ', at: 20 } }), held('4', 40, { status: 'done' })], counts: null }, 50)
  assert.deepEqual(found, [{ id: '2', title: '일 2', text: '작업자의 이유(두 가지) 2', at: 30, wakes: 70 }, { id: '1', title: '일 1', text: '이유 1', at: 10, wakes: null }])
})
test('한국어로 볼 때는 영어 혼잣말을 빼고, 한국어로 한 말이 없는 봇의 말은 그대로 보여 준다', () => {
  const says = (...texts: string[]) => ({ projection: { stage: { activity: 'working' } }, transcript: { messages: texts.map((text, i) => ({ role: 'assistant', timestamp: 5 + i, blocks: [{ type: 'text', text }] })) } })
  const mixed = says('설정을 읽었습니다.', 'Reading the config first.'), english = says('Reading the config first.')
  assert.deepEqual(['ko', 'en'].map((lang) => liveOf(mixed, 0, lang as Lang).now?.text), ['설정을 읽었습니다.', 'Reading the config first.'])
  assert.deepEqual([liveOf(english, 0, 'ko').now?.text, liveOf(english, 0, 'ko', [{ text: '앞서 한 말입니다.', at: 1 }]).now?.text], ['Reading the config first.', '앞서 한 말입니다.'])
  const chat = (...texts: string[]) => ({ entries: [{ kind: 'text', role: 'user', text: '고쳐 줘' }, ...texts.map((text) => ({ kind: 'text', role: 'assistant', text }))] })
  assert.deepEqual([liveChat(chat('On it.'), 1, 'ko').now?.text, liveChat(chat('네, 고칩니다.', 'On it.'), 1, 'ko').now?.text, liveChat(chat(), 1, 'ko').now], ['On it.', '네, 고칩니다.', null])
})
test('짧은 답과, 코드가 많이 섞인 한국어 문장도 한국어로 본다', () => {
  for (const text of ['완료', '`src/work/live.ts`의 liveOf를 고쳤습니다', 'src/util/text.ts 고침', '배포했습니다. github.com/a/b/pull/12']) assert.equal(korean(text), true, text)
  for (const text of ['Reading src/work/live.ts first', '', null, 'The word 완료 means done']) assert.equal(korean(text), false, String(text))
})
const shapeOf = (value: unknown): unknown => (typeof value === 'function' ? `fn${value.length}` : Array.isArray(value) ? value.length : value && typeof value === 'object' ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, shapeOf(value[key as keyof typeof value])])) : typeof value)
test('두 언어에 같은 말이 빠짐없이 있다', () => {
  assert.deepEqual(shapeOf(LANGUAGES[1]), shapeOf(LANGUAGES[0]))
  assert.doesNotMatch(JSON.stringify(LANGUAGES[1]) + Object.values(LANGUAGES[1]).filter((word) => typeof word === 'function').join(), /[가-힣]/)
})
test('지운 링크와 시간이 보는 사람의 언어로 나온다', () => {
  const text = mask('see https://example.com/a')
  speak('en-US'); assert.deepEqual([esc(text), elapsed(65_000)], ['see (link)', '1m 5s'])
  speak('ko-KR'); assert.deepEqual([esc(text), elapsed(65_000)], ['see (링크)', '1분 5초'])
})
