import test from 'node:test'
import assert from 'node:assert/strict'
import { know } from '../panel/bots.ts'
import { cover } from '../panel/fold.ts'
import { layoutOf } from '../panel/layout.ts'
import { START, type State } from '../panel/state.ts'
import { flowView } from '../panel/view.ts'
import { speak } from '../panel/words.ts'
import type { Reader } from '../src/orca/reads.ts'
import { SHAPES } from '../src/orca/shapes.ts'
import { compare, heard, type Signal, signalOf } from '../src/orca/signal.ts'
import type { GroupFlow, Helper, Work } from '../src/types.ts'
import { readChat } from '../src/work/chats.ts'
import { helpersOf, waitingOn } from '../src/work/helpers.ts'
import { readJob } from '../src/work/jobs.ts'

const MIN = 60_000, NOW = Date.now()
// Orca 앱이 실제로 보낸 기록의 모양. 글만 바꿨다.
const kid = (id: string, more: object = {}) => ({ id, providerId: `p-${id}`, kind: 'agent', name: '이름', description: `맡은 일 ${id}`, agentType: 'web-fetch', model: 'm', state: 'working', membership: 'live', operation: { toolName: 'WebFetch', basis: 'reported', observedAt: NOW }, firstObservedAt: NOW - 5 * MIN, observedAt: NOW, stoppable: true, invocation: { invocationId: 'i', generation: 1 }, ...more })
const command = (id: string) => ({ id, providerId: id, kind: 'command', description: '시험 돌리기', state: 'working', membership: 'live', operation: { toolName: 'Bash', input: 'cat 비밀.txt', basis: 'reported', observedAt: NOW }, firstObservedAt: NOW, observedAt: NOW, stoppable: true })
const signalFrom = (children: unknown, more: object = {}): Signal => { const state = heard(null, { type: 'snapshot', sessions: [{ sessionId: 's', status: 'working', updatedAt: NOW, children, ...more }] }); assert.ok(state); return signalOf(state) }
const ids = (signal: Signal) => helpersOf(signal, 's').map(({ id }) => id)

test('도는 하위 에이전트만 고르고, 뒤에서 돌린 명령과 끝난 것은 빼고, 먼저 시작한 것부터 놓는다', () => {
  const signal = signalFrom([kid('늦음', { firstObservedAt: NOW - MIN }), kid('이름'), command('명령'), kid('끝남', { state: 'done', membership: 'settled', outcome: 'succeeded' }), kid('늦은 기록', { membership: 'settled' }), kid('쉼', { state: 'idle', operation: undefined }), { kind: 'agent' }, null])
  assert.deepEqual(ids(signal), ['이름', '늦음'])
  assert.deepEqual([signalFrom(undefined), signalFrom(null), signalFrom('이상함'), signalFrom([])].map(ids), [[], [], [], []])
  assert.deepEqual([helpersOf(null, 's'), helpersOf(signal, '모름'), helpersOf(signal, null)], [[], [], []])
})
test('맡은 일과 지금 쓰는 도구의 종류만 내보내고, 명령의 내용은 내보내지 않는다', () => {
  const signal = signalFrom([kid('1', { operation: { toolName: 'Bash', input: 'cat 비밀.txt' } }), kid('2', { description: ' ', operation: undefined }), kid('3', { description: undefined, name: undefined, operation: { toolName: '새 도구' } }), kid('4', { state: 'waiting' }), kid('5', { state: 'blocked' }), kid('6', { operation: '다른 모양', firstObservedAt: undefined, description: 'token ghp_abcdefghijklmnopqrstuvwxyz0123456789 확인' })])
  const helpers = helpersOf(signal, 's'), by = new Map(helpers.map((item) => [item.id, item]))
  assert.deepEqual(by.get('1'), { id: '1', title: '맡은 일 1', doing: 'command', since: NOW - 5 * MIN })
  assert.deepEqual(['2', '3', '4', '5', '6'].map((id) => by.get(id)?.doing), [null, 'tool', 'wait', 'blocked', null])
  assert.deepEqual(['2', '3'].map((id) => by.get(id)?.title), ['이름', 'web-fetch'])
  assert.equal(by.get('6')?.since, null)
  assert.ok(!JSON.stringify(helpers).includes('비밀') && !JSON.stringify(helpers).includes('ghp_'))
})
test('이 컴퓨터의 상태에서도 읽고, 살아 있는지 Orca도 모르는 것은 보이지 않는다', () => {
  const row = (more: object) => ({ orcaSessionId: 's', state: 'working', mainAgent: { state: 'done' }, subagentObservation: 'live', children: [kid('1')], ...more })
  const read = (more: object) => signalOf(compare(undefined, SHAPES.states.parse({ worktrees: [{ agents: [row(more)] }] }).worktrees.flatMap((item) => item.agents)))
  assert.deepEqual([ids(read({})), read({}).behind('s')], [['1'], true])
  assert.deepEqual([ids(read({ subagentObservation: 'unverifiable' })), read({ subagentObservation: 'unverifiable' }).behind('s')], [[], false])
  assert.equal(read({ mainAgent: { state: 'working' } }).behind('s'), false)
})
test('봇이 말을 마쳤고 뒤에서 돌린 것만 돌면, 생각하는 중이 아니라 그 결과를 기다리는 것이다', () => {
  const behind = (children: unknown, status: string) => signalFrom(children, { status }).behind('s')
  assert.deepEqual([behind([command('1')], 'idle'), behind([kid('1')], 'idle'), behind([kid('1')], 'working'), behind([], 'idle'), behind([kid('1', { membership: 'settled', state: 'done' })], 'idle')], [true, true, false, false, false])
  const crew: Helper[] = [{ id: '1', title: '일', doing: null, since: null }], kinds = (helpers: Helper[], rests: boolean) => (['think', 'background', 'wait', 'command', 'gone', 'limit'] as const).map((kind) => waitingOn({ kind, since: 1 }, helpers, rests)?.kind)
  assert.deepEqual(kinds([], false), ['think', 'background', 'wait', 'command', 'gone', 'limit'])
  assert.deepEqual(kinds([], true), ['background', 'background', 'wait', 'command', 'gone', 'limit'])
  assert.deepEqual(kinds(crew, false), ['think', 'delegate', 'delegate', 'command', 'gone', 'limit'])
  assert.deepEqual(kinds(crew, true), ['delegate', 'delegate', 'delegate', 'command', 'gone', 'limit'])
  // 이름을 아는 명령을 함께 기다리면 그 이름이 남는다.
  assert.deepEqual(waitingOn({ kind: 'background', since: 1, note: '전체 시험' }, crew, true), { kind: 'background', since: 1, note: '전체 시험' })
  assert.equal(waitingOn(null, crew, true), null)
})
test('하위 에이전트가 도구를 바꾼 것만으로는 일을 시작하거나 멈춘 것으로 보지 않는다', () => {
  const after = (children: unknown[]) => { const first = heard(null, { type: 'snapshot', sessions: [{ sessionId: 's', status: 'working', children: [kid('1')] }] }), next = heard(first ?? null, { type: 'status', session: { sessionId: 's', status: 'working', children } }); assert.ok(first && next); return { turned: next.turn > first.turn, moved: next.rev > first.rev, doing: helpersOf(signalOf(next), 's')[0]?.doing } }
  assert.deepEqual(after([kid('1', { operation: { toolName: 'Edit' } })]), { turned: false, moved: true, doing: 'edit' })
  assert.equal(after([kid('1'), kid('2')]).turned, true)
  assert.equal(after([kid('1', { membership: 'settled', state: 'done' })]).turned, true)
  assert.equal(after([]).turned, true)
})
test('작업과 대화가 저마다 부른 하위 에이전트를 담는다', async () => {
  const said = { role: 'assistant', timestamp: NOW, blocks: [{ type: 'text', text: '나머지는 나눠 돌리고 있습니다.' }] }
  const read = (async ({ method, shape }: Parameters<Reader>[0]) => shape.parse(method === 'orchestration.workerShow' ? { dispatch: { assigneePaneKey: 's' } } : { projection: { stage: { activity: 'working' } }, transcript: { messages: [said] } })) as Reader
  const job = { id: 'j1', bot: 'b', host: 'h', title: '시험', agent: 'claude', where: '', state: 'working', at: NOW - MIN, dispatch: 'd1', note: null, source: null } as unknown as Parameters<typeof readJob>[0]
  const found = await readJob(job, 'ko', signalFrom([kid('1')], { status: 'idle' }), { read, room: () => false })
  assert.deepEqual([found.helpers?.map(({ id }) => id), found.doing?.kind], [['1'], 'delegate'])
  assert.equal((await readJob({ ...job, id: 'j2', state: 'blocked' }, 'ko', signalFrom([kid('1')]), { read })).helpers, undefined)
  const chat = { id: 's', title: '대화', home: false, closed: false, lastActivityAt: null, lastAsked: null }, session = { orcaSessionId: 's', paneKey: null, title: null, worktreeId: null, hostId: null, agent: 'claude', state: 'working', updatedAt: NOW }
  const entries = [{ kind: 'message', role: 'user', text: '나눠서 시험해 줘' }, { kind: 'message', role: 'assistant', text: '둘로 나눠 맡겼습니다.' }], ask = (async ({ shape }: Parameters<Reader>[0]) => shape.parse({ entries })) as Reader
  const talk = (children: unknown, status: string) => readChat({ bot: { id: 'b', host: 'h' }, chat, session }, { known: [], runs: [] }, 'ko', undefined, signalFrom(children, { status }), ask)
  const busy = await talk([kid('1'), kid('2')], 'working'), rests = await talk([kid('1')], 'idle'), waits = await talk([command('1')], 'idle')
  assert.deepEqual([busy, rests, waits].map((item) => [item.helpers?.length, item.doing?.kind]), [[2, 'think'], [1, 'delegate'], [0, 'background']])
})

const helpers = (count: number): Helper[] => Array.from({ length: count }, (_, i) => ({ id: `h${i}`, title: `나눈 일 ${i}<b>`, doing: i ? 'read' : null, since: NOW - (i + 1) * MIN }))
const work = (more: Partial<Work> = {}): Work => ({ id: 'w', kind: 'job', title: '장바구니 시험', agent: 'claude', where: '', state: 'working', at: null, doing: { kind: 'command', since: NOW }, now: { text: '마지막 말', at: NOW }, before: null, by: null, got: [], ...more })
know([{ id: '1', name: '하나', host: '', look: '' }])
const draw = (item: Work, state: Partial<State> = {}): string => {
  const group: GroupFlow = { id: 'g', told: [], handoffs: [], unread: [], outside: [], bots: [{ id: '1', seen: null, asks: [], waits: [], held: 0, next: null, work: [item] }] }
  return flowView([{ group, title: '', layout: layoutOf(group, 400) }], { ...START, ...state }, NOW)
}
const rows = (html: string) => html.match(/class="kid /g)?.length ?? 0

test('접힌 작업에는 수만, 펼친 작업에는 하위 에이전트마다 한 줄이 나온다', () => {
  speak('ko')
  const folded = draw(work({ helpers: helpers(3) })), open = draw(work({ helpers: helpers(3) }), { job: 'w' })
  assert.match(folded, /하위 3</)
  assert.match(folded, /title="하위 에이전트 3개 실행 중"/)
  assert.deepEqual([rows(folded), rows(open)], [0, 3])
  assert.match(open, /나눈 일 1&lt;b&gt;<\/span><span class="do">읽기<\/span><span data-since="\d+">2<small>분 <\/small>/)
  assert.match(open, /나눈 일 0&lt;b&gt;<\/span><span class="do"><\/span>/) // 무엇을 하는지 모르면 지어내지 않는다
  assert.ok(!open.includes('crew-count'))
  assert.match(draw(work({ helpers: helpers(1), now: null })), /하위 1</) // 덧붙일 말이 없어도 수는 보인다
})
test('하위 에이전트가 없거나 끝나면 아무것도 남지 않는다', () => {
  for (const item of [work(), work({ helpers: [] })]) for (const state of [{}, { job: 'w' }]) assert.ok(!/crew|하위/.test(draw(item, state)))
})
test('하위 에이전트를 기다리는 일은 결과를 기다린다고 적고, 같은 설명을 되풀이하지 않는다', () => {
  const doing = { kind: 'delegate', since: NOW, note: '나눈 일' } as const, open = draw(work({ helpers: helpers(2), doing }), { job: 'w' })
  assert.match(draw(work({ helpers: helpers(2), doing })), /<span class="do">결과 대기<\/span>/)
  assert.ok(!open.includes('맡긴 하위 작업을 기다리는 중: 나눈 일'))
  assert.match(cover('1', '하나', [work({ helpers: helpers(2), doing })], false), /장바구니 시험 \(결과 대기\)/) // 한 줄로 접힌 카드의 도움말도 같은 말을 쓴다
  assert.match(draw(work({ doing }), { job: 'w' }), /맡긴 하위 작업을 기다리는 중: 나눈 일/) // 누구에게 맡겼는지 모르면 지금처럼 적는다
})
test('아주 많으면 여덟 줄까지만 보이고 나머지는 수로 적는다', () => {
  const [eight, more] = [8, 11].map((count) => draw(work({ helpers: helpers(count) }), { job: 'w' }))
  assert.deepEqual([rows(eight ?? ''), rows(more ?? '')], [8, 8])
  assert.ok(more?.includes('외 3개') && !eight?.includes('외 '))
  speak('en')
  assert.match(draw(work({ helpers: helpers(1) })), /1 agent</)
  assert.match(draw(work({ helpers: helpers(11) }), { job: 'w' }), /11 subagents running[\s\S]*and 3 more/)
  speak('ko')
})
