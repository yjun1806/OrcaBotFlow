import test from 'node:test'
import assert from 'node:assert/strict'
import { type BotAsk, fromFlow, itemOf, keyOf, noticeOf } from '../src/alert/alert.ts'
import { langOf } from '../src/alert/words.ts'

const ask = (id: string, bot: string, at: number, text = ''): BotAsk => ({ id, bot, name: `봇 ${bot}`, title: `일 ${id}`, text, at, chat: `c${id}` })
const two = [ask('1', 'a', 1), ask('2', 'b', 2)]

test('기다리는 것이 있을 때만 아래쪽 막대에 건수와 제목이 나온다', () => {
  assert.deepEqual(itemOf([], 'ko'), { id: 'asks', visible: false })
  const item = itemOf(two, 'ko')
  assert.deepEqual([item.visible, item.text, item.tooltip], [true, '내 답 필요 2건', '봇 a: 일 1\n봇 b: 일 2'])
  assert.deepEqual([itemOf(two, 'en').text, itemOf(two.slice(1), 'en').text], ['2 need you', '1 needs you'])
  const long = itemOf(Array.from({ length: 9 }, (_, i) => ({ ...ask(String(i), 'a', i), title: '가'.repeat(90) })), 'ko')
  assert.ok((long.tooltip?.length ?? 0) <= 256 && (long.text?.length ?? 0) <= 64)
})
test('처음 읽은 것과 이미 알린 것은 알리지 않고, 묻는 말이 바뀌면 다시 알린다', () => {
  assert.equal(noticeOf(two, null, 'ko'), null)
  assert.equal(noticeOf(two, new Set(two.map(keyOf)), 'ko'), null)
  assert.deepEqual(noticeOf(two, new Set([keyOf(ask('1', 'a', 1))]), 'ko'), { title: '봇 b · 내 답 필요', body: '일 2' })
  assert.deepEqual(noticeOf([ask('1', 'a', 1, '다른 질문')], new Set([keyOf(ask('1', 'a', 1))]), 'en'), { title: '봇 a needs your answer', body: '일 1' })
  assert.deepEqual(noticeOf(two, new Set(), 'ko')?.body, '일 1 · 그 밖에 1건')
})
test('화면이 읽지 못한 봇의 질문은 앞서 알던 것을 그대로 둔다', () => {
  const bot = (id: string, asks: BotAsk[]) => ({ id, seen: null, next: null, work: [], asks })
  const flow = { people: [{ id: 'a', name: '가', look: '', host: '' }], partial: ['b'], groups: [{ id: 'g', handoffs: [], bots: [bot('a', []), bot('b', [])] }] }
  assert.deepEqual(fromFlow(flow, two).map((item) => item.id), ['2'])
  assert.deepEqual(fromFlow({ ...flow, partial: [] }, two), [])
})
test('화면이 알려 준 언어를 쓰고, 없으면 컴퓨터의 언어를 따른다', () => {
  assert.deepEqual([langOf('en', 'ko-KR'), langOf(null, 'ko-KR'), langOf(null, 'ja-JP')], ['en', 'ko', 'en'])
})
