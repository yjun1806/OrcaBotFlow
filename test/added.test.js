import test from 'node:test'
import assert from 'node:assert/strict'
import { asksOf, readItems } from '../src/items.js'
import { liveChat, liveOf } from '../src/live.js'
import { mask } from '../src/text.js'
import { elapsed, esc } from '../panel/util.js'
import { LANGUAGES, speak } from '../panel/words.js'

const item = (uid, more = {}) => ({ uid, title: `일 ${uid}`, status: 'needs_you', updatedAt: 10, chat: { id: `c${uid}` }, question: { gist: '요지', text: '긴 글', decisions: [] }, ...more })

test('사람의 답이 필요한 일만 오래된 것부터 나오고, 미뤄 둔 것은 빠진다', () => {
  const found = asksOf([item('1', { updatedAt: 30 }), item('2'), item('3', { status: 'waiting' }), item('4', { snoozedUntil: 200 }), item('5', { snoozedUntil: 50, updatedAt: 20 })], 100)
  assert.deepEqual(found.map(({ id, chat }) => [id, chat]), [['2', 'c2'], ['5', 'c5'], ['1', 'c1']])
})
test('할 일은 15초에 한 번만 읽고, 읽지 못하면 빈 목록이다', async () => {
  let calls = 0
  const read = async () => { calls += 1; return { items: [item(String(calls))] } }, fail = async () => { throw new Error('모르는 명령') }
  const first = await readItems('가', '', 1_000, read), again = await readItems('가', '', 15_000, read), later = await readItems('가', '', 16_000, read), other = await readItems('가', 'mini', 16_000, read)
  assert.deepEqual([first, again, later, other].map(([one]) => one.uid), ['1', '1', '2', '3'])
  assert.deepEqual(await readItems('나', '', 1_000, fail), [])
})
test('정할 것이 여럿이면 질문을 모두 잇고, 없으면 요지나 첫 문단을 쓴다', () => {
  const text = (question) => asksOf([item('1', { question })], 0)[0].text
  assert.equal(text({ gist: '요지', decisions: [{ question: '언제 할까요?' }, { question: '누가 할까요?' }] }), '언제 할까요? 누가 할까요?')
  assert.equal(text({ gist: '요지' }), '요지')
  assert.equal(text({ text: '첫 문단\n\n둘째 문단' }), '첫 문단')
  assert.equal(text(null), '')
})
test('한국어로 볼 때는 영어 혼잣말을 빼고, 영어로 볼 때는 그대로 보여 준다', () => {
  const output = { projection: { stage: { activity: 'working' } }, transcript: { messages: [{ role: 'assistant', timestamp: 5, blocks: [{ type: 'text', text: 'Reading the config first.' }] }] } }
  assert.deepEqual([liveOf(output, 0, 'ko').now, liveOf(output, 0, 'en').now.text], [null, 'Reading the config first.'])
  const chat = { entries: [{ kind: 'text', role: 'user', text: 'go' }, { kind: 'text', role: 'assistant', text: 'On it.' }] }
  assert.deepEqual([liveChat(chat, 1, 'ko').now, liveChat(chat, 1, 'en').now.text], [null, 'On it.'])
})
const shapeOf = (value) => (typeof value === 'function' ? `fn${value.length}` : Array.isArray(value) ? value.length : value && typeof value === 'object' ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, shapeOf(value[key])])) : typeof value)
test('두 언어에 같은 말이 빠짐없이 있다', () => {
  assert.deepEqual(shapeOf(LANGUAGES[1]), shapeOf(LANGUAGES[0]))
  assert.doesNotMatch(JSON.stringify(LANGUAGES[1]) + Object.values(LANGUAGES[1]).filter((word) => typeof word === 'function').join(), /[가-힣]/)
})
test('지운 링크와 시간이 보는 사람의 언어로 나온다', () => {
  const text = mask('see https://example.com/a')
  speak('en-US'); assert.deepEqual([esc(text), elapsed(65_000)], ['see (link)', '1m 5s'])
  speak('ko-KR'); assert.deepEqual([esc(text), elapsed(65_000)], ['see (링크)', '1분 5초'])
})
