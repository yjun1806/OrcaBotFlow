import test from 'node:test'
import assert from 'node:assert/strict'
import { type BotAsk, fromFlow, itemOf, type Known, knownAfter, noticeOf } from '../src/alert/alert.ts'
import { readAsks } from '../src/alert/watch.ts'
import { langOf } from '../src/alert/words.ts'
import { get } from '../src/orca/reads.ts'
import { mask } from '../src/util/text.ts'

const ask = (id: string, bot: string, at: number, text = ''): BotAsk => ({ id, bot, name: `봇 ${bot}`, title: `일 ${id}`, text, at, chat: `c${id}`, number: 1 })
const two = [ask('1', 'a', 1), ask('2', 'b', 2)]

test('기다리는 것이 있을 때만 아래쪽 막대에 건수와 제목이 나온다', () => {
  assert.deepEqual(itemOf([], 'ko'), { id: 'asks', visible: false })
  const item = itemOf(two, 'ko')
  assert.deepEqual([item.visible, item.text, item.tooltip], [true, '내 답 필요 2건', '봇 a: 일 1 · 봇 b: 일 2'])
  assert.deepEqual([itemOf(two, 'en').text, itemOf(two.slice(1), 'en').text], ['2 need you', '1 needs you'])
  const long = itemOf(Array.from({ length: 9 }, (_, i) => ({ ...ask(String(i), 'a', i), title: '가'.repeat(90) })), 'ko')
  assert.ok((long.tooltip?.length ?? 0) <= 256 && (long.text?.length ?? 0) <= 64)
})
const knew = (...asks: BotAsk[]): Known => knownAfter(new Map(), { asks, read: new Set(['a', 'b']) })
test('처음 읽은 것과 이미 알린 것은 알리지 않고, 묻는 말이 바뀌면 다시 알린다', () => {
  assert.equal(noticeOf(two, new Map(), 'ko'), null)
  assert.equal(noticeOf(two, knew(...two), 'ko'), null)
  assert.deepEqual(noticeOf(two, knew(ask('1', 'a', 1)), 'ko'), { title: '봇 b · 내 답 필요', body: '일 2' })
  assert.deepEqual(noticeOf([ask('1', 'a', 1, '다른 질문')], knew(ask('1', 'a', 1)), 'en'), { title: '봇 a needs your answer', body: '일 1' })
  assert.deepEqual(noticeOf(two, knew(), 'ko')?.body, '일 1 · 그 밖에 1건')
})
test('답한 뒤 같은 말로 다시 물으면 또 알리고, 잠깐 못 읽은 봇의 질문은 다시 알리지 않는다', () => {
  const [first, second] = two as [BotAsk, BotAsk], answered = knownAfter(knew(first, second), { asks: [first], read: new Set(['a', 'b']) })
  assert.equal(noticeOf(two, answered, 'ko')?.title, '봇 b · 내 답 필요')
  const unread = knownAfter(knew(first, second), { asks: [first], read: new Set(['a']) })
  assert.equal(noticeOf(two, unread, 'ko'), null)
})
test('화면이 읽지 못한 봇의 질문은 그대로 두고, 그룹에서 뺐거나 지운 봇의 질문은 버린다', () => {
  const bot = (id: string, asks: BotAsk[]) => ({ id, seen: null, waits: [], held: 0, next: null, work: [], asks }), person = (id: string) => ({ id, name: id, look: '', host: '' })
  const flow = { people: [person('a'), person('b')], partial: ['b'], off: [] as string[], groups: [{ id: 'g', told: [], handoffs: [], unread: [], outside: [], bots: [bot('a', []), bot('b', [])] }] }, left = (...args: Parameters<typeof fromFlow>) => fromFlow(...args).asks.map((item) => item.id)
  assert.deepEqual(left(flow, ['a', 'b'], two), ['2'])
  assert.deepEqual(left({ ...flow, partial: [] }, ['a', 'b'], two), [])
  assert.deepEqual(left({ ...flow, partial: [], groups: [] }, ['a'], two), ['1'])
  assert.deepEqual(left({ ...flow, people: [person('a')] }, ['a', 'b'], two), [])
  const closed = fromFlow({ ...flow, partial: [], off: [''] }, ['a', 'b'], two) // 봇 기능을 끄면 자리는 비우되, 이미 알린 것은 잊지 않는다
  assert.deepEqual([closed.asks, noticeOf(two, knownAfter(knew(...two), closed), 'ko')], [[], null])
})
test('링크를 지운 자리는 막대와 알림에서도 보는 사람의 말로 적는다', () => {
  const linked = { ...ask('1', 'a', 1), title: mask('확인: https://example.com/1') }
  assert.deepEqual([itemOf([linked], 'ko').tooltip, noticeOf([linked], knew(), 'en')?.body], ['봇 a: 확인: (링크)', '확인: (link)'])
})
test('화면이 알려 준 언어를 쓰고, 없으면 컴퓨터의 언어를 따른다', () => {
  assert.deepEqual([langOf('en', 'ko-KR'), langOf(null, 'ko-KR'), langOf(null, 'ja-JP')], ['en', 'ko', 'en'])
})
test('봇 기능을 끈 컴퓨터의 봇은 질문이 없는 것이 아니라 읽지 못한 것으로 둔다', async () => {
  const fails = (code: string) => (async () => { throw Object.assign(new Error(code), { code }) }) as unknown as typeof get, bot = { id: 'closed', name: '봇', about: '', host: '', look: '' }
  assert.equal(await readAsks(bot, fails('bots_disabled')), null)
  assert.deepEqual(await readAsks(bot, fails('method_not_found')), []) // 할 일 목록이 없는 Orca
})
