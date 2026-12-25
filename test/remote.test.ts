import test from 'node:test'
import assert from 'node:assert/strict'
import * as z from 'zod/mini'
import { offlineIn } from '../src/flow/unread.ts'
import { mailOf, reachBack, readMail } from '../src/mail/box.ts'
import { learn, offsetOf, shifted } from '../src/orca/clock.ts'
import { downError, isDown, reach } from '../src/orca/reach.ts'
import { get, type Reader, READS } from '../src/orca/reads.ts'
import { roomNow } from '../src/orca/room.ts'
import { compare, readSignal, signalOf } from '../src/orca/signal.ts'
import { within } from '../src/util/run.ts'
import { readJob } from '../src/work/jobs.ts'
import { readSessions } from '../src/work/sessions.ts'

const away = () => { throw Object.assign(new Error('늦음'), { code: 'runtime_timeout' }) }, refused = () => { throw Object.assign(new Error('모르는 값'), { code: 'invalid_argument' }) }
const MIN = 60_000, NOW = Date.UTC(2026, 11, 25, 6)

/** 메시지 size통이 쌓인 컴퓨터. broken보다 많이 달라는 요청은 끝나지 않는다. */
const inbox = (start: number) => {
  let size = start, broken = Infinity
  const asked: number[] = [], read: Reader = async ({ params, shape }) => {
    const { limit } = z.object({ limit: z.number() }).parse(params)
    asked.push(limit)
    if (limit >= broken) away()
    return shape.parse({ messages: Array.from({ length: Math.min(limit, size) }, (_, i) => ({ id: `m${size - i}`, type: 'status', from_handle: '가', to_handle: '나', created_at: new Date((size - i) * MIN).toISOString() })) })
  }
  return { asked, read, grow: (n: number) => { size += n }, slow: (limit: number) => { broken = limit } }
}
const known = (host: string) => new Set(mailOf(host).map(({ id }) => id))

test('메시지가 한꺼번에 많이 와도 새것은 바로 쓰고, 사이에 빈 것은 뒤에서 채운다', async () => {
  const box = inbox(2_000)
  await readMail('밀림', box.read); box.grow(400); box.asked.length = 0
  await readMail('밀림', box.read)
  assert.deepEqual([box.asked.splice(0), known('밀림').has('m2400'), known('밀림').has('m2200')], [[6, 100], true, false])
  await reachBack('밀림', 1_990 * MIN, box.read)
  assert.deepEqual([box.asked.splice(0), known('밀림').has('m2200'), known('밀림').has('m1800')], [[1_000], true, true])
  await reachBack('밀림', 1_990 * MIN, box.read)
  assert.deepEqual(box.asked, [])
})
test('많이 받는 요청이 실패하면 한동안 쉬었다가 다시 채운다', async () => {
  const box = inbox(2_000)
  await readMail('느림', box.read); box.grow(400); box.slow(1_000); box.asked.length = 0
  for (let i = 0; i < 5; i += 1) { await readMail('느림', box.read, null, NOW); await reachBack('느림', 1_990 * MIN, box.read, NOW + i * 3_000).catch(() => {}) }
  assert.deepEqual([box.asked.filter((limit) => limit >= 1_000).length, known('느림').has('m2400')], [1, true])
  box.slow(Infinity)
  await reachBack('느림', 1_990 * MIN, box.read, NOW + 11 * MIN)
  assert.equal(known('느림').has('m2200'), true)
})

test('시계가 어긋난 컴퓨터는 떨어진 때에 잰 값이 같을 때만 맞춘다', () => {
  for (const at of [0, 100, 200, 300]) learn('밀린 소식', NOW + at - 20 * MIN, NOW + at)
  assert.equal(offsetOf('밀린 소식'), 0)
  for (const [i, late] of [40, 3, 12].entries()) learn('제각각', NOW + i * MIN - late * MIN, NOW + i * MIN)
  assert.equal(offsetOf('제각각'), 0)
  for (const i of [0, 1, 2]) learn('빠름', NOW + i * MIN + 5 * MIN - 200 * i, NOW + i * MIN)
  assert.equal(offsetOf('빠름'), 5 * MIN)
  for (const i of [3, 4, 5]) learn('빠름', NOW + i * MIN - 5 * MIN, NOW + i * MIN) // 시계를 다시 맞춘 뒤. 이미 맞춰 둔 만큼 뺀 시각이 온다
  assert.equal(offsetOf('빠름'), 0)
  for (const i of [0, 1, 2]) learn('조금 늦음', NOW + i * MIN - 4_000, NOW + i * MIN)
  assert.equal(offsetOf('조금 늦음'), 0)
})
test('시각만 옮기고, 한도가 풀리는 때와 다른 값은 그대로 둔다', () => {
  const value = { startedAt: NOW, updatedAt: null, size: NOW, resetsAt: NOW, created_at: new Date(NOW).toISOString(), title: '2026-12-25', at: 3, list: [{ since: NOW, text: '가' }] }
  assert.deepEqual(shifted(value, 5 * MIN), { ...value, startedAt: NOW - 5 * MIN, created_at: new Date(NOW - 5 * MIN).toISOString(), list: [{ since: NOW - 5 * MIN, text: '가' }] })
  assert.equal(shifted(value, 0), value)
})

test('꺼진 것으로 본 컴퓨터에는 줄 서 있던 요청을 보내지 않고, 돌아왔는지만 확인한다', async () => {
  let asked = 0
  const direct = async () => { asked += 1; return { agents: [] } }
  await assert.rejects(reach('꺼짐', async () => away(), async () => {}))
  assert.equal(isDown('꺼짐'), true)
  await assert.rejects(get(READS.working(), '꺼짐', { direct }), downError())
  assert.equal(asked, 0)
  await assert.rejects(reach('꺼짐', async () => 1, () => get(READS.working(), '꺼짐', { direct, knock: true })))
  await new Promise((done) => setTimeout(done, 5))
  assert.deepEqual([asked, isDown('꺼짐'), await reach('꺼짐', async () => 1, async () => {})], [1, false, 1])
})
test('요청을 거절한 컴퓨터는 명령이 늦어도 꺼진 것으로 보지 않는다', async () => {
  await assert.rejects(get(READS.asking('waiting'), '거절', { direct: async () => refused(), command: async () => away() }), { code: 'invalid_argument' })
})
test('상태로 골라 받지 못하는 Orca에서는 모두 받아 가려낸다', async () => {
  const asked: string[] = [], agents = [{ orcaSessionId: '1', title: '가', state: 'working' }, { orcaSessionId: '2', title: '나', state: 'waiting' }]
  const read: Reader = async ({ params, shape }) => {
    const { state } = z.object({ state: z.optional(z.string()) }).parse(params)
    asked.push(state ?? '모두')
    if (state && state !== 'working') refused()
    return shape.parse({ agents: agents.filter((agent) => !state || agent.state === state) })
  }
  for (const now of [0, 3_000, 6_000]) {
    const { working, asking } = await readSessions('옛것', now, read)
    assert.deepEqual([working.length, asking.length], [1, 1])
  }
  assert.deepEqual(asked.slice(-2), ['모두', '모두'])
})
test('늦으면 앞서 읽은 것을 쓰고, 늦게 실패해도 프로그램을 멈추지 않는다', async () => {
  const slow = <T>(ms: number, run: () => T) => new Promise<T>((done, fail) => { setTimeout(() => { try { done(run()) } catch (error) { fail(error) } }, ms) })
  assert.deepEqual([await within(slow(1, () => '새것'), 50, '앞의 것'), await within(slow(40, () => '새것'), 5, '앞의 것'), await within(slow(20, away), 5, '앞의 것')], ['새것', '앞의 것', '앞의 것'])
  await assert.rejects(within(slow(1, away), 50, '앞의 것'))
  await new Promise((done) => setTimeout(done, 50))
})
test('달라지지 않은 작업은 아무리 많아도 다시 읽지 않는다', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW })
  const ids = Array.from({ length: 600 }, (_, i) => `많음${i}`), signal = signalOf(compare(undefined, ids.map((id) => ({ orcaSessionId: id, state: 'working', updatedAt: NOW - 30 * MIN }))))
  let outputs = 0, workers = 0
  const read: Reader = async ({ method, params, shape }) => {
    if (method === 'orchestration.workerShow') { workers += 1; return shape.parse({ dispatch: { assigneePaneKey: z.object({ dispatch: z.string() }).parse(params).dispatch } }) }
    outputs += 1
    return shape.parse({ projection: { runId: null, stage: { activity: 'working', backgroundWait: null } }, transcript: null })
  }
  const all = () => Promise.all(ids.map((id) => readJob({ id, bot: '1', host: '', title: '', note: null, agent: 'claude', where: '', state: 'working', at: null, dispatch: id }, 'ko', signal, { read, room: () => false })))
  t.mock.timers.tick(5_000); await all()
  assert.deepEqual([outputs, workers], [600, 600])
  t.mock.timers.tick(5_000); await all()
  assert.deepEqual([outputs, workers], [600, 600])
})
test('에이전트가 달라질 때 적힌 시각으로 시계 차이를 재고, 사용량을 잰 때도 함께 맞춘다', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW })
  const host = '앞선 시계', read: Reader = async ({ method, shape }) => {
    const agent = { orcaSessionId: '1', state: 'working', updatedAt: Date.now() + 5 * MIN - offsetOf(host) }
    return shape.parse(method === 'worktree.ps' ? { worktrees: [{ agents: [agent] }] } : { agents: [agent] })
  }
  for (let i = 0; i < 5; i += 1) { await readSignal(host, read); t.mock.timers.tick(MIN) }
  assert.equal(offsetOf(host), 5 * MIN)
  // 멈춘 지 1분 뒤인데 사용량은 멈추기 1분 전에 잰 것이다. 시계를 맞추지 않으면 멈춘 뒤에 잰 것으로 보인다
  const since = Date.now() - MIN, usage = { status: 'ok', rateLimits: { updatedAt: since - MIN + 5 * MIN, five: { usedPercent: 10, resetsAt: null } } }, stop = { host, session: 's1', limit: { at: Date.now() + 60 * MIN } as Parameters<typeof roomNow>[0]['limit'], since }
  roomNow(stop, Date.now(), async () => usage)
  await new Promise((done) => setTimeout(done, 5))
  assert.equal(roomNow(stop, Date.now(), async () => usage), false)
})
test('연결하지 못한 컴퓨터는 등록된 이름으로 한 번만 적는다', () => {
  const machines = [{ id: '', os: 'darwin' as const }, { id: 'env-1', name: 'Studio' }]
  assert.deepEqual(offlineIn(['Studio', 'Attic'], ['env-1', '', 'env-9'], machines), ['Studio', 'Attic', '', 'env-9'])
})
