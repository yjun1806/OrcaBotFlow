import test from 'node:test'
import assert from 'node:assert/strict'
import { know } from '../panel/bots.ts'
import { bundlesOf } from '../panel/bundles.ts'
import { relatedTo } from '../panel/related.ts'
import { START } from '../panel/state.ts'
import { titleOf } from '../panel/story.ts'
import { worksPart } from '../panel/works.ts'
import { chainOf, chatOf } from '../src/flow/chain.ts'
import { handoffs, letterOf } from '../src/mail/handoffs.ts'
import type { RawChat, RawLetter } from '../src/orca/shapes.ts'
import type { BotFlow, GroupFlow, Item, Told, Work } from '../src/types.ts'
import { leftAt, startOf } from '../src/util/start.ts'
import { askedOf, handedIn, watcher } from '../src/work/asked.ts'
import type { LiveTalk } from '../src/work/chats.ts'
import { toldFor } from '../src/work/heard.ts'
import { itemsFor, numbered } from '../src/work/items.ts'
import type { LiveJob } from '../src/work/jobs.ts'

// 이끎이의 홈 대화(h)가 자기의 다른 대화(p)에 일을 맡기고, 그 대화가 만듦이(m)와 시험이(q)에게 나눠 준다.
const MIN = 60_000, NOW = Date.parse('2026-12-27T00:30:00Z'), ago = (minutes: number) => NOW - minutes * MIN
const CHATS: Readonly<Record<string, readonly string[]>> = { lead: ['h', 'p', 'p2'], maker: ['m', 'mh'], tester: ['q'] }
const chat = (id: string): RawChat => ({ id, title: `대화 ${id}`, home: id === 'h' || id === 'mh', homeOf: null, lastActivityAt: null, lastAsked: null })
const bots = Object.entries(CHATS).map(([id, chats]) => ({ id, host: '', chats: chats.map(chat) })), owner = new Map(Object.entries(CHATS).flatMap(([bot, chats]) => chats.map((id) => [id, bot] as const)))
const address = (to: string) => (to.includes(':') ? to : `orca_session_id:${to}`)
const mail = (id: string, from: string, to: string, minutes: number, subject: string, more: Partial<RawLetter> = {}) => letterOf({ id, type: 'question', from_handle: address(from), to_handle: address(to), run_id: null, thread_id: null, subject, body: '', created_at: new Date(ago(minutes)).toISOString(), ...more })
type Letters = ReturnType<typeof mail>[]
const linkedOf = (messages: Letters) => handoffs({ messages, jobs: [], sessionBot: owner, aliases: new Map(), now: NOW })
const talk = (id: string, more: Partial<LiveTalk> = {}): LiveTalk => ({ id, bot: owner.get(id) ?? '', host: '', kind: 'chat', title: `대화 ${id}`, home: id === 'h' || id === 'mh', agent: 'claude', where: '', state: 'working', at: null, dispatch: null, sign: null, run: null, now: null, before: null, doing: { kind: 'think', since: null }, asked: { kind: 'message', text: '무엇' }, ...more })
const job = (id: string, bot: string, more: Partial<LiveJob> = {}): LiveJob => ({ id, bot, host: '', kind: 'job', title: `작업 ${id}`, note: null, agent: 'codex', where: '', state: 'working', at: ago(1), dispatch: id, run: null, now: null, before: null, doing: { kind: 'think', since: null }, source: null, ...more })
const item = (id: string, bot: string, number: number | null, more: Partial<Item> = {}): Item => ({ id, bot, number, title: `일 ${id}`, state: 'working', parent: null, jobs: [], chat: null, goal: null, note: null, at: ago(90), made: ago(90), ...more })
const ITEMS = [item('i12', 'lead', 12), item('i13', 'maker', 13, { state: 'waiting' })], named = (_: string, title: string) => numbered(ITEMS)(title)
const LETTERS = [mail('a', 'h', 'p', 20, '항목 점검'), mail('b', 'p', 'm', 15, '서버 항목 확인', { type: 'handoff' }), mail('c', 'p', 'run:run_q', 14, '시험 항목 확인', { thread_id: 'z' }), mail('d', 'q', 'run:run_p', 12, 'Re: 시험 항목 확인', { type: 'status', thread_id: 'c' })]
/** 대화와 작업마다 「시킨 봇의 대화 / 맨 위의 대화와 그 이름」. */
const trace = (letters: Letters, ...work: (LiveJob | LiveTalk)[]) => { const chain = chainOf({ bots, work, linked: linkedOf(letters), named }); return work.map((one) => { const { by, root, about } = chain.of(one); return [by?.work ?? null, root && `${root.id} ${root.title}`, about] }) }

test('받은 말에서 일을 맡긴 대화와 제목을 읽고, 답과 보고, 안내는 건너뛴다', () => {
  const from = (title: string, kind = 'question', chat = '2f48-aa') => `──── From: ORCA_SESSION_ID:${chat.toUpperCase()} (orca_session_id:${chat}) (${kind}) ────\nSubject: ${title}\n\n본문`
  assert.deepEqual(handedIn([from('Re: 물음', 'status'), from('끝', 'worker_done'), '사람이 한 말', from('항목 점검', 'handoff')]), { chat: '2f48-aa', title: '항목 점검' })
  assert.deepEqual(handedIn([`[Orca: 2 messages from other agents]\n${from('첫째', 'question', 'c1')}\n\n${from('둘째', 'question', 'c2')}`])?.chat, 'c2', '한꺼번에 받았으면 나중 것이다')
  assert.deepEqual([handedIn([null, undefined, '──── From: ORCA:ITEMS (orca:items) (status) ──── Subject: 바뀜']), handedIn([from('', 'question')])], [null, null])
  const watch = watcher(), found = { chat: 'p', title: '항목 점검' }
  assert.deepEqual([watch.task('m', null), watch.task('m', found), watch.task('m', null)], [null, found, found], '대화가 길어져 머리말을 못 읽어도 기억한다')
  watch.done([], new Set(['q']), NOW)
  assert.equal(watch.task('m', null), null)
})
test('대화가 맡은 일은 주소가 달라도 답한 대화로 알고, 되물은 것은 새 일로 보지 않는다', () => {
  const { taskOf } = linkedOf([...LETTERS, mail('e', 'm', 'p', 10, '어느 쪽으로 할까요?'), mail('f', 'p', 'm', 9, 'Re: 어느 쪽으로 할까요?', { type: 'status', thread_id: 'e' }), mail('g', 'm', 'p', 8, '알림', { type: 'status' })])
  assert.deepEqual(['p', 'm', 'q', 'h', 'p2'].map((id) => taskOf(id)?.id ?? null), ['a', 'b', 'c', null, null])
  assert.deepEqual([taskOf('q')?.from, taskOf('q')?.to, taskOf('q')?.work, 'thread' in (taskOf('q') ?? {})], ['lead', 'tester', 'p', false])
  const again = linkedOf([...LETTERS, mail('b2', 'p', 'm', 5, '서버 항목 다시'), mail('b3', 'p', 'run:run_m', 4, '아직 답하지 않은 일')]).taskOf
  assert.deepEqual([again('m')?.id, again('m', { until: ago(7) })?.id], ['b2', 'b'])
  assert.deepEqual(['서버 항목 확인 본문이 이어짐', '아직 답하지', '모르는 제목', '시험 항목 확인'].map((title) => again('m', { hint: { chat: 'p', title } })?.id), ['b', 'b3', 'b2', 'b2'], '머리말에 적힌 일이 먼저이고, 다른 대화가 답한 일은 아니다')
})
test('하는 일에 이미 적힌 메시지는 봇끼리 넘긴 맥락에 다시 넣지 않는다', () => {
  const { between } = linkedOf([mail('a', 'h', 'm', 20, '하나'), mail('b', 'h', 'q', 10, '둘')]), ids = (shown?: ReadonlySet<string>) => between(['lead', 'maker', 'tester'], ['maker', 'tester'], shown).map(({ id }) => id)
  assert.deepEqual([ids(), ids(new Set(['a']))], [['a', 'b'], ['b']])
})
test('작업을 나눠 준 대화는 제목이 하나뿐이고 홈 대화가 아닐 때만 안다', () => {
  const chats = [chat('p'), chat('h'), { ...chat('x'), title: '같은 이름' }, { ...chat('y'), title: '같은 이름' }]
  assert.deepEqual(['대화 p', '대화 h', '같은 이름', '없음', null].map((title) => chatOf({ chats }, title)), ['p', null, null, null, null])
})
test('일이 갈라져 나온 맨 위의 대화를 찾고, 여러 일을 다루는 홈 대화에서 멈춘다', () => {
  assert.deepEqual(trace(LETTERS, talk('p'), talk('m'), talk('q')), [['h', null, null], ['p', 'p 항목 점검', null], ['p', 'p 항목 점검', null]])
  assert.deepEqual(trace(LETTERS, talk('m')), [['p', 'p 항목 점검', null]], '맨 위의 대화가 쉬고 있어도 같다')
  assert.deepEqual(trace(LETTERS, talk('m'), talk('p', { asked: { kind: 'direct', text: '내가 시킴' } })), [['p', 'p 대화 p', null], [null, null, null]], '그 대화에서 내가 시킨 일이면 앞서 받은 일과 상관없다')
  assert.deepEqual(trace([mail('a', 'h', 'p', 800, '옛일'), ...LETTERS.slice(1)], talk('m')), [['p', 'p 대화 p', null]])
  assert.deepEqual(trace([mail('x', 'p', 'm', 9, '가'), mail('y', 'm', 'p2', 8, '나'), mail('z', 'p2', 'p', 7, '다')], talk('m'), talk('p2'), talk('p')).map(([, root]) => typeof root), ['string', 'string', 'string'], '돌고 돌아도 멈춘다')
})
test('대화에 적힌 머리말이 가리키는 일을 따라간다', () => {
  const letters = [...LETTERS, mail('x', 'p2', 'm', 2, '방금 받은 다른 일')], handed = { chat: 'p', title: '서버 항목 확인' }
  assert.deepEqual([trace(letters, talk('m'))[0]?.[0], trace(letters, talk('m', { handed }))[0]?.[0]], ['p2', 'p'])
})
test('사람이 시킨 일과 예약은 앞서 받은 메시지와 잇지 않고, 홈 대화는 그 메시지를 다룰 때만 잇는다', () => {
  for (const kind of ['direct', 'schedule'] as const) assert.deepEqual(trace(LETTERS, talk('m', { asked: { kind, text: '무엇' } })), [[null, null, null]])
  const home = [LETTERS[0] ?? mail('a', 'h', 'p', 20, ''), mail('b', 'p', 'mh', 15, '서버 항목 확인')]
  assert.deepEqual(['서버 항목 확인 본문', '다른 말'].map((text) => trace(home, talk('mh', { asked: { kind: 'message', text } }))[0]), [['p', 'p 항목 점검', null], [null, null, null]])
})
test('나눠 준 대화를 아는 작업은 그 대화를 따라가고, 제목의 번호는 가까운 것을 쓴다', () => {
  assert.deepEqual(trace(LETTERS, job('j', 'lead', { source: { toString: () => '' } as never }), job('k', 'lead', { source: '대화 p' }), job('l', 'lead', { source: '대화 h' })).map(([, root]) => root), [null, 'p 항목 점검', null])
  const letters = [mail('a', 'h', 'p', 20, '업무 12 묶어서 처리'), mail('b', 'p', 'm', 15, 'item #13 서버'), mail('c', 'p', 'q', 14, '시험')]
  assert.deepEqual(trace(letters, talk('m'), talk('q'), job('j', 'tester', { title: '업무 13 다시 시험' })).map(([, , about]) => about), ['i13', 'i12', 'i13'])
  assert.deepEqual(trace([mail('a', 'h', 'p', 20, '업무 12 묶어서 처리'), mail('b', 'p', 'p2', 15, '업무 13 서버'), mail('c', 'p2', 'm', 14, '시험')], talk('m')).map(([, , about]) => about), ['i13'])
})
test('제목 맨 앞의 번호만 할 일로 읽고, 날짜와 개수, 끝난 일, 겹치는 번호는 읽지 않는다', () => {
  const find = numbered([...ITEMS, item('i3', 'lead', 3), item('i699', 'lead', 699), item('i200', 'lead', 200, { state: 'done' }), item('x', 'lead', 300), item('y', 'maker', 300), item('n', 'lead', null)]), id = (title: string | null) => find(title)?.id ?? null
  assert.deepEqual(['업무 12 qa', '항목 #3 고치기', 'Item 12 fix', 'work item #12', '할 일 12, 13 함께', '업무 12: 고치기', '699 고치기', '699. 고치기', '699 - 고치기', ' 699'].map(id), ['i12', 'i3', 'i12', 'i12', 'i12', 'i12', 'i699', 'i699', 'i699', 'i699'])
  assert.deepEqual(['#12 병합', 'PR 12 검토', '12 고치기', '업무 3 가지', '업무 12개', '699.1 배포', '699/2 나눔', '699:30 회의', '699-1 정리', '#699 병합', '699% 늘림', '699명 옮기기', '200 끝난 일', '300 겹침', '고치기 699', '888 없음', '', null].map(id), Array.from({ length: 18 }, () => null))
  assert.deepEqual(itemsFor(['lead'], [item('밖', 'maker', 13, { state: 'planned' })], [{ id: 'm', kind: 'chat', dispatch: null, about: '밖' }]).map((one) => one.id), ['밖'])
})

know(['lead', 'maker', 'tester'].map((id) => ({ id, name: { lead: '이끎이', maker: '만듦이', tester: '시험이' }[id] ?? id, host: '', look: '' })))
/** 넘긴 메시지를 따라 만든 그룹. 화면에 보내는 것과 같은 모양이다. */
const groupOf = (letters: Letters, talks: readonly LiveTalk[], more: Partial<GroupFlow> = {}): GroupFlow => {
  const chain = chainOf({ bots, work: talks, linked: linkedOf(letters), named }), works = talks.map((one) => { const origin = chain.of(one); return { bot: one.bot, work: { ...one, ...origin, ...(origin.by ? { title: origin.by.title, at: origin.by.at, asked: null } : {}), got: [] } as Work } })
  return { id: 'g', told: [], handoffs: [], unread: [], outside: [], bots: bots.map(({ id }): BotFlow => ({ id, seen: null, asks: [], waits: [], held: 0, next: null, work: works.filter((one) => one.bot === id).map(({ work }) => work) })), ...more }
}
const shape = (group: GroupFlow) => { const { bundles, single, loose } = bundlesOf(group); return [bundles.map(({ title, lead, own, by, parts }) => [title, lead, own?.id ?? null, by?.kind ?? null, ...parts.map((part) => `${part.bot} ${part.title}`)]), [...single, ...loose].map((part) => part.title)] }
const said = (id: string, chat: string, minutes: number, text = '점검해 줘'): Told => ({ id, bot: 'lead', chat, text, at: ago(minutes), exact: true })

test('한 대화에서 나눠 준 일은 그 대화의 일로 묶이고, 그 대화가 쉬거나 하나만 남아도 그대로다', () => {
  const parts = ['maker 서버 항목 확인', 'tester 시험 항목 확인']
  assert.deepEqual(shape(groupOf(LETTERS, [talk('p'), talk('m'), talk('q')])), [[['항목 점검', 'lead', 'p', null, ...parts]], []])
  assert.deepEqual(shape(groupOf(LETTERS, [talk('m'), talk('q')])), [[['항목 점검', 'lead', null, null, ...parts]], []])
  assert.deepEqual(shape(groupOf(LETTERS, [talk('q')])), [[['항목 점검', 'lead', null, null, 'tester 시험 항목 확인']], []])
})
test('갈라져 나온 대화를 알면 그 대화가 쉬고 있어도 다른 대화에 잇지 않는다', () => {
  const by = { id: 'b', from: 'lead', to: 'maker', run: null, kind: 'handoff', title: '서버', body: null, at: ago(10), job: null, work: 'h' } as const, root = { id: 'p', bot: 'lead', title: '항목 점검', by: null }
  const one = groupOf([], [talk('h', { at: ago(30) })]), group = { ...one, bots: one.bots.map((bot) => (bot.id === 'maker' ? { ...bot, work: [{ ...job('j', 'maker'), by, root, got: [] }] } : bot)) }
  assert.deepEqual(shape(group), [[['항목 점검', 'lead', null, null, 'maker 작업 j']], ['대화 h']])
})
test('홈 대화에서 따로 맡긴 일은 서로 묶지 않는다', () => {
  const letters = [mail('a', 'h', 'm', 20, '하나'), mail('b', 'h', 'q', 10, '둘')]
  assert.deepEqual(shape(groupOf(letters, [talk('h'), talk('m'), talk('q')])), [[], ['하나', '둘', '대화 h']])
})
test('내가 한 말에는 그 대화에서 나온 일만 잇고, 업무의 이름은 맡은 일의 제목이다', () => {
  const works = [talk('p'), talk('m'), talk('q')], mine = groupOf(LETTERS, works, { told: [said('t', 'h', 21)] })
  assert.deepEqual(shape(mine), [[['항목 점검', 'lead', 'p', 'me', 'maker 서버 항목 확인', 'tester 시험 항목 확인']], []])
  assert.equal(bundlesOf(mine).bundles[0]?.said, false, '내가 한 말이 아니라 맡은 일의 이름이다')
  assert.deepEqual(relatedTo(mine, 't'), { bot: 'lead', own: ['p'], handed: ['m', 'q'] })
  assert.equal(relatedTo({ ...mine, told: [said('t', 'p2', 21)] }, 't'), null, '같은 봇의 다른 대화에서 한 말이다')
  assert.equal(relatedTo({ ...mine, told: [said('t', 'h', 19)] }, 't'), null, '일을 넘긴 뒤에 한 말이다')
  assert.deepEqual(relatedTo({ ...mine, told: [said('t', 'p', 18)] }, 't')?.handed, ['m', 'q'], '맨 위의 대화에서 바로 한 말이다')
})
test('내가 한 말에서 여러 대화로 나뉜 일은 그 말을 이름으로 쓴다', () => {
  const letters = [mail('a', 'h', 'p', 20, '서버 쪽'), mail('b', 'h', 'p2', 20, '시험 쪽'), mail('c', 'p', 'm', 15, '서버 확인'), mail('d', 'p2', 'q', 14, '시험 확인')], one = groupOf(letters, [talk('m'), talk('q')], { told: [said('t', 'h', 21)] })
  assert.deepEqual([shape(one), bundlesOf(one).bundles[0]?.said], [[[['점검해 줘', 'lead', null, 'me', 'maker 서버 확인', 'tester 시험 확인']], []], true])
})
test('넘겨받은 대화가 다시 넘긴 일은 그 봇이 다른 일을 함께 해도 이어진다', () => {
  const letters = [mail('a', 'h', 'p', 40, '가'), mail('b', 'p', 'p2', 30, '나'), mail('c', 'p2', 'm', 20, '다'), mail('d', 'm', 'q', 10, '라')]
  assert.deepEqual(relatedTo(groupOf(letters, [talk('m'), talk('mh'), talk('q')], { told: [said('t', 'p2', 25)] }), 't')?.handed, ['m', 'q'])
})
test('일을 넘긴 대화에서 그 전에 한 말을 고른다', () => {
  const group = groupOf(LETTERS, [talk('m')]), works = group.bots.flatMap(({ id, work }) => work.map((one) => ({ ...one, bot: id }))), line = (id: string, chat: string, minutes: number) => ({ id, bot: 'lead', chat, sign: '', text: id, body: null, at: ago(minutes), after: null, before: null })
  const pick = (...lines: ReturnType<typeof line>[]) => toldFor({ works, handoffs: [], members: ['lead', 'maker'] }, new Map([['lead', lines]]), NOW + 60 * MIN).map(({ id }) => id)
  assert.deepEqual(pick(line('먼저', 'h', 40), line('바로 앞', 'h', 25), line('다른 대화', 'p2', 21), line('넘긴 뒤', 'h', 16)), ['바로 앞'])
  const top = groupOf(LETTERS.slice(1), [talk('m')]).bots.flatMap(({ id, work }) => work.map((one) => ({ ...one, bot: id })))
  assert.deepEqual(toldFor({ works: top, handoffs: [], members: ['lead', 'maker'] }, new Map([['lead', [line('맨 위에서', 'p', 25), line('홈에서', 'h', 20)]]]), NOW + 60 * MIN).map(({ id }) => id), ['맨 위에서'], '맨 위의 대화가 받은 일이 없으면 그 대화에서 한 말이다')
})
test('제목에 번호로 적힌 할 일에 묶고, 그 할 일의 이름과 상태를 쓴다', () => {
  const letters = [mail('a', 'h', 'm', 20, '업무 12 서버'), mail('b', 'h', 'q', 10, '업무 12 시험')], one = groupOf(letters, [talk('m'), talk('q')], { items: ITEMS, told: [said('t', 'h', 21)] })
  assert.deepEqual(shape(one), [[['일 i12', 'lead', null, 'me', 'maker 업무 12 서버', 'tester 업무 12 시험']], []])
  assert.match(worksPart(one, START, NOW), /title="#12 일 i12"/)
  assert.deepEqual(shape(groupOf([mail('a', 'h', 'm', 20, '업무 13 서버')], [talk('m')], { items: ITEMS })), [[], ['일 i13']], '맡은 봇의 할 일이면 한 줄이다')
  const tree = ITEMS.map((one) => (one.id === 'i13' ? { ...one, parent: 'i12' } : one)), [bundle] = bundlesOf(groupOf([mail('a', 'h', 'm', 20, '업무 13 서버'), mail('b', 'h', 'q', 10, '업무 13 시험')], [talk('m'), talk('q')], { items: tree })).bundles
  assert.deepEqual([bundle?.title, bundle?.parts.map((part) => [part.bot, part.title, part.works.map(({ id }) => id)])], ['일 i12', [['maker', '일 i13', ['m']], ['tester', '업무 13 시험', ['q']]]], '다른 봇의 할 일을 거드는 일은 그 봇의 줄에 섞지 않는다')
})
test('할 일로 적지 않은 일도 같은 아이콘과 이름으로 상태를 적는다', () => {
  const html = (more: Partial<LiveTalk>) => worksPart(groupOf([], [talk('p2', more)]), START, NOW), act = (more: Partial<LiveTalk>) => (/data-key="act">([^]*?)<\/span><\/button>/.exec(html(more))?.[1] ?? '').replace(/<i class="sep">·<\/i>/g, ' · ').replace(/<[^>]+>/g, '')
  assert.match(html({}), /st-working/)
  assert.deepEqual([act({}), act({ doing: { kind: 'background', since: null } }), act({ doing: { kind: 'blocked', since: null } })], ['진행 중 · 이끎이', '진행 중 · 이끎이 · 결과 대기', '확인 필요 · 이끎이'])
})
test('홈 대화가 답을 읽는 중이면 그 일을 직접 하는 것처럼 적지 않는다', () => {
  const asked = askedOf({ texts: ['──── From: A (orca_session_id:p) (status) ──── Subject: Re: 항목 점검'], bot: 'lead', chat: 'h', plans: [], runs: [] })
  assert.deepEqual([asked?.title, asked?.reply], ['항목 점검', true])
  const one = { ...talk('h', { title: '항목 점검', asked: { kind: 'message', text: '항목 점검', reply: true } }), by: null, got: [] } as Work
  assert.deepEqual([titleOf(one), titleOf({ ...one, home: false }), titleOf({ ...one, asked: { kind: 'message', text: '' } })], ['답 확인: 항목 점검', '항목 점검', '항목 점검'])
})
test('어느 대화에서 나온 일인지 적혀 있지 않으면 모른다고 답한다', () => {
  const by = { id: 'b', from: 'lead', to: 'maker', run: null, kind: 'handoff', title: '', body: null, at: 5, job: null } as const, root = { id: 'p', bot: 'lead', title: '', by: { ...by, at: 3, work: 'h' } }
  assert.deepEqual([leftAt({ by, at: 9 }, 'h'), leftAt({ by: { ...by, work: 'h' }, at: 9 }, 'h'), leftAt({ by: { ...by, work: 'z' }, at: 9 }, 'h')], [undefined, 5, null])
  assert.deepEqual([leftAt({ by: { ...by, work: 'p' }, root, at: 9 }, 'h'), leftAt({ by: { ...by, work: 'p' }, root, at: 9 }, 'p'), leftAt({ by: null, root, at: 9 }, 'p')], [3, 5, 9])
  assert.deepEqual([startOf({ by, root })?.at, startOf({ by })?.at, startOf({ by, root: { ...root, by: null } })], [3, 5, null])
})
