import test from 'node:test'
import assert from 'node:assert/strict'
import { know } from '../panel/bots.ts'
import { layoutOf, moving } from '../panel/layout.ts'
import { START, type State } from '../panel/state.ts'
import { flowView } from '../panel/view.ts'
import { speak } from '../panel/words.ts'
import { limitsOf } from '../src/flow/host.ts'
import { handoffs, letterOf } from '../src/mail/handoffs.ts'
import { type RawOutput, SHAPES } from '../src/orca/shapes.ts'
import { heard, type Signal, signalOf } from '../src/orca/signal.ts'
import type { BotFlow, Doing, GroupFlow, Limit, Work } from '../src/types.ts'
import { askedOf } from '../src/work/asked.ts'
import { liveOf, settled } from '../src/work/live.ts'

const MIN = 60_000, NOW = new Date(2026, 0, 2, 15, 0).getTime(), RESET = new Date(2026, 0, 2, 16, 20).getTime()
const signalFrom = (...sessions: unknown[]): Signal => { const state = heard(null, { type: 'snapshot', sessions }); assert.ok(state); return signalOf(state) }
const session = (sessionId: string, limit: object | undefined, status = 'idle') => ({ sessionId, status, updatedAt: NOW - 5 * MIN, ...(limit ? { usageLimitContinue: limit } : {}) })

test('이어서 할 시각이 있으면 그 시각을 쓰고, 이미 지난 한도와 다시 일하는 대화는 한도에 걸린 것으로 보지 않는다', () => {
  const signal = signalFrom(session('자동', { state: 'scheduled', resetsAt: RESET, continueAt: RESET + MIN }), session('직접', { state: 'off', resetsAt: RESET }), session('일함', { state: 'scheduled', resetsAt: RESET }, 'working'), session('이상함', { state: 'off', resetsAt: '곧' }), session('없음', undefined))
  const at = (now: number) => ['자동', '직접', '일함', '이상함', '없음', '모름'].map((key) => signal.limit(key, now))
  assert.deepEqual(at(NOW), [{ at: RESET + MIN, auto: true }, { at: RESET, auto: false }, null, null, null, null])
  // Orca가 이어서 시키는 것은 조금 늦을 수 있어 10분을 더 기다리고, 그렇지 않은 것은 풀리는 때에 바로 지운다.
  assert.deepEqual(at(RESET).map((limit) => limit?.auto ?? null), [true, null, null, null, null, null])
  assert.deepEqual(at(RESET + 10 * MIN)[0], { at: RESET + MIN, auto: true })
  assert.equal(at(RESET + 11 * MIN)[0], null)
})
test('봇의 대화 여럿이 한도에 걸렸으면 가장 먼저 풀리는 것을 알리고, 걸린 대화가 없거나 상태를 모르면 비운다', () => {
  const signal = signalFrom(session('늦음', { state: 'off', resetsAt: RESET + 60 * MIN }), session('이름', { state: 'scheduled', resetsAt: RESET }), session('다른 봇', undefined))
  const bots = [{ id: '1', chats: [{ id: '늦음' }, { id: '이름' }] }, { id: '2', chats: [{ id: '다른 봇' }] }]
  assert.deepEqual([...limitsOf(bots, signal, NOW)], [['1', { at: RESET, auto: true, since: NOW - 5 * MIN }], ['2', null]])
  assert.deepEqual([...limitsOf(bots, null, NOW).values()], [null, null])
})

const said = { role: 'assistant', timestamp: 1, blocks: [{ type: 'text', text: '시험을 돌리겠습니다.' }] }, stopped = (usageLimit: unknown = { resetsAt: RESET }) => ({ role: 'system', timestamp: 2, blocks: [{ type: 'text', text: 'Claude hit its usage limit.', failure: { kind: 'usageLimitReached', usageLimit } }] })
const doing = (...messages: unknown[]): Doing | null => liveOf(SHAPES.output.parse({ projection: { stage: { activity: 'working' } }, transcript: { messages } }) as RawOutput).doing
test('한도에 걸린 작업은 Orca가 일하는 중이라고 적어도 생각하는 중으로 보이지 않고, 다시 말하기 시작하면 표시가 사라진다', () => {
  assert.deepEqual(doing(said, stopped()), { kind: 'limit', since: 2, limit: { at: RESET, auto: false } })
  assert.equal(doing(stopped(), { ...said, timestamp: 3 })?.kind, 'think')
  // 언제 풀리는지 적혀 있지 않거나 모양이 달라도, 한도에 걸린 것은 안다. 다른 까닭으로 멈춘 것은 한도로 보지 않는다.
  assert.deepEqual([doing(stopped(null)), doing(stopped('곧'))], [{ kind: 'limit', since: 2 }, { kind: 'limit', since: 2 }])
  assert.equal(doing(said, { role: 'system', timestamp: 2, blocks: [{ type: 'text', failure: '다른 모양' }] })?.kind, 'think')
  assert.equal(doing(said, { role: 'system', timestamp: 2, blocks: [{ type: 'text', failure: { kind: 'other' } }] })?.kind, 'think')
})
test('앞서 읽은 상태가 한도여도, 풀렸거나 다시 일하면 곧바로 바뀐다', () => {
  const none = { limit: null, busy: false, at: 7 }, old: Doing = { kind: 'limit', since: 2, limit: { at: RESET, auto: false } }, auto: Limit = { at: RESET, auto: true }
  assert.deepEqual(settled(old, none, NOW), old)
  assert.deepEqual(settled(old, none, RESET), { kind: 'wait', since: 2 })
  assert.deepEqual(settled(old, { ...none, busy: true }, NOW), { kind: 'think', since: 7 })
  // 소식이 알려 준 시각이 출력에 적힌 것보다 정확하다. 꺼진 세션은 한도가 풀려도 이어지지 않는다.
  assert.deepEqual([settled(old, { ...none, limit: auto }, RESET + MIN), settled({ kind: 'think', since: 5 }, { ...none, limit: auto }, NOW)], [{ kind: 'limit', since: 2, limit: auto }, { kind: 'limit', since: 5, limit: auto }])
  assert.equal(settled({ kind: 'gone', since: 2 }, { ...none, limit: auto }, NOW)?.kind, 'gone')
  assert.deepEqual(settled({ kind: 'edit', since: 3 }, none, NOW), { kind: 'edit', since: 3 })
})

const NOTICE = 'Worker structworker_1 hit an error while running task "장바구니 "새" 화면" (task_9).\nError: The worker reached its usage limit.'
test('한도에 걸렸다는 Orca의 영어 안내는 작업의 제목만 남기고, 넘긴 맥락이나 일을 시킨 메시지로 보지 않는다', () => {
  const mail = (id: string, title: string, body: string) => letterOf({ id, type: 'escalation', from_handle: 'orca_session_id:s1', to_handle: 'dispatch:d2', run_id: null, subject: title, body, created_at: '2026-01-02T06:00:00Z' })
  const notice = mail('a', 'Worker hit its usage limit', NOTICE), other = mail('b', '시험 서버가 멈춤', '확인해 주세요.')
  assert.deepEqual([notice.title, notice.body], ['장바구니 "새" 화면', null])
  const found = handoffs({ messages: [notice, other], jobs: [{ id: 'j2', bot: '2', title: '장바구니 새 화면', at: Date.parse('2026-01-02T06:01:00Z'), dispatch: 'd2' }], sessionBot: new Map([['s1', '1']]), aliases: new Map(), now: Date.parse('2026-01-02T06:05:00Z') })
  assert.deepEqual([found.between(['1', '2'], ['2']).map(({ id }) => id), found.byJob('j2'), found.toJob('j2').map(({ id }) => id)], [['b'], null, ['b']])
})
test('그 안내를 받아 움직이는 대화에도 영어 문장 대신 작업의 제목이 나온다', () => {
  const of = (body: string) => askedOf({ texts: [`──── From: STRUCTWORKER_1 (structworker_1) [HIGH] (escalation) ────\nSubject: Worker hit its usage limit\n${body}`], bot: 'b', chat: 'c', plans: [], runs: [] })
  assert.deepEqual([of(NOTICE)?.kind, of(NOTICE)?.title], ['message', '장바구니 "새" 화면'])
  assert.equal(of(NOTICE.slice(0, NOTICE.indexOf(' 화면')))?.title, '장바구니 "새"') // Orca가 앞부분만 줄 때
  assert.equal(of('')?.title, '')
})

const work = (id: string, now: Doing, more: Partial<Work> = {}): Work => ({ id, kind: 'job', title: `일 ${id}`, agent: 'claude', where: '', state: 'working', at: NOW - 90 * MIN, doing: now, now: null, before: null, by: null, got: [], ...more })
const auto: Limit = { at: RESET, auto: true }, own: Limit = { at: RESET, auto: false }, limit = (at: Limit): Doing => ({ kind: 'limit', since: NOW - 9 * MIN, limit: at }), think: Doing = { kind: 'think', since: NOW - MIN }
const bot = (id: string, more: Partial<BotFlow> = {}): BotFlow => ({ id, seen: null, asks: [], waits: [], held: 0, next: null, work: [], ...more })
const view = (bots: BotFlow[], more: Partial<State> = {}, extra: Partial<GroupFlow> = {}) => {
  know(bots.map(({ id }) => ({ id, name: `봇${id}`, host: '', look: '' })))
  const group: GroupFlow = { id: 'g', told: [], handoffs: [], bots, unread: [], ...extra }
  return flowView([{ group, title: '', layout: layoutOf(group, 400) }], { ...START, ...more }, NOW)
}
const plain = (html: string) => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ')
const keys = (html: string, name: string) => [...html.matchAll(new RegExp(`data-key="(${name})-([^"]*)"`, 'g'))].map((found) => found[2])

test('한도에 걸린 작업은 일하는 카드에서 빠지고, 접힌 줄에서도 언제 풀리는지 보인다', () => {
  const stuck = work('b', limit(auto), { now: { text: '시험을 돌리겠습니다.', at: NOW - 10 * MIN } }), bots = [bot('1', { work: [work('a', think), stuck, work('c', { kind: 'wait', since: NOW })] })]
  assert.equal(moving(stuck), false)
  const html = view(bots), open = view(bots, { waiting: ['g limit'], job: 'b' })
  assert.deepEqual([keys(html, 'job'), keys(html, 'fold')], [['a'], ['gauge', 'clock']])
  assert.match(plain(html), /사용 한도 1건 · 16:20에 이어서 함.*멈춘 작업 1건/)
  assert.deepEqual(keys(open, 'rest'), ['b'])
  assert.match(plain(open), /일 b.*사용 한도 · 16:20에 이어서 함.*지금 시험을 돌리겠습니다. 사용 한도에 걸려 멈춤 · 16:20에 이어서 함/)
  const state = /<b class="state[^>]*data-key="state-limit"[^]*?<\/b>/.exec(open)?.[0] ?? ''
  assert.deepEqual([state.includes('사용 한도'), state.includes('data-since')], [true, false]) // 흐른 시간은 적지 않는다
})
test('한도에 걸린 봇은 쉬는 봇이 아니라 멈춘 봇이고, 자동으로 이어서 하지 않으면 언제 초기화되는지 적는다', () => {
  const wait = { id: 'w', title: '배포', text: '결과를 기다립니다.', at: NOW, wakes: null }
  const html = view([bot('1', { limit: { ...own, since: NOW - 12 * MIN }, waits: [wait], held: 1 }), bot('2', { work: [work('y', { kind: 'limit', since: null }), work('x', limit({ at: RESET + 3 * 1_440 * MIN, auto: false }))] }), bot('3'), bot('4', { limit: { ...auto, since: null }, work: [work('z', think)] })])
  assert.deepEqual([keys(html, 'stop'), keys(html, 'idle')], [['2', '1'], ['3']])
  assert.match(plain(html), /멈춘 봇 2개.*봇2 9분째 사용 한도 · 1월 5일 16:20에 초기화 · 작업 2건.*봇1 12분째 사용 한도 · 16:20에 초기화 /)
  assert.doesNotMatch(plain(html), /이어서 함/) // 다른 일을 하는 봇은 멈춘 봇이 아니다
})
test('같은 때에 풀리는 봇은 고른 순서대로 한 줄에 모이고, 얼굴을 누르면 그 봇의 남은 일이 나온다', () => {
  const bots = [bot('1', { limit: { ...auto, since: NOW - 30 * MIN } }), bot('2', { limit: { ...own, since: NOW } }), bot('3', { work: [work('x', limit(auto))] })], html = view(bots), open = view(bots, { why: '3' })
  assert.deepEqual([keys(html, 'limit'), keys(html, 'why'), keys(html, 'stop')], [['사용 한도 · 16:20에 이어서 함'], ['1', '3'], ['2']])
  assert.match(plain(html), /멈춘 봇 3개/)
  assert.deepEqual([keys(html, 'rest'), keys(open, 'rest')], [[], ['x']])
})
test('위의 얼굴에도 한도 표시가 붙고, 다른 일을 하는 봇에는 붙지 않는다', () => {
  const by = (from: string) => ({ id: `p${from}`, from, to: '3', run: null, kind: 'handoff' as const, title: '맥락', body: null, at: NOW - 80 * MIN, job: null })
  const html = view([bot('1', { limit: { ...auto, since: NOW } }), bot('2', { limit: { ...auto, since: NOW }, work: [work('a', think)] }), bot('3', { work: [work('b', think, { by: by('1') }), work('c', think, { by: by('2') })] })])
  const head = (id: string) => new RegExp(`data-key="head-${id}"[^]*?</button>`).exec(html)?.[0] ?? ''
  assert.deepEqual(['1', '2', '3'].map((id) => head(id).includes('data-key="limit"')), [true, false, false])
  assert.match(plain(head('1')), /봇1 · 사용 한도 · 16:20에 이어서 함/)
})
test('영어 화면에도 같은 뜻으로 나온다', () => {
  speak('en')
  try {
    assert.match(plain(view([bot('1', { limit: { ...auto, since: NOW } }), bot('2', { limit: { at: RESET + 3 * 1_440 * MIN, auto: false, since: NOW } })])), /Usage limit · continues at 16:20.*Usage limit · resets at 16:20 on Jan 5/)
  } finally { speak('ko') }
})
