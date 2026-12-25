import test from 'node:test'
import assert from 'node:assert/strict'
import type { Reader } from '../src/orca/reads.ts'
import { compare, heard, marksOf, quiet, readSignal, SAFE_MS, type Signal, still } from '../src/orca/signal.ts'
import { agentIn, workerNow, workerOf } from '../src/work/workers.ts'
import { readMail } from '../src/mail/box.ts'
import { readSessions } from '../src/work/sessions.ts'
import { hide } from '../src/util/secrets.ts'

const row = (sessionId: string, status = 'working', updatedAt = 1) => ({ sessionId, status, updatedAt })
const all = (...sessions: unknown[]) => ({ type: 'snapshot', sessions }), one = (session: unknown) => ({ type: 'status', session })
/** 소식을 차례로 반영한 상태. */
const after = (...news: unknown[]) => news.reduce<ReturnType<typeof heard>>((state, item) => (state === undefined ? state : heard(state, item)), null)
const full = (state: ReturnType<typeof heard>) => { assert.ok(state); return state }
const signal = (rev: number, turn = rev, since = 0): Signal => ({ rev, since, turn, of: () => ({ rev, since }), at: () => null, busy: () => false, kids: () => [], behind: () => false, limit: () => null, lifted: () => false })
/** 정해 둔 답을 주고, 무엇을 물었는지 적는다. */
const reader = (answers: Record<string, unknown>) => { const asked: string[] = []; return { asked, read: (async ({ method }) => { asked.push(method); const answer = answers[method]; if (answer instanceof Error) throw answer; return answer }) as Reader } }

test('달라진 대화의 차례만 늘고, 하던 일을 계속하는 동안에는 시작하거나 멈춘 차례가 그대로다', () => {
  const first = full(after(all(row('가'), row('나')))), next = full(heard(first, one(row('가', 'working', 2))))
  assert.notEqual(next.marks.get('가')?.rev, first.marks.get('가')?.rev)
  assert.equal(next.marks.get('나')?.rev, first.marks.get('나')?.rev)
  assert.deepEqual([next.turn === first.turn, next.rev > first.rev, next.marks.get('가')?.at], [true, true, 2])
  const stopped = full(heard(next, one(row('가', 'idle', 3))))
  assert.ok(stopped.turn > next.turn)
  assert.equal(full(heard(stopped, { type: 'removed', sessionIds: ['가'] })).marks.has('가'), false)
})
test('뒤에서 도는 명령이 생기거나 끝난 것도 일을 시작하거나 멈춘 것으로 본다', () => {
  const first = full(after(all(row('가')))), next = full(heard(first, one({ ...row('가'), backgroundTasks: [{ id: 'x' }] })))
  assert.ok(next.turn > first.turn)
})
test('전체 상태를 받기 전의 소식은 쓰지 않고, 이름만 알리는 소식과 모르는 소식은 무시한다', () => {
  assert.equal(after(one(row('가'))), null)
  const first = full(after(all(row('가'))))
  assert.equal(heard(first, { type: 'snapshot', sessions: [], namingActiveSessionIds: ['가'] }), first)
  assert.equal(heard(first, { type: '새 소식' }), first)
  assert.equal(heard(null, { type: 'snapshot', sessions: [], namingActiveSessionIds: [] }), null)
})
test('더 오지 않거나 모양이 달라진 소식이면 그만 듣는다', () => {
  const first = full(after(all(row('가'))))
  for (const news of [{ type: 'end' }, { type: 'status', session: {} }, null, '글']) assert.equal(heard(first, news), undefined)
})
test('한 번에 물은 상태는 앞의 것과 견주어 달라진 에이전트만 새 차례를 준다', () => {
  const agent = (paneKey: string, state = 'working', text = '') => ({ paneKey, state, text }), first = compare(undefined, [agent('가'), agent('나')])
  assert.equal(compare(first, [agent('나'), agent('가')]), first, '순서만 다르면 그대로다')
  const said = compare(first, [agent('가', 'working', '새 말'), agent('나')])
  assert.deepEqual([said.marks.get('나'), said.turn], [first.marks.get('나'), first.turn])
  assert.notEqual(said.marks.get('가')?.rev, first.marks.get('가')?.rev)
  assert.ok(compare(said, [agent('가', 'done', '새 말'), agent('나')]).turn > said.turn)
  assert.ok(compare(said, [agent('나')]).turn > said.turn, '사라진 에이전트도 달라진 것이다')
})
test('달라진 것이 없고, 달라진 직후에 읽은 것이 아니고, 오래되지 않았을 때만 앞서 읽은 것을 쓴다', () => {
  const now = { rev: 3, since: 10_000 }, read = (at: number, mark: number | null = 3) => ({ at, mark })
  assert.equal(still(read(12_000), now, 20_000), true)
  assert.equal(still(read(10_500), now, 20_000), false, '달라진 직후에 서둘러 읽었다')
  assert.equal(still(read(12_000, 2), now, 20_000), false, '그 뒤로 달라졌다')
  assert.equal(still(read(12_000), now, 12_000 + SAFE_MS), false, '오래됐다')
  assert.equal(still(read(12_000, null), null, 20_000), false, '어느 에이전트인지 모른다')
  assert.equal(still(undefined, now, 20_000), false)
})
test('지금 하는 말은 조용한 지 오래된 에이전트일수록 뜸하게 확인하되, 1분은 넘기지 않는다', () => {
  const now = { rev: 3, since: 0 }, lasts = (at: number) => [5, 10, 15, 30, 59, 60].map((s) => s * 1_000).filter((age) => quiet({ at, mark: 3 }, now, at + age)).length
  assert.deepEqual([1_000, 2_000, 20_000, 40_000, 600_000].map(lasts), [0, 1, 3, 4, 5])
  assert.equal(quiet({ at: 20_000, mark: 2 }, now, 21_000), false)
  assert.equal(quiet({ at: 102_000, mark: 3 }, { rev: 3, since: 100_000, at: 10_000 }, 150_000), true, '방금 알았어도 오래전부터 조용했다')
})
test('이 컴퓨터는 일하는 에이전트가 있을 때만 상태를 묻고, 묻지 못하면 모두 읽게 한다', async () => {
  const busy = { 'agent.list': { agents: [{}] }, 'worktree.ps': { worktrees: [{ agents: [{ paneKey: '가', state: 'working' }] }] } }
  const quiet = reader({ 'agent.list': { agents: [] } })
  assert.ok(await readSignal('', quiet.read))
  assert.deepEqual(quiet.asked, ['agent.list'])
  const working = reader(busy), first = await readSignal('', working.read), next = await readSignal('', working.read)
  assert.ok(first && next)
  assert.deepEqual([working.asked.length, next.rev, marksOf(next, ['가', null, '없음'])], [4, first.rev, `${first.of('가')?.rev},,`])
  assert.equal(await readSignal('', reader({ 'agent.list': new Error('모르는 명령') }).read), null)
  await assert.rejects(readSignal('', reader({ 'agent.list': Object.assign(new Error('꺼짐'), { code: 'remote_runtime_unavailable' }) }).read), { message: '꺼짐' })
})
test('작업을 맡은 에이전트는 한 번만 묻고, 알아내지 못하면 한동안 다시 묻지 않는다', async () => {
  assert.deepEqual(['structured-agent-session-ab-12:ef-34', 'tab:pane', '', null].map(agentIn), ['ab-12', 'tab:pane', null, null])
  const known = reader({ 'orchestration.workerShow': { dispatch: { assigneePaneKey: 'structured-agent-session-s1:x' } } })
  assert.equal(workerNow('d1'), null)
  assert.deepEqual([await workerOf('d1', '', known.read, 0), await workerOf('d1', '', known.read, 1), workerNow('d1'), known.asked.length], ['s1', 's1', 's1', 1])
  const missing = reader({ 'orchestration.workerShow': new Error('없음') })
  for (const now of [0, 1_000, 61_000]) assert.equal(await workerOf('d2', '', missing.read, now), null)
  assert.equal(missing.asked.length, 2)
})
test('일을 시작하거나 멈춘 에이전트가 없으면 세션 목록과 메시지를 다시 묻지 않는다', async () => {
  const session = { orcaSessionId: 's', title: '봇', worktreeId: 'w', state: 'working' }, sessions = reader({ 'agent.list': { agents: [session], truncated: false } })
  const ask = (now: number, turn: number) => readSessions('소식', now, sessions.read, signal(turn))
  const first = await ask(0, 1)
  assert.equal(await ask(3_000, 1), first)
  assert.equal(sessions.asked.length, 1)
  await ask(6_000, 2); await ask(19_000, 2)
  assert.equal(sessions.asked.length, 7, '일을 시작하거나 멈췄거나, 한동안 묻지 않았으면 일하는 것과 사람을 기다리는 것을 다시 묻는다')
  const mail = reader({ 'orchestration.inbox': { messages: [] } }), look = (now: number, rev: number, turn: number) => readMail('소식', mail.read, signal(rev, turn), now)
  await look(10_000, 1, 1); await look(13_000, 1, 1); await look(16_000, 2, 1)
  assert.equal(mail.asked.length, 1, '하던 일을 계속하는 동안에는 드물게 읽는다')
  await look(20_000, 2, 1); await look(23_000, 3, 3)
  assert.equal(mail.asked.length, 3)
})
test('비밀값은 같은 글을 다시 가려도 똑같이 가려진다', () => {
  const secret = `열쇠 ${'ghp_'}${'a1B2'.repeat(9)}`, out = hide(secret)
  assert.ok(!out.includes('a1B2a1B2'))
  assert.deepEqual([hide(secret), hide('평범한 제목'), hide('평범한 제목')], [out, '평범한 제목', '평범한 제목'])
})
