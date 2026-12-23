import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { assignTones, know, restoreTones } from '../panel/bots.ts'
import { chosen, openTo, put, remove, restore, titleOf, toggle, toggleAll } from '../panel/groups.ts'
import { layoutOf } from '../panel/layout.ts'
import { subline } from '../panel/head.ts'
import { START } from '../panel/state.ts'
import { millis } from '../panel/text.ts'
import { flowView } from '../panel/view.ts'
import type { BotFlow, GroupFlow, Pass, Told, Work } from '../src/types.ts'

const pass = (from: string, to: string, more: Partial<Pass> = {}): Pass => ({ id: `${from}>${to}`, from, to, run: null, kind: 'handoff', title: '맥락', body: null, at: 1, job: null, ...more })
const work = (id: string, more: Partial<Work> = {}): Work => ({ id, kind: 'job', title: `일 ${id}`, agent: 'claude', where: '', state: 'working', at: null, doing: { kind: 'think', since: null }, now: null, before: null, by: null, got: [], ...more })
const bot = (id: string, ...works: Work[]): BotFlow => ({ id, seen: null, asks: [], next: null, work: works })
const group = (bots: BotFlow[], more: Partial<GroupFlow> = {}): GroupFlow => ({ id: 'g', told: [], handoffs: [], bots, ...more })
const layout = (item: GroupFlow) => layoutOf(item, 400, (id) => id)

const groups = [{ id: 'a', name: '팀', bots: ['1', '2'] }, { id: 'b', name: '', bots: ['3'] }], bots = ['1', '2', '3', '4'].map((id) => ({ id }))

test('봇 하나는 그룹 하나에만 들어간다', () => {
  assert.deepEqual(put(groups, 'b', ['1']).map((group) => group.bots), [['2'], ['3', '1']])
  assert.deepEqual(openTo(groups, 'b', bots).map((bot) => bot.id), ['3', '4'])
  assert.deepEqual(toggle(groups, 'a', '2')[0]?.bots, ['1'])
})
test('모두 고르기는 남은 것을 넣고, 다 골랐으면 모두 뺀다', () => {
  const all = toggleAll(groups, 'a', ['1', '2', '4'])
  assert.deepEqual([all[0]?.bots, toggleAll(all, 'a', ['1', '2', '4'])[0]?.bots], [['1', '2', '4'], []])
})
test('빈 그룹은 보이지 않고, 마지막 그룹을 지우면 빈 그룹이 하나 남는다', () => {
  assert.deepEqual(chosen([...groups, { id: 'c', name: '', bots: [] }]).map((group) => group.id), ['a', 'b'])
  assert.deepEqual(remove(groups.slice(0, 1), 'a').map((group) => group.bots), [[]])
  assert.deepEqual(groups.map(titleOf), ['팀', '그룹 2'])
})
test('저장된 값이 깨졌으면 쓸 수 있는 것만 살린다', () => {
  assert.deepEqual(restore(null), [])
  assert.deepEqual(restore([{ id: 'a', bots: ['1', 1, '1'] }, { id: 2 }, null]), [{ id: 'a', name: '', bots: ['1'] }])
})
test('줄이 있는 봇의 색은 바뀌지 않고, 모자라면 쉬는 봇의 색을 넘겨받는다', () => {
  const held = assignTones({}, ['1', '2', '3', '4', '5'])
  assert.deepEqual(held, { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5 })
  assert.deepEqual(assignTones(held, ['2', '6']), { 2: 2, 3: 3, 4: 4, 5: 5, 6: 1 })
  assert.equal(assignTones(held, ['1', '2', '3', '4', '5', '6'])[6], undefined)
})
test('저장된 색이 깨졌으면 실제로 있는 색만 살린다', () => {
  assert.deepEqual(restoreTones({ g: { 1: 2, 2: 99, 3: '"><img src=x>', 4: 1.5, 5: 0 }, h: 'x', i: null }), { g: { 1: 2 } })
  assert.deepEqual([restoreTones('zz'), restoreTones(null), restoreTones([1])], [{}, {}, {}])
})
test('빌드가 줄여 적은 시간도 같은 길이로 읽는다', () => {
  assert.deepEqual(['200ms', '.2s', ' 0.2s ', '1s'].map(millis), [200, 200, 200, 1_000])
  const built = /--t2:([^;}]+)/.exec(readFileSync(new URL('../index.html', import.meta.url), 'utf8'))?.[1] ?? ''
  assert.equal(millis(built), 200)
})
test('지난번에 본 것이 남아 있으면 언제 것인지 적는다', () => {
  const data = { at: new Date(2026, 0, 2, 9, 30).getTime(), truncated: false, partial: [], offline: [], people: [], hosts: [], groups: [] }
  assert.deepEqual([subline({ ...START, data, recalled: true }), subline({ ...START, data })], ['09:30 상태, 새로 읽는 중', ''])
})
test('그룹 안에서 주고받은 적이 없는 봇은 그래프에 줄이 없고 카드만 나온다', () => {
  const alone = layout(group([bot('1', work('x')), bot('2')]))
  assert.deepEqual([alone.lanes, alone.events, alone.alone.map((lane) => lane.id), alone.text], [[], [], ['1'], 32])
  const mixed = layout(group([bot('1', work('x')), bot('2'), bot('3', work('y'))], { handoffs: [pass('2', '3')] }))
  assert.deepEqual([mixed.lanes.map((lane) => lane.id), mixed.alone.map((lane) => lane.id), mixed.text], [['2', '3'], ['1'], 68])
})
test('그룹 밖의 봇이 시킨 일은 화살표 없이 시작점만 남고, 줄은 고른 순서대로 놓인다', () => {
  const { events, lanes } = layout(group([bot('2', work('x', { at: 5, by: pass('9', '2') })), bot('1', work('y', { at: 5, by: pass('2', '1') })), bot('3')]))
  assert.deepEqual([events.map((event) => event.pass?.from ?? null), lanes.map((lane) => lane.id)], [[null, '2'], ['2', '1']])
})
test('같은 분에 같은 봇이 시킨 일은 지난 일 한 줄에 모이고, 분이나 시킨 봇이 다르면 따로 놓인다', () => {
  const job = (id: string, at: number, from: string) => work(id, { at, by: pass(from, '2', { id: `m${id}` }) })
  const { rows, rowOf } = layout(group([bot('1'), bot('2', job('a', 60_000, '1'), job('d', 150_000, '1')), bot('3', job('b', 90_000, '1'), job('c', 90_000, '2'))]))
  assert.deepEqual(rows.map((row) => row.events.map((event) => event.id)), [['a', 'b'], ['c'], ['d']])
  assert.deepEqual(['a', 'b', 'c', 'd'].map((id) => rowOf.get(id)), ['a', 'a', 'c', 'd'])
})

const AT = new Date(2026, 0, 2, 9, 30).getTime(), said = (id: string, text: string, more: Partial<Told> = {}): Told => ({ id, bot: '1', chat: 'c', text, at: AT - 60_000, exact: true, ...more })
const page = (item: GroupFlow) => flowView([{ group: item, title: '팀', layout: layout(item) }], START, AT + 60_000)
const chat = (text: string) => work('c', { kind: 'chat', at: AT, title: text, asked: { kind: 'direct', text } })
const team = (told: Told[], ...own: Work[]) => group([bot('1', ...own), bot('2', work('j', { at: AT, by: pass('1', '2', { at: AT }) }))], { told })
test('내가 한 말은 하나씩 말풍선으로, 그 말로 시작된 일보다 위에 나온다', () => {
  know([{ id: '1', name: '하나', host: '', look: '' }, { id: '2', name: '둘', host: '', look: '' }])
  const item = team([said('t1', '이걸 하자'), said('t2', '저것도 하자')])
  assert.deepEqual(layout(item).rows.map((row) => row.type), ['told', 'told', 'start'])
  assert.match(page(item), /나 → 하나: 이걸 하자.*나 → 하나: 저것도 하자.*하나 → 둘, 작업 시작/s)
})
test('언제 했는지 모르는 말에는 시각을 적지 않고, 그다음 줄의 시각도 지우지 않는다', () => {
  const times = (told: Told[]) => [...page(team(told)).matchAll(/<article class="(?:told|event)[^]*?<time>(.*?)<\/time>/g)].map((found) => found[1])
  assert.deepEqual(times([said('t1', '가', { at: AT, exact: false })]), ['', '09:30'])
  assert.deepEqual(times([said('t1', '가', { at: AT })]), ['09:30', ''])
})
test('말풍선으로 나온 말은 카드에 「내가 시킴」을 되풀이하지 않고, 혼자 일하는 봇의 카드에는 적는다', () => {
  assert.doesNotMatch(page(team([said('t1', '이걸 하자')], chat('이걸 하자'))), /내가 시킴/)
  assert.match(page(team([said('t1', '이걸 하자')], chat('다른 것을 하자'))), /09:30 내가 시킴/)
  assert.match(page(team([said('t1', '이걸 하자', { chat: '다른 대화' })], chat('이걸 하자'))), /09:30 내가 시킴/) // 같은 말이라도 다른 대화에서 한 것이다
  assert.match(page(group([bot('1', chat('이걸 하자'))])), /class="by-me">.*09:30 내가 시킴/)
})
test('받은 메시지로 시작한 일은 덧붙일 말이 있을 때만 「메시지」라고 적는다', () => {
  const card = (more: Partial<Work>) => page(group([bot('1', work('c', { kind: 'chat', title: '검토 부탁', asked: { kind: 'message', text: '검토 부탁' }, ...more }))]))
  assert.doesNotMatch(card({}), /메시지|class="act"/)
  assert.match(card({ asked: { kind: 'message', text: '다른 내용' } }), /<time>메시지<\/time><span class="said"[^>]*>다른 내용/)
})
test('내가 한 말에 든 꺾쇠와 따옴표가 화면을 깨지 않는다', () => {
  const html = page(team([said('"><img src=x>', '<img src=x onerror="alert(1)">')]))
  assert.doesNotMatch(html, /<img/)
  assert.match(html, /&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt;/)
})
