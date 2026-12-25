import test from 'node:test'
import assert from 'node:assert/strict'
import { know } from '../panel/bots.ts'
import { layoutOf } from '../panel/layout.ts'
import { START, type State } from '../panel/state.ts'
import { floatView } from '../panel/asks.ts'
import { flowView, summary } from '../panel/view.ts'
import { speak } from '../panel/words.ts'
import { botOf } from '../src/bots/roster.ts'
import { letterOf } from '../src/mail/handoffs.ts'
import type { Reader } from '../src/orca/reads.ts'
import { SHAPES } from '../src/orca/shapes.ts'
import { heard, type Signal, signalOf } from '../src/orca/signal.ts'
import type { Ask, BotFlow, Doing, GroupFlow, Next, Work } from '../src/types.ts'
import { readChat } from '../src/work/chats.ts'
import { liveOf, toolKind } from '../src/work/live.ts'

const MIN = 60_000, NOW = Date.now()
const said = { role: 'assistant', timestamp: NOW - MIN, blocks: [{ type: 'text', text: '확인했습니다.' }] }
const output = (projection: object, messages: unknown[] = [said]) => SHAPES.output.parse({ projection: { stage: { activity: 'working' }, ...projection }, transcript: { messages } })
const kindOf = (projection: object, messages?: unknown[]) => liveOf(output(projection, messages)).doing?.kind

test('같은 도구는 어느 에이전트가 쓰든 같은 동작으로 읽는다', () => {
  const kinds = (names: string) => new Set(names.split(' ').map(toolKind))
  assert.deepEqual([
    kinds('Bash bash shell exec_command run_shell_command run_terminal_cmd local_shell'), kinds('Edit edit Write Diff apply_patch write_file str_replace_editor MultiEdit'),
    kinds('Read read read_file Grep grep_search Glob ls list_directory view_image'), kinds('Task Agent spawn_agent'), kinds('WebSearch WebFetch web_search google_web_search web-fetch'),
    kinds('mcp__shell__read mcp__web__search TodoWrite request_user_input toString constructor')
  ].map((found) => [...found]), [['command'], ['edit'], ['read'], ['delegate'], ['web'], ['tool']])
  assert.deepEqual([null, undefined, ''].map(toolKind), ['tool', 'tool', 'tool'])
})
test('작업이 자기를 맡긴 봇에게 물었는지, 사람을 기다리는지, 다음 지시를 기다리는지 가른다', () => {
  const at = (activity: string, categories?: string[]) => kindOf({ stage: { activity }, ...(categories ? { attention: { categories } } : {}) })
  assert.deepEqual([at('waiting'), at('blocked'), at('done'), at('idle')], ['blocked', 'blocked', 'wait', 'wait'])
  assert.deepEqual([at('working', ['input']), at('blocked', ['approval']), at('done', ['input'])], ['asks', 'asks', 'asks'])
  assert.deepEqual([at('working', []), at('working', ['report']), at('done', ['report'])], ['think', 'think', 'wait'])
  // 시작하기 전에 사람을 기다리는 작업에는 아직 출력이 없다. 꺼진 세션은 무엇을 기다리든 꺼진 것이다.
  assert.deepEqual([kindOf({ stage: { activity: 'blocked' } }, []), kindOf({ liveness: { verdict: 'exited' }, stage: { activity: 'blocked' }, attention: { categories: ['input'] } })], ['blocked', 'gone'])
  assert.equal(kindOf({ attention: '다른 모양' }), 'think')
})
test('Orca가 모른다고 적은 작업은 대기로 단정하지 않고 출력을 보고 가린다', () => {
  const running = { role: 'assistant', timestamp: NOW, blocks: [{ type: 'tool-call', name: 'shell', state: 'running' }] }
  assert.deepEqual([kindOf({ stage: { activity: 'unknown' } }, [running]), kindOf({ stage: { activity: 'unknown' } }), kindOf({ stage: { activity: 'unknown' } }, [])], ['command', 'think', undefined])
})
test('사람을 기다리는 대화는 마지막 말과 함께 내 답이 필요한 것으로 읽는다', async () => {
  const entries = [{ kind: 'message', role: 'user', text: '배포해 줘' }, { kind: 'message', role: 'assistant', text: '배포해도 될까요?' }, { kind: 'tool', name: 'Bash', state: 'running' }], ask = (async ({ shape }: Parameters<Reader>[0]) => shape.parse({ entries })) as Reader
  const chat = { id: 's', title: '대화', home: false, closed: false, lastActivityAt: null, lastAsked: null }, session = (state: string) => ({ orcaSessionId: 's', paneKey: null, title: null, worktreeId: null, hostId: null, agent: 'claude', state, updatedAt: NOW - 5 * MIN })
  const read = (state: string) => readChat({ bot: { id: 'b', host: 'h' }, chat, session: session(state) }, { known: [], runs: [] }, 'ko', undefined, null, ask)
  const found = await Promise.all(['waiting', 'blocked', 'working'].map(read))
  assert.deepEqual(found.map((item) => [item.doing?.kind, item.doing?.since, item.now?.text]), [['blocked', NOW - 5 * MIN, '배포해도 될까요?'], ['blocked', NOW - 5 * MIN, '배포해도 될까요?'], ['command', NOW - 5 * MIN, '배포해도 될까요?']])
})
test('묻고 기다리기 시작하면 일을 멈춘 것으로 보고 세션을 다시 묻게 한다', () => {
  const row = (more: object) => ({ sessionId: 's', status: 'idle', ...more }), first = heard(null, { type: 'snapshot', sessions: [row({})] }), next = heard(first ?? null, { type: 'status', session: row({ awaitsAnswer: true }) })
  assert.ok(first && next)
  const turn = (state: Parameters<typeof signalOf>[0]): Signal['turn'] => signalOf(state).turn
  assert.ok(turn(next) > turn(first))
})
test('결정을 묻는 메시지는 소식이 아니라 질문이다', () => {
  const kind = (type: string) => letterOf({ id: 'm', type, from_handle: 'a', to_handle: 'b', run_id: null, subject: '제목', body: '', created_at: new Date(NOW).toISOString() }).kind
  assert.deepEqual(['decision_gate', 'question', 'status', 'merge_ready'].map(kind), ['question', 'question', 'news', 'news'])
})

const work = (id: string, kind: Doing['kind'], more: Partial<Work> = {}): Work => ({ id, kind: 'chat', title: `일 ${id}`, agent: 'claude', where: '', state: 'working', at: null, doing: { kind, since: NOW - 3 * MIN }, now: null, before: null, by: null, got: [], ...more })
const bot = (id: string, more: Partial<BotFlow> = {}): BotFlow => ({ id, seen: null, asks: [], waits: [], held: 0, next: null, work: [], ...more }), group = (...bots: BotFlow[]): GroupFlow => ({ id: 'g', told: [], handoffs: [], bots, unread: [], outside: [] })
const askFor = (chat: string): Ask => ({ id: `q-${chat}`, number: 1, title: '질문', text: '', at: NOW, chat })
const draw = (item: GroupFlow, more: Partial<State> = {}, several = false) => flowView([item, ...(several ? [group()] : [])].map((one, i) => ({ group: { ...one, id: `g${i}` }, title: `그룹 ${i}`, layout: layoutOf(one, 400) })), { ...START, ...more }, NOW)
speak('ko')
know([{ id: 'a', name: '가람', host: '', look: '' }, { id: 'b', name: '나래', host: '', look: '', paused: true }])

test('사람을 기다리는 일은 질문과 함께 맨 위에 두고, 내 답이 필요한 것으로 센다', () => {
  const stuck = group(bot('a', { work: [work('1', 'blocked')] })), html = draw(stuck)
  assert.match(html, /내 답을 기다리는 일 1건[^]*data-key="stuck-1" data-talk="a" data-chat="1"[^]*사람의 답이나 승인을 기다리는 중[^]*class="timeline"/)
  assert.match(draw(group(bot('a', { work: [work('1', 'blocked', { now: { text: '배포해도 될까요?', at: NOW } })] }))), /data-key="stuck-1"[^]*class="said"[^>]*>배포해도 될까요\?</) // 봇이 한 말이 있으면 그 말을 적는다
  assert.match(draw(group(bot('a', { work: [work('2', 'blocked', { kind: 'job', dispatch: 'ctx_1' })] }))), /data-key="stuck-2" data-talk="a" data-dispatch="ctx_1"/)
  assert.match(floatView([stuck], { ...START, unseen: ['g'] }, NOW), /1건/) // 화면 밖에 있으면 떠 있는 단추에도 들어간다
  assert.deepEqual([summary([stuck]).needs, summary([stuck]).run], [1, 0])
  // 봇이 같은 대화에서 질문을 따로 올렸으면 한 번만 보인다.
  const both = group(bot('a', { work: [work('1', 'blocked')], asks: [askFor('1')] }))
  assert.equal(summary([both]).needs, 1)
  assert.doesNotMatch(draw(both), /data-key="stuck-1"/)
  assert.equal(summary([group(bot('a', { work: [work('1', 'blocked')], asks: [askFor('2')] }))]).needs, 2)
})
test('내 답이 필요한 일이 남은 그룹은 모두 쉬는 중이라고 적지 않는다', () => {
  const stuck = group(bot('a', { work: [work('1', 'blocked')] })), now = (html: string) => /class="group-now">(.*?)<\/span>/.exec(html)?.[1]
  assert.deepEqual([now(draw(stuck, {}, true)), now(draw(stuck, { folded: ['g0'] }, true)), now(draw(group(bot('a')), {}, true))], ['내 답 필요 1건', '<b>내 답 필요 1건</b>', '모두 쉬는 중'])
})
test('맡긴 봇의 답을 기다리는 작업은 멈춘 일이 아니라 결과를 기다리는 일로 그린다', () => {
  const html = draw(group(bot('a', { work: [work('1', 'asks', { kind: 'job' })] })))
  assert.match(html, /class="job[^"]* waits/)
  assert.match(html, /봇 답 대기/)
  assert.doesNotMatch(html, /data-key="rest-1"/)
})
test('명단에서 일시정지한 봇을 가려낸다', () => {
  const { bots } = SHAPES.bots.parse({ bots: [{ id: 'a', name: '가람', paused: true }, { id: 'b', name: '나래', paused: false }, { id: 'c', name: '다솜' }, { id: 'd', name: '라온', paused: '다른 모양' }] })
  assert.deepEqual(bots.map((bot) => !!botOf(bot, '').paused), [true, false, false, false])
})
test('일시정지한 봇에는 다음 예약 대신 일시정지됨을 적는다', () => {
  const next: Next = { at: NOW + 60 * MIN, title: '아침 점검' }, html = (id: string, value: Next | null) => draw(group(bot(id, { next: value })))
  assert.match(html('a', next), /가람, [^<]* 예약/)
  assert.match(html('b', null), /<span>나래, 일시정지됨<\/span>/)
  assert.match(html('b', null), /title="나래, 일시정지됨"/)
  // 기다리는 일이 있어 멈춘 봇에도 적는다. 이유는 그대로 둔다.
  const stopped = (id: string) => draw(group(bot(id, { waits: [{ id: 'w', title: '검토', text: '검토를 기다림', at: NOW, wakes: null }], held: 1 })))
  assert.match(stopped('b'), /<span class="said"[^>]*>일시정지됨 · 검토를 기다림<\/span>/)
  assert.match(stopped('a'), /<span class="said"[^>]*>검토를 기다림<\/span>/)
})
