import test from 'node:test'
import assert from 'node:assert/strict'
import { floatView } from '../panel/asks.ts'
import { know } from '../panel/bots.ts'
import { isFresh, nextStale, sightsOf } from '../panel/fresh.ts'
import { layoutOf } from '../panel/layout.ts'
import { botKey, relatedTo } from '../panel/related.ts'
import { START, type State } from '../panel/state.ts'
import { flowView, summary } from '../panel/view.ts'
import { NOBODY, type Outside, outsideOf, readOutside, sentOut } from '../src/flow/outside.ts'
import { handoffs, letterOf, type Traced } from '../src/mail/handoffs.ts'
import type { Reader } from '../src/orca/reads.ts'
import type { RawChat, RawLetter } from '../src/orca/shapes.ts'
import type { BotFlow, Doing, GroupFlow, Work } from '../src/types.ts'
import type { BotLists } from '../src/work/lists.ts'

// 이끎이와 만듦이는 그룹에 있고, 바깥이와 남은 그룹에 없다. s-로 시작하는 것은 대화의 번호다.
const MIN = 60_000, NOW = Date.parse('2026-12-23T12:00:00Z'), ago = (minutes: number) => NOW - minutes * MIN, GROUP = ['lead', 'maker'], picked = new Set(GROUP)
const mail = (id: string, from: string, to: string, minutes: number, title: string, more: Partial<RawLetter> = {}) => letterOf({ id, type: 'handoff', from_handle: from.startsWith('s-') ? `orca_session_id:${from}` : from, to_handle: `orca_session_id:${to}`, run_id: null, subject: title, body: `${title} 본문`, created_at: new Date(ago(minutes)).toISOString(), ...more })
type Letters = ReturnType<typeof mail>[]
const OWN = [['s-lead', 'lead'], ['s-maker', 'maker']] as const, ALL = [...OWN, ['s-out', 'out'], ['s-home', 'out']] as const
const chat = (id: string, more: Partial<RawChat> = {}): RawChat => ({ id, title: `대화 ${id}`, home: id === 's-home', ...more }), lists = (more: Partial<BotLists> = {}): BotLists => ({ id: 'out', host: '', partial: false, asksRead: true, chats: [chat('s-out'), chat('s-home')], asks: [], waits: [], held: 0, seen: null, jobs: [], items: [], done: null, ...more })
const doing = (kind: Doing['kind'] = 'think'): Doing => ({ kind, since: ago(1) }), live = { run: null, now: null, before: null, agent: 'claude', where: '', state: 'working', host: '', bot: 'out' }
const talk = (asked: Work['asked'], more = {}): Outside['work'][number] => ({ ...live, id: 's-out', kind: 'chat', title: '이끎이: 조사 조사 본문', at: null, dispatch: null, sign: '앞머리', asked: asked ?? null, home: false, doing: doing(), ...more })
const job = (id: string, title: string, minutes: number, more = {}): Outside['work'][number] => ({ ...live, id, kind: 'job', title, note: null, at: ago(minutes), dispatch: id, doing: doing(), source: null, ...more })
const given = (letters: Letters, out: Partial<Outside>, group: readonly string[] = GROUP) => {
  const outside = { ...NOBODY, bots: [lists()], ...out }, jobs: Traced[] = outside.work.flatMap((item) => (item.kind === 'job' ? [item] : []))
  return outsideOf(group, outside, handoffs({ messages: letters, jobs, sessionBot: new Map(ALL), aliases: new Map(), now: NOW }))
}
const titles = (found: readonly BotFlow[]) => found.flatMap((bot) => bot.work.map((item) => `${bot.id} ${item.by?.from}: ${item.title}`)), message = (text: string) => ({ kind: 'message', text }) as const
const first = mail('m1', 's-lead', 's-out', 20, '조사')

test('고른 봇이 고르지 않은 대화에 보낸 메시지만 찾고, 여러 번 보냈으면 처음 보낸 때를 안다', () => {
  const jobs: Traced[] = [{ id: 'j1', bot: 'maker', title: '', run: 'run_m', dispatch: 'd1' }]
  const found = sentOut({ letters: [mail('a', 's-lead', 's-out', 5, '둘째'), first, mail('b', 's-lead', 's-maker', 9, '안에서'), mail('c', 's-other', 's-else', 9, '남끼리'), mail('d', 's-lead', 's-old', 800, '옛일'), mail('e', 'structworker_1', 's-two', 7, '작업이 보냄', { run_id: 'run_m' })], jobs, sessionBot: OWN, picked, now: NOW })
  assert.deepEqual([...found].sort(), [['s-out', ago(20)], ['s-two', ago(7)]])
})
test('맡긴 메시지가 없으면 아무것도 묻지 않고, 대화의 주인은 한 번만 찾는다', async () => {
  const asked: string[] = [], read: Reader = async ({ method, shape }) => { asked.push(method); return shape.parse({ worktrees: [{ worktreeId: 'w1', bot: null, botHome: false }] }) }
  const where = { host: '', all: [], sessions: { working: [], asking: [], names: [{ id: 's-plain', title: '', where: 'w1' }] }, planned: { ok: true, known: [], plans: [], runs: [] }, lang: 'ko' as const, signal: null, jobs: [], sessionBot: OWN, picked, now: NOW }
  assert.deepEqual([await readOutside({ ...where, letters: [mail('b', 's-lead', 's-maker', 9, '안에서')] }, read), asked], [NOBODY, []])
  for (const _ of [1, 2]) assert.deepEqual((await readOutside({ ...where, letters: [mail('a', 's-lead', 's-plain', 5, '봇이 아닌 대화')] }, read)).bots, [])
  assert.deepEqual(asked, ['worktree.ps'])
  assert.equal(await readOutside({ ...where, letters: [mail('a', 's-lead', 's-new', 5, '못 읽음')], sessions: { working: [], asking: [], names: [{ id: 's-new', title: '', where: 'w2' }] } }, async () => { throw new Error('끊김') }), NOBODY)
})
test('그룹의 봇이 맡긴 일을 하는 대화는 맡긴 메시지의 제목과 때로 나온다', () => {
  const [found] = given([first], { work: [talk(message('조사 조사 본문'))] }), [item] = found?.work ?? []
  assert.deepEqual([found?.id, item?.title, item?.at, item?.by?.from, item?.by?.id, item?.asked], ['out', '조사', ago(20), 'lead', 'm1', null])
  assert.ok(item && !('sign' in item) && !('bot' in item) && !('source' in item), '화면에 쓰지 않는 것은 보내지 않는다')
  assert.deepEqual(given([first], { work: [talk(message('조사'))] }, ['maker']), [], '맡긴 봇이 없는 그룹에는 나오지 않는다')
})
test('사람이 시킨 일과 예약, 마친 일은 그룹이 맡긴 일로 보지 않는다', () => {
  for (const kind of ['direct', 'schedule'] as const) assert.deepEqual(given([first], { work: [talk({ kind, text: '조사' })] }), [])
  for (const kind of ['wait', 'gone'] as const) assert.deepEqual(given([first], { work: [talk(message('조사'), { doing: doing(kind) })] }), [])
  assert.equal(given([first], { work: [talk({ kind: 'report', text: '중간 보고' })] }).length, 1, '맡은 일을 다시 나눠 주고 받은 보고다')
})
test('답을 보낸 뒤이거나 홈 대화면, 그 메시지를 다루는 동안에만 나온다', () => {
  const letters = [first, mail('m2', 's-out', 's-lead', 5, 'Re: 조사')], home = [mail('m3', 's-lead', 's-home', 20, '조사')]
  const seen = (box: Letters, text: string, more = {}) => titles(given(box, { work: [talk(message(text), more)] }))
  assert.deepEqual([seen(letters, '조사 조사 본문'), seen(letters, '다른 말')], [['out lead: 조사'], []])
  assert.deepEqual([seen(home, '조사', { id: 's-home', home: true }), seen(home, '다른 말', { id: 's-home', home: true })], [['out lead: 조사'], []])
})
test('나중에 다른 곳에서 일을 받았으면 비우고, 답과 자기 작업의 보고는 새 일로 보지 않는다', () => {
  const seen = (...more: Letters) => titles(given([first, ...more], { work: [talk(message('무엇'))] }))
  assert.deepEqual(seen(mail('x', 's-stranger', 's-out', 3, '남의 일')), [])
  assert.deepEqual(seen(mail('x', 's-maker', 's-out', 3, '둘째 일')), ['out maker: 둘째 일'])
  assert.deepEqual(seen(mail('x', 's-maker', 's-out', 3, 'Re: 물음'), mail('y', 'structworker_9', 's-out', 2, '보고', { type: 'worker_done' }), mail('z', 's-home', 's-out', 1, '혼잣말')), ['out lead: 조사'])
})
test('맡은 봇이 나눠 준 작업은 메시지나 나눠 준 대화로 이어지고, 이어지지 않는 작업은 나오지 않는다', () => {
  const letters = [mail('m1', 's-lead', 's-out', 20, '배송비 세 곳 비교')], work = [job('j1', '배송비 세 곳 비교 자료', 18), job('j2', '전혀 다른 말', 10), job('j3', '상관없는 정리', 10), job('j4', '맡기기 전의 일', 40)]
  assert.deepEqual(titles(given(letters, { work, links: new Map([['j2', 's-out'], ['j4', 's-out']]) })), ['out lead: 배송비 세 곳 비교 자료', 'out lead: 전혀 다른 말'])
})
test('맡긴 일을 하다가 사람에게 묻거나 사용 한도에 걸리면 그 봇이 남는다', () => {
  const ask = { id: 'a1', number: 1, title: '물음', text: '', at: null, chat: 's-out' }, limit = { at: NOW + MIN, auto: true, since: ago(3) }, bots = [lists({ asks: [ask, { ...ask, id: 'a2', chat: 's-home' }] })]
  assert.deepEqual(given([first, mail('m3', 's-lead', 's-home', 9, '홈에 맡김')], { bots }).map((bot) => bot.asks.map((item) => item.id)), [['a1']], '홈 대화의 질문은 무엇에서 나왔는지 모른다')
  assert.deepEqual(given([first], { limits: new Map([['s-out', limit]]) }).map((bot) => bot.limit), [limit])
  assert.deepEqual(given([first, mail('m2', 's-out', 's-lead', 5, 'Re: 조사')], { bots, limits: new Map([['s-out', limit]]) }), [], '답을 보낸 뒤의 일은 맡긴 일이 아니다')
})

const show = (id: string, kind: Doing['kind'] = 'think', more: Partial<Work> = {}): Work => ({ id, kind: 'chat', title: `일 ${id}`, agent: 'claude', where: '', state: 'working', at: ago(20), doing: { kind, since: ago(1) }, now: null, before: null, by: { id: `p${id}`, from: 'lead', to: 'out', run: null, kind: 'handoff', title: `일 ${id}`, body: null, at: ago(20), job: null }, got: [], ...more })
const bot = (id: string, ...work: Work[]): BotFlow => ({ id, seen: null, asks: [], waits: [], held: 0, next: null, work }), group = (outside: BotFlow[], bots = [bot('lead'), bot('maker', show('안', 'edit', { by: null }))]): GroupFlow => ({ id: 'g', told: [], handoffs: [], unread: [], bots, outside })
const view = (item: GroupFlow, state: Partial<State> = {}) => flowView([{ group: item, title: '팀', layout: layoutOf(item, 400) }], { ...START, ...state }, NOW)
know([['lead', '이끎이'], ['maker', '만듦이'], ['out', '바깥이']].map(([id = '', name = '']) => ({ id, name, host: '', look: '' })))

test('그룹 밖에 맡긴 일은 그룹의 카드 아래에 제목을 따로 두고 나오고, 맡긴 일이 없으면 제목도 없다', () => {
  const html = view(group([bot('out', show('밖'))])), [inside = '', outside = ''] = html.split('data-key="outside"')
  assert.ok(inside.includes('data-lane="maker"') && !inside.includes('data-lane="out"'))
  assert.match(outside, /그룹 밖에 맡긴 일<\/h3><section class="bot[^>]*data-lane="out"/)
  assert.match(outside, /이끎이에게 받은 일/)
  assert.ok(outside.indexOf('data-lane="out"') < outside.indexOf('data-key="still"'), '쉬는 봇보다 위에 놓인다')
  assert.doesNotMatch(view(group([])), /data-key="outside"/)
})
test('그룹 밖에서 한도에 걸린 일도 그 구역에 나오고, 내 답이 필요한 일은 맨 위에 나온다', () => {
  const after = (item: BotFlow) => view(group([item])).split('data-key="outside"')[1]?.split('data-key="still"')[0] ?? ''
  assert.match(view(group([bot('out', show('밖', 'blocked'))])).split('class="timeline"')[0] ?? '', /data-key="asks"[^]*data-key="stuck-밖"/) // 내 답이 있어야 이어지는 일은 그룹의 질문과 함께 맨 위에 나온다
  assert.match(after({ ...bot('out'), limit: { at: NOW + 60 * MIN, auto: true, since: ago(5) } }), /data-key="stop-out"[\s\S]*사용 한도/)
})
test('그룹 밖에 맡긴 일도 작업 수, 맡긴 봇의 일, 새로 시작한 일, 내 답을 기다리는 일에 들어간다', () => {
  const item = group([{ ...bot('out', show('밖', 'web')), asks: [{ id: 'a1', number: 1, title: '물음', text: '', at: ago(2), chat: 's-out' }] }]), [work] = item.outside[0]?.work ?? []
  assert.deepEqual(summary([item]), { bots: 2, run: 2, needs: 1, unread: 0 })
  assert.match(view(item), /이끎이, 맡긴 일 1건/)
  assert.deepEqual(relatedTo(item, botKey('lead'))?.handed, ['밖'])
  const sights = sightsOf(new Map(), { groups: [item], at: NOW }, NOW - 1_000)
  assert.ok(work && isFresh(work, sights, NOW))
  assert.equal(nextStale({ groups: [{ ...item, bots: [] }] }, sights, NOW), NOW + MIN)
  assert.match(floatView([item], { ...START, unseen: ['g'], floating: true }, NOW), /물음/)
})
