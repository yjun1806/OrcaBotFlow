import test from 'node:test'
import assert from 'node:assert/strict'
import * as z from 'zod/mini'
import type { ask } from '../src/orca/cli.ts'
import { letterOf } from '../src/mail/handoffs.ts'
import { liveOf, unsure } from '../src/work/live.ts'
import { mailOf, reachBack, readMail } from '../src/mail/box.ts'
import { get, isMissing, type Reader } from '../src/orca/reads.ts'
import { type RawOutput, SHAPES } from '../src/orca/shapes.ts'
import { planOf } from '../src/work/plans.ts'
import { pool } from '../src/util/run.ts'
import { reach } from '../src/orca/reach.ts'
import { readSessions } from '../src/work/sessions.ts'

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms)), away = Object.assign(new Error('꺼짐'), { code: 'remote_runtime_unavailable' })
const want = (method: string) => ({ method, params: {}, args: [method], shape: z.object({ n: z.number() }) })

test('바로 읽히면 명령을 쓰지 않고, 모양이 달라졌으면 명령으로 읽고 한동안 그대로 둔다', async () => {
  const used: string[] = [], direct = async (method: string) => { used.push('바로'); return method === 'ok' ? { n: 1 } : { 다른: '모양' } }, command: typeof ask = async (_args, shape) => { used.push('명령'); return shape.parse({ n: 2 }) }
  assert.deepEqual([await get(want('ok'), '', { direct, command, now: 0 }), used.splice(0)], [{ n: 1 }, ['바로']])
  assert.deepEqual([await get(want('changed'), '', { direct, command, now: 0 }), used.splice(0)], [{ n: 2 }, ['바로', '명령']])
  assert.deepEqual([await get(want('changed'), '', { direct, command, now: 1_000 }), used.splice(0)], [{ n: 2 }, ['명령']])
  await get(want('changed'), '', { direct, command, now: 400_000 })
  assert.deepEqual(used, ['바로', '명령'])
})
test('컴퓨터가 꺼졌거나 명령으로도 안 되는 것은 실패로 두고, 다음에도 바로 읽어 본다', async () => {
  let calls = 0
  const command = async () => { calls += 1; throw new Error('없는 작업') }
  await assert.rejects(get(want('gone'), 'mini', { direct: async () => { throw away }, command }), { message: '꺼짐' })
  assert.equal(calls, 0)
  await assert.rejects(get(want('missing'), '', { direct: async () => { throw new Error('없음') }, command }), { message: '없는 작업' })
  await assert.rejects(get(want('missing'), '', { direct: async () => { throw new Error('없음') }, command }), { message: '없음' })
  assert.equal(calls, 1, '명령도 안 되는 것은 한동안 명령을 띄우지 않는다')
  assert.deepEqual(await get(want('missing'), '', { direct: async () => ({ n: 3 }), command }), { n: 3 })
})
test('Orca에 없는 요청은 명령으로도 한 번만 물어보고, 한동안 다시 묻지 않는다', async () => {
  let calls = 0
  const absent = Object.assign(new Error('없음'), { code: 'method_not_found' }), ways = { direct: async () => { calls += 1; throw absent }, command: async () => { calls += 1; throw new Error('모르는 명령') } }
  for (const now of [0, 1_000, 2_000]) await assert.rejects(get(want('absent'), 'old', { ...ways, now }), isMissing)
  assert.equal(calls, 2)
  await assert.rejects(get(want('absent'), 'old', { ...ways, now: 400_000 }), isMissing)
  assert.equal(calls, 4)
})
test('목록에서 모양이 다른 항목만 버리고, 모두 다르면 실패로 둔다', () => {
  const job = { id: '1', state: 'working' }
  assert.deepEqual(SHAPES.jobs.parse({ items: [job, { id: 2, state: 'working' }] }).items.map((item) => item.id), ['1'])
  assert.equal(SHAPES.jobs.parse({ items: [{ id: '2', state: null }] }).items.length, 1)
  assert.deepEqual(SHAPES.jobs.parse({ items: [] }).items, [])
  assert.equal(SHAPES.jobs.safeParse({ items: [{ 다른: '모양' }] }).success, false)
})
test('정한 수까지만 함께 실행하고 순서를 지킨다', async () => {
  let now = 0, most = 0
  const out = await pool([5, 1, 3, 2], 2, async (n) => { most = Math.max(most, now += 1); await wait(n); now -= 1; return n * 10 })
  assert.deepEqual([out, most, await pool([], 3, async () => 1)], [[50, 10, 30, 20], 2, []])
})

const raw = (n: number) => ({ id: `m${n}`, type: 'status', from_handle: 'a', to_handle: 'b', run_id: null, subject: `제목 ${n}`, body: '', created_at: new Date(n * 60_000).toISOString() })
const limitOf = z.object({ limit: z.number() })
const server = (count: number) => {
  let size = count
  const asked: number[] = [], read: Reader = async ({ params, shape }) => {
    const { limit } = limitOf.parse(params)
    asked.push(limit)
    return shape.parse({ messages: Array.from({ length: Math.min(limit, size) }, (_, i) => raw(size - i)) })
  }
  return { asked, read, grow: (n: number) => { size += n } }
}
test('메시지는 처음에만 많이 받고, 그 뒤로는 아는 메시지에 닿을 때까지만 받는다', async () => {
  const box = server(2_000), first = await readMail('가', box.read)
  assert.deepEqual([first.length, first[0]?.id, box.asked.splice(0)], [300, 'm2000', [300]])
  assert.equal(await readMail('가', box.read), first)
  box.grow(2)
  assert.deepEqual([(await readMail('가', box.read)).length, box.asked.splice(0)], [302, [6, 6]])
  box.grow(50)
  const later = await readMail('가', box.read)
  assert.deepEqual([later.length, new Set(later.map((letter) => letter.id)).size, later[0]?.id, box.asked.splice(0)], [352, 352, 'm2052', [6, 100]])
})
test('오래된 메시지는 필요한 때까지만 채우고, 필요 없어지면 버린다', async () => {
  const box = server(2_000)
  await readMail('나', box.read); box.asked.length = 0
  await reachBack('나', 1_800 * 60_000, box.read)
  assert.deepEqual([mailOf('나').length, box.asked.splice(0)], [300, []])
  await reachBack('나', 1_200 * 60_000, box.read)
  assert.deepEqual([mailOf('나').length, box.asked.splice(0)], [1_000, [1_000]])
  await reachBack('나', 1_990 * 60_000, box.read)
  assert.deepEqual([mailOf('나').length, mailOf('나')[0]?.id, box.asked], [300, 'm2000', []])
})
test('오래된 메시지 앞이 한참 비어 있어도 같은 것을 되풀이해 받지 않는다', async () => {
  const H = 3_600_000, now = 1_000 * H, since = now - 3 * H, asked: number[] = []
  const times = [...Array.from({ length: 700 }, (_, i) => now - i * 10_000), ...Array.from({ length: 1_500 }, (_, i) => since - 2 * H - i * 1_000)], all = times.map((time, i) => ({ ...raw(1), id: `n${i}`, created_at: new Date(time).toISOString() }))
  const read: Reader = async ({ params, shape }) => { const { limit } = limitOf.parse(params); asked.push(limit); return shape.parse({ messages: all.slice(0, limit) }) }
  for (let i = 0; i < 8; i++) { await readMail('라', read); await reachBack('라', since, read) }
  assert.deepEqual(asked.filter((limit) => limit > 300), [1_000])
})
test('세션은 가끔만 모두 받고 그 사이에는 일하는 것과 사람을 기다리는 것만 받는다', async () => {
  const asked: string[] = [], agents = [{ orcaSessionId: '1', title: '가', state: 'working' }, { orcaSessionId: '2', title: '나', state: 'done' }, { orcaSessionId: '3', title: '다', state: 'waiting' }, { orcaSessionId: '4', title: '라', state: 'blocked' }]
  const read: Reader = async ({ params, shape }) => { const { state } = z.object({ state: z.optional(z.string()) }).parse(params); asked.push(state ?? '모두'); return shape.parse({ agents: agents.filter((agent) => !state || agent.state === state) }) }
  const [first, second] = [await readSessions('다', 0, read), await readSessions('다', 3_000, read)]
  assert.deepEqual([first.working, first.asking, first.names], [second.working, second.asking, second.names])
  assert.deepEqual([first.working, first.asking, first.names].map((list) => list.map((item) => item.title)), [['가'], ['다', '라'], ['가', '나', '다', '라']])
  await readSessions('다', 21_000, read)
  assert.deepEqual(asked, ['모두', 'working', 'waiting', 'blocked', '모두'])
})
test('꺼진 컴퓨터는 두 번째부터 기다리지 않고, 응답이 돌아오면 다시 읽는다', async () => {
  let on = false, runs = 0
  const run = async () => { runs += 1; if (!on) throw away; return '읽음' }, knock = async () => { if (!on) throw away }
  await assert.rejects(reach('mini', run, knock)); await assert.rejects(reach('mini', run, knock)); await wait(1)
  assert.equal(runs, 1)
  on = true
  await assert.rejects(reach('mini', run, knock)); await wait(1)
  assert.deepEqual([await reach('mini', run, knock), runs], ['읽음', 2])
  await assert.rejects(reach('', async () => { throw away }, knock)); assert.equal(await reach('', async () => '이 컴퓨터', knock), '이 컴퓨터')
})
type Messages = NonNullable<RawOutput['transcript']>['messages']
test('출력을 조금만 받아도 앞서 읽은 말이 이어지고, 멈춘 까닭을 모르면 알린다', () => {
  const said = (at: number, text: string) => ({ role: 'assistant', timestamp: at, blocks: [{ type: 'text', text }] }), output = (messages: Messages): RawOutput => ({ projection: { runId: 'r', stage: { activity: 'working' } }, transcript: { messages } })
  const all = [said(1, '첫 번째 말입니다.'), said(2, '두 번째 말입니다.'), said(3, '세 번째 말입니다.')], long = liveOf(output(all)), before = liveOf(output(all.slice(0, 2)))
  const earlier = [before.before, before.now]
  assert.deepEqual(liveOf(output(all.slice(2)), 0, 'ko', earlier), long)
  assert.deepEqual(liveOf(output(all.slice(1)), 0, 'ko', earlier), long)
  assert.deepEqual([liveOf(output([]), 0, 'ko', earlier).now, liveOf(output([]), 2, 'ko', earlier).before], [before.now, null])
  const task = { role: 'tool', timestamp: 0, blocks: [{ type: 'background-task', state: 'working' }] }
  assert.deepEqual([unsure(output(all)), unsure(output([task, ...all])), unsure(output([...all, task])), unsure({ transcript: null })], [true, false, false, false])
})
test('요청 하나만 실패한 컴퓨터는 꺼진 것으로 보지 않는다', async () => {
  const knock = async () => {}
  await assert.rejects(reach('studio', async () => { throw Object.assign(new Error('오류'), { code: 'internal_error' }) }, knock))
  assert.equal(await reach('studio', async () => '읽음', knock), '읽음')
})
test('메시지에서 달라지지 않는 것은 받을 때 한 번만 뽑는다', () => {
  assert.deepEqual(letterOf({ ...raw(1), subject: 'Re: 저장 구조', type: 'handoff' }), { id: 'm1', from: 'a', to: 'b', run: null, kind: 'answer', title: '저장 구조', body: '', at: 60_000 })
})
test('손으로만 돌리는 예약은 다음 시각이 없는 것으로 본다', () => {
  const next = (nextRunAt: number | null) => planOf({ id: 'p', bot: { botId: 'b' }, nextRunAt })[0]?.next
  assert.deepEqual([next(Date.UTC(9999, 0, 2)), next(null), next(Date.UTC(2027, 0))], [0, 0, Date.UTC(2027, 0)])
  assert.deepEqual(planOf({ id: 'p', nextRunAt: 1 }), [])
})
