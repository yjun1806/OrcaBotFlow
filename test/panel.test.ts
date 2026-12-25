import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { agentIcon } from '../panel/agents.ts'
import { floatView } from '../panel/asks.ts'
import { know } from '../panel/bots.ts'
import { chosen, openTo, put, remove, restore, titleOf, toggle, toggleAll } from '../panel/groups.ts'
import { layoutOf, MORE, startsOf } from '../panel/layout.ts'
import { headline, subline } from '../panel/head.ts'
import { isFresh, nextStale, sightsOf } from '../panel/fresh.ts'
import { botKey, relatedTo } from '../panel/related.ts'
import { START } from '../panel/state.ts'
import { story } from '../panel/steps.ts'
import { openingOf } from '../panel/story.ts'
import { millis } from '../panel/text.ts'
import { flowView } from '../panel/view.ts'
import { unreadIn } from '../src/flow/unread.ts'
import type { BotFlow, GroupFlow, Pass, Told, Work } from '../src/types.ts'
import { palettesOf, rulesOf, type Shade, shadesIn, share, tone } from '../panel/tones.ts'

const pass = (from: string, to: string, more: Partial<Pass> = {}): Pass => ({ id: `${from}>${to}`, from, to, run: null, kind: 'handoff', title: '맥락', body: null, at: 1, job: null, ...more })
const work = (id: string, more: Partial<Work> = {}): Work => ({ id, kind: 'job', title: `일 ${id}`, agent: 'claude', where: '', state: 'working', at: null, doing: { kind: 'think', since: null }, now: null, before: null, by: null, got: [], ...more })
const bot = (id: string, ...works: Work[]): BotFlow => ({ id, seen: null, asks: [], waits: [], held: 0, next: null, work: works })
const group = (bots: BotFlow[], more: Partial<GroupFlow> = {}): GroupFlow => ({ id: 'g', told: [], handoffs: [], bots, unread: [], outside: [], ...more })
const layout = (item: GroupFlow) => layoutOf(item, 400)

const AT = new Date(2026, 0, 2, 9, 30).getTime(), said = (id: string, text: string, more: Partial<Told> = {}): Told => ({ id, bot: '1', chat: 'c', text, at: AT - 60_000, exact: true, ...more })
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
const picture = (...parts: [share: number, color: [number, number, number]][]) => {
  const side = 48, back = parts[0]?.[1] ?? [0, 0, 0], data = new Uint8ClampedArray(side * side * 4)
  // 첫 색이 배경이고, 나머지는 가운데에 차례로 채운다.
  const inner = Array.from({ length: side * side }, (_, i) => i).filter((i) => { const x = i % side, y = Math.floor(i / side); return x > 4 && x < side - 5 && y > 4 && y < side - 5 }), at = new Map<number, [number, number, number]>()
  parts.slice(1).reduce((from, [share, color]) => { const to = from + Math.round(side * side * share); for (const i of inner.slice(from, to)) at.set(i, color); return to }, 0)
  for (let i = 0; i < side * side; i++) data.set([...(at.get(i) ?? back), 255], i * 4)
  return shadesIn(data, side)
}
const SKY: [number, number, number] = [179, 219, 244], CREAM: [number, number, number] = [255, 248, 228], RED: [number, number, number] = [214, 90, 80], GREEN: [number, number, number] = [40, 110, 85]
const hues = (shades: readonly Shade[]) => shades.map(({ h }) => Math.round(h / 10) * 10)
test('봇의 색은 배경이 아니라 그림에서 가장 눈에 띄는 색이고, 그림에 색이 없을 때만 배경색을 쓴다', () => {
  assert.deepEqual(hues(picture([1, SKY], [0.3, RED], [0.15, GREEN])), [30, 170, 240])
  assert.deepEqual(hues(picture([1, SKY], [0.5, CREAM])), [240])
  const [gray] = picture([1, [255, 255, 255]], [0.5, [120, 126, 136]])
  assert.ok(gray && gray.c < 0.03)
})
test('같은 그룹에서 색이 거의 같으면 그 얼굴의 다음 색이나 남은 색을 받고, 얼굴을 아직 받지 못한 봇에는 색이 없다', () => {
  const red = picture([1, SKY], [0.3, RED], [0.15, GREEN]), given = share(['a', 'b', 'c', 'none', 'late'], new Map([['a', red], ['b', red], ['c', red], ['none', []]]))
  assert.deepEqual([...given.keys()], ['a', 'b', 'c', 'none'])
  assert.deepEqual(hues([...given.values()].slice(0, 3)), [30, 170, 240])
  assert.equal(new Set(hues([...given.values()])).size, 4)
  // 얼굴에 색이 하나뿐인 봇끼리는 그 색과 닮은 색으로 나뉜다. 파란 얼굴에 올리브색 줄이 나오지 않는다.
  const blue = picture([1, SKY], [0.5, CREAM]), alike = hues([...share(['a', 'b', 'c'], new Map([['a', blue], ['b', blue], ['c', blue]])).values()])
  assert.ok(new Set(alike).size === 3 && alike.every((h) => Math.abs(h - 240) <= 50), alike.join())
  assert.match(rulesOf(given), /^:root\{--tone-a:oklch\(.*--tone-none:oklch\(.*\}:root\.dark\{--tone-a:oklch\(/)
  assert.equal(tone('a"b'), 'var(--tone-a_b, var(--pass))')
})
test('빌드가 줄여 적은 시간도 같은 길이로 읽는다', () => {
  assert.deepEqual(['200ms', '.2s', ' 0.2s ', '1s'].map(millis), [200, 200, 200, 1_000])
  const built = /--t2:([^;}]+)/.exec(readFileSync(new URL('../index.html', import.meta.url), 'utf8'))?.[1] ?? ''
  assert.equal(millis(built), 320)
})
test('지난번에 본 것이 남아 있으면 언제 것인지 적는다', () => {
  const data = { at: new Date(2026, 0, 2, 9, 30).getTime(), truncated: false, partial: [], offline: [], off: [], people: [], hosts: [], groups: [] }
  const late = data.at + 3 * 24 * 3_600_000
  assert.deepEqual([subline({ ...START, data, recalled: true }, data.at + 60_000), subline({ ...START, data, recalled: true }, late), subline({ ...START, data })], ['09:30 상태, 새로 읽는 중', '1월 2일 09:30 상태, 새로 읽는 중', ''])
})
test('그룹 안에서 주고받은 적이 없는 봇은 그래프에 줄이 없고 카드만 나온다', () => {
  const alone = layout(group([bot('1', work('x')), bot('2')]))
  assert.deepEqual([alone.lanes, alone.events, alone.alone.map((lane) => lane.id), alone.text], [[], [], ['1'], 36])
  const mixed = layout(group([bot('1', work('x')), bot('2'), bot('3', work('y'))], { handoffs: [pass('2', '3')] }))
  assert.deepEqual([mixed.lanes.map((lane) => lane.id), mixed.alone.map((lane) => lane.id), mixed.text], [['2', '3'], ['1'], 52])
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

test('시작된 줄이 많으면 더 긴 시간을 한 줄로 묶고, 내가 한 말의 앞뒤는 섞지 않는다', () => {
  const HOUR = 3_600_000, job = (i: number, from: string) => work(`w${i}`, { at: HOUR + i * 5 * 60_000, by: pass(from, '2', { id: `m${i}` }) }), many = Array.from({ length: 12 }, (_, i) => job(i, i % 2 ? '1' : '3'))
  const starts = (item: GroupFlow) => layout(item).rows.filter((row) => row.type === 'start').map((row) => row.events.map((event) => event.id))
  assert.equal(starts(group([bot('1'), bot('2', ...many.slice(0, 6)), bot('3')])).length, 6)
  const whole = starts(group([bot('1'), bot('2', ...many), bot('3')]))
  assert.deepEqual([whole.length, whole.flat().length], [4, 12])
  const { rows } = layout(group([bot('1'), bot('2', ...many), bot('3')], { told: [said('t', '이제 시작해', { at: HOUR + 32 * 60_000 })] })), at = rows.findIndex((row) => row.type === 'told')
  assert.ok(rows.slice(0, at).every((row) => row.events.every((event) => event.at < HOUR + 32 * 60_000)) && rows.slice(at + 1).every((row) => row.events.every((event) => event.at > HOUR + 32 * 60_000)))
})
test('모인 줄을 펼치면 그 줄에서 시작된 일이 모두 나오고, 누르면 그 작업이 펼쳐진다', () => {
  const job = (id: string, at: number) => work(id, { at, by: pass('1', '2', { id: `m${id}` }) }), item = group([bot('1'), bot('2', job('a', 60_000), job('b', 90_000))])
  const page = flowView([{ group: item, title: '팀', layout: layout(item) }], { ...START, open: 'a' }, 200_000), one = group([bot('1'), bot('2', job('a', 60_000))])
  assert.deepEqual([...page.matchAll(/class="began" data-job="(\w)"/g)].map(([, id]) => id), ['a', 'b'])
  assert.match(flowView([{ group: one, title: '팀', layout: layout(one) }], START, 200_000), /data-row="a"[^>]*><button data-job="a"/)
})
test('결과를 기다리는 일에만 일시정지 표시가 붙는다', () => {
  const doing = (kind: 'background' | 'delegate' | 'think') => ({ kind, since: null }), item = group([bot('1', work('a', { doing: doing('background') }), work('b', { doing: doing('delegate') }), work('c', { doing: doing('think') }))])
  assert.deepEqual([...flowView([{ group: item, title: '팀', layout: layout(item) }], START, 1).matchAll(/data-tip="(\w)"[^>]*><i class="dot (held)?/g)].map(([, id, mark]) => `${id} ${mark ?? ''}`), ['a held', 'b held', 'c '])
})
test('떠 있는 상자에는 화면 밖에 있는 그룹의 질문만 오래된 것부터 나오고, 고르는 동안에는 뜨지 않는다', () => {
  const ask = (id: string, at: number) => ({ id, number: 1, title: id, text: '', at, chat: null }), asked = (id: string, ...asks: ReturnType<typeof ask>[]) => ({ ...group([{ ...bot(id), asks }]), id })
  const list = [asked('g1', ask('late', 50)), asked('g2', ask('early', 10), ask('mid', 30)), asked('g3', ask('seen', 5))], state = { ...START, unseen: ['g1', 'g2'] }, ids = (html: string) => [...html.matchAll(/data-key="ask-(\w+)"/g)].map(([, id]) => id)
  assert.deepEqual([floatView(list, START, 99), floatView(list, { ...state, editing: true }, 99)], ['', ''])
  assert.deepEqual([ids(floatView(list, state, 99)), ids(floatView(list, { ...state, floating: true }, 99))], [[], ['early', 'mid', 'late']])
  assert.match(floatView(list, state, 99), /3건/)
})

test('한 줄에서 한 봇이 작업 여럿을 시작해도 시작점은 하나이고, 시작점끼리 이름이 겹치지 않는다', () => {
  const job = (id: string, at: number) => work(id, { at, by: pass('1', '2', { id: `m${id}` }) })
  const { rows } = layout(group([bot('1'), bot('2', job('a', 60_000), job('b', 90_000), job('c', 150_000)), bot('3', job('d', 90_000))]))
  assert.deepEqual(startsOf(rows, '2').map((row) => row.id), ['a', 'c'])
  assert.equal(new Set(startsOf(rows, '2').map((row) => row.key)).size, 2)
  assert.deepEqual([startsOf(rows, '3').map((row) => row.id), startsOf(rows, '1')], [['a'], []])
})

const page = (item: GroupFlow) => flowView([{ group: item, title: '팀', layout: layout(item) }], START, AT + 60_000)
const chat = (text: string) => work('c', { kind: 'chat', at: AT, title: text, asked: { kind: 'direct', text } })
const team = (told: Told[], ...own: Work[]) => group([bot('1', ...own), bot('2', work('j', { at: AT, by: pass('1', '2', { at: AT }) }))], { told })
test('내가 한 봇에게 이어서 한 말은 말풍선 하나에 모이고, 그 말로 시작된 일보다 위에 나온다', () => {
  know([{ id: '1', name: '하나', host: '', look: '' }, { id: '2', name: '둘', host: '', look: '' }])
  const item = team([said('t1', '이걸 하자'), said('t2', '저것도 하자')])
  assert.deepEqual(layout(item).rows.map((row) => [row.type, row.events.length]), [['told', 2], ['start', 1]])
  assert.match(page(item), /나 → 하나: 이걸 하자 \/ 저것도 하자.*class="count pop"[^>]*>2<.*class="subject"[^>]*>저것도 하자<.*하나 → 둘, 작업 시작/s)
  // 누르면 두 말이 모두 나온다. 사이에 다른 일이 있거나 다른 봇에게 한 말이면 모으지 않는다.
  assert.equal([...flowView([{ group: item, title: '팀', layout: layout(item) }], { ...START, open: 't2' }, AT).matchAll(/class="line"/g)].length, 2)
  assert.deepEqual(layout(team([said('t1', '이걸 하자', { at: AT - 1 }), said('t2', '저것도 하자', { at: AT + 1 })])).rows.map((row) => row.type), ['told', 'start', 'told'])
  assert.deepEqual(layout(team([said('t1', '이걸 하자'), said('t2', '저것도 하자', { bot: '2' })])).rows.map((row) => row.type), ['told', 'told', 'start'])
})
test('접힌 말풍선은 이어서 한 말의 수가 몇 자리든 그만큼 넓어지고, 한마디면 넓어지지 않는다', () => {
  know([{ id: '1', name: '하나', host: '', look: '' }, { id: '2', name: '둘', host: '', look: '' }])
  const digits = (count: number) => page(team(Array.from({ length: count }, (_, i) => said(`t${i}`, `말 ${i}`)))).match(/data-told[^>]*--digits:(\d+)/)?.[1]
  assert.deepEqual([1, 2, 9, 10, 120].map(digits), [undefined, '1', '1', '2', '3'])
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
  assert.match(card({ asked: { kind: 'message', text: '다른 내용' } }), /<time><svg[^>]*>.*?<\/svg>메시지<\/time><span class="said"[^>]*>다른 내용/)
})
test('내가 한 말에 든 꺾쇠와 따옴표가 화면을 깨지 않는다', () => {
  const html = page(team([said('"><img src=x>', '<img src=x onerror="alert(1)">')]))
  assert.doesNotMatch(html, /<img/)
  assert.match(html, /&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt;/)
})

const KINDS = 'claude claude-agent-teams codex antigravity grok opencode omp pi cursor hermes copilot opencode2 kimi kiro aug goose kilo mimo-code gemini droid qwen-code cline devin codebuddy dsh qoder-cn'.split(' ')
test('Orca의 봇이 쓰는 에이전트는 모두 아이콘으로 나오고, 모르는 것만 글자로 나온다', () => {
  const css = readFileSync(new URL('../panel/logos.css', import.meta.url), 'utf8')
  for (const kind of KINDS) {
    const html = agentIcon(kind), logo = /class="agent logo ([\w-]+)"/.exec(html)?.[1]
    assert.match(html, /^<(svg|i) /, kind)
    if (logo) assert.ok(css.includes(`.logo.${logo} {`), kind)
  }
  assert.equal(agentIcon('claude-agent-teams').replace(/Claude Agent Teams/g, 'Claude'), agentIcon('claude'))
  assert.deepEqual([agentIcon('"><b>').includes('"><b>'), agentIcon('new-one'), agentIcon('')], [false, '<b class="agent" title="new-one">N</b>', ''])
})
test('읽지 못한 봇은 쉬는 봇과 따로 나오고, 지운 봇은 나오지 않는다', () => {
  const seen = (away: boolean) => ({ read: new Set(['1']), known: new Set(['1', '2']), away })
  assert.deepEqual([unreadIn(['1', '2', '9'], seen(false)), unreadIn(['1', '2', '9'], seen(true))], [['2'], ['2', '9']])
  const other = group([bot('5', work('z'))], { id: 'h' }), told = (item: GroupFlow) => { const html = flowView([item, other].map((one) => ({ group: one, title: '팀', layout: layout(one) })), START, AT); return [/모두 쉬는 중/, /상태를 읽지 못함/, /봇 1개를 읽지 못함/, /data-key="unread"/].map((words) => words.test(html)) }
  assert.deepEqual(told(group([bot('1')])), [true, false, false, false])
  assert.deepEqual(told(group([bot('1')], { unread: ['2'] })), [false, false, true, true])
  assert.deepEqual(told(group([], { unread: ['1', '2'] })), [false, true, false, true])
  const top = (item: GroupFlow) => headline({ ...START, groups: [{ id: 'g', name: '', bots: ['1', '2'] }], data: { at: AT, truncated: false, partial: [], offline: [], off: [], people: [], hosts: [], groups: [item] } })
  assert.deepEqual([top(group([bot('1')])), top(group([bot('1')], { unread: ['2'] }))], ['작업 중인 봇이 없습니다', '읽지 못한 봇이 있습니다'])
})
test('말풍선을 누르면 다음 말을 듣기 전까지 시킨 일과, 거기서 다시 넘어간 일이 이어진다', () => {
  const given = (id: string, from: string, to: string, minute: number) => work(id, { at: AT + minute * 60_000 + 1, by: pass(from, to, { id: `m${id}`, at: AT + minute * 60_000 }) })
  const item = group([bot('1', work('c', { kind: 'chat', at: AT })), bot('2', given('x', '1', '2', 1)), bot('3', given('y', '1', '3', 5)), bot('4', given('z', '2', '4', 7))], { told: [said('t1', '이걸 하자', { at: AT }), said('t2', '저것도 하자', { at: AT + 240_000 })] })
  assert.deepEqual(relatedTo(item, 't1'), { bot: '1', own: [], handed: ['x', 'z'] })
  assert.deepEqual(relatedTo(item, 't2'), { bot: '1', own: ['c'], handed: ['y'] })
  assert.equal(relatedTo(item, '없는 말'), null)
  assert.deepEqual(relatedTo({ ...item, told: [...item.told, said('t3', '방금 한 말', { at: AT + 600_000 }), said('t4', '끝으로 한 말', { at: AT + 660_000 })] }, 't3'), { bot: '1', own: ['c'], handed: [] }) // 아직 일로 넘기지 않은 말은 그 대화에서 다룬다
  assert.equal(relatedTo({ ...item, bots: item.bots.slice(1), told: item.told }, 't2')?.handed.length, 1)
  assert.equal(relatedTo(group([bot('1')], { told: [said('t1', '이걸 하자')] }), 't1'), null)
  // 때를 몰라 나란히 둔 두 말은 어느 쪽을 눌러도 그 뒤에 시작된 일이 이어진다.
  const guess = { ...item, told: [said('t1', '앞의 말', { at: AT + 1, exact: false }), said('t2', '뒤의 말', { at: AT + 2, exact: false })] }
  assert.deepEqual(['t1', 't2'].map((id) => relatedTo(guess, id)?.handed), [['x', 'y', 'z'], ['x', 'y', 'z']])
  // 넘겨받은 봇이 여러 일을 하고 있으면 다시 넘긴 일이 어느 일에서 나왔는지 몰라 잇지 않는다.
  const busy = { ...item, bots: item.bots.map((one) => (one.id === '2' ? { ...one, work: [...one.work, work('q', { at: AT })] } : one)) }
  assert.deepEqual(relatedTo(busy, 't1')?.handed, ['x'])
})
test('펼친 작업은 시작부터 지금까지 시간 순서로 나오고, 누르면 전문이 나온다', () => {
  const item = work('j', { at: AT, by: pass('1', '2', { id: 'm', at: AT - 1_000, title: '맡긴 일', body: '자세한 내용' }), got: [pass('1', '2', { id: 'r', kind: 'answer', title: '답의 제목', at: AT + 120_000 })], before: { text: '앞의 말', at: AT + 60_000 }, now: { text: '지금 하는 말', at: AT + 180_000 } })
  const shown = (open: string) => story(item, '2', { ...START, open, job: 'j' }, AT + 240_000)
  assert.deepEqual([...shown('').matchAll(/data-key="step-([^"]+)"|data-key="(now)"/g)].map((found) => found[1] ?? found[2]), ['by', 'before', 'r', 'now'])
  assert.match(shown(''), /하나<\/b><\/span>에게 받은 일.*앞의 말.*에게 받은 답.*답의 제목.*지금 하는 말.*접기/s)
  assert.deepEqual([shown('').includes('자세한 내용'), shown('m').includes('자세한 내용')], [false, true])
})
test('펼친 일마다 그 대화를 여는 단추가 있고, 맡은 에이전트가 없는 작업에는 없다', () => {
  const button = (item: Work) => /<button class="chip"[^>]*data-talk="2"([^>]*)>/.exec(story(item, '2', { ...START, job: item.id, opening: openingOf('2', { dispatch: 'ctx_1' }) }, AT))?.[1]?.trim().replace(/ title=.*/, '')
  assert.equal(button(work('j', { dispatch: 'ctx_1' })), 'data-dispatch="ctx_1" aria-busy="true"')
  assert.equal(button(work('k', { dispatch: 'ctx_2' })), 'data-dispatch="ctx_2" aria-busy="false"') // 여는 중인 작업만 흐려진다
  assert.equal(button(work('c', { kind: 'chat' })), 'data-chat="c" aria-busy="false"')
  assert.equal(button(work('h', { kind: 'chat', home: true })), 'data-chat="h" aria-busy="false"')
  assert.equal(button(work('n')), undefined)
})
test('말풍선을 누르면 첫 문단 대신 전문이 나온다', () => {
  const item = team([said('t1', '첫 문단', { body: '첫 문단\n\n둘째 문단' })]), shown = (open: string) => flowView([{ group: item, title: '팀', layout: layout(item) }], { ...START, open }, AT).includes('둘째 문단')
  assert.deepEqual([shown(''), shown('t1')], [false, true])
})
test('답을 기다리는 일을 누르면 그 질문의 번호로 열고, 번호가 없으면 대화를 연다', () => {
  const ask = (id: string, number: number | null) => ({ id, number, title: `일 ${id}`, text: '', at: 1, chat: 'c' }), home = { ...group([{ ...bot('a'), asks: [ask('1', 7), ask('2', 8), ask('3', null)] }]) }
  const rows = (opening = '') => [...flowView([{ group: home, title: '', layout: layout(home) }], { ...START, opening }, 10).matchAll(/<button class="ask fade"[^>]*>/g)].map(([tag]) => [/data-item="(\d+)"/.exec(tag)?.[1], /aria-busy="(\w+)"/.exec(tag)?.[1]])
  assert.deepEqual(rows(), [['7', 'false'], ['8', 'false'], [undefined, 'false']])
  assert.deepEqual(rows(openingOf('a', { chat: 'c', item: 8 })).map(([, busy]) => busy), ['false', 'true', 'false']) // 같은 대화의 질문이어도 누른 것만 흐려진다
})
test('그림을 붙인 말에는 그림 수가, 그림만 보낸 말에는 장수가 나온다', () => {
  const told = (id: string, text: string, pictures?: number): Told => ({ id, bot: 'a', chat: 'c', text, at: 5, exact: true, ...(pictures ? { pictures } : {}) })
  const home = group([bot('a', work('1', { by: pass('b', 'a') })), bot('b')], { told: [told('x', '이거 봐', 2), told('y', '', 1), told('z', '글만')] })
  const found = (item: GroupFlow, open = '') => [...flowView([{ group: item, title: '', layout: layout(item) }], { ...START, open }, 10).matchAll(/class="pictures"[^>]*>.*?<\/svg>([^<]*)</g)].map(([, text]) => text)
  assert.deepEqual(home.told.map((item) => found({ ...home, told: [item] })), [['2'], ['그림 1장'], []])
  assert.deepEqual(found(home, 'z'), ['2', '그림 1장']) // 이어서 한 말을 펼치면 말마다 나온다
})

test('방금 시작한 일에는 1분 동안만 N이 붙고, 처음 연 화면에서는 시작한 때를 아는 것에만 붙는다', () => {
  const data = (at: number, ...works: Work[]) => ({ at, groups: [group([bot('1', ...works)])] }), old = work('old'), dated = work('dated', { at: AT - 20_000 }), chat = work('chat', { kind: 'chat' })
  const first = sightsOf(new Map(), data(AT, old, dated), null), next = sightsOf(first, data(AT + 3_000, old, dated, chat), AT), now = AT + 3_000
  assert.deepEqual([old, dated, chat].map((item) => isFresh(item, next, now)), [false, true, true])
  assert.equal(nextStale(data(now, old, dated, chat), next, now), AT + 40_000)
  assert.deepEqual([dated, chat].map((item) => isFresh(item, next, AT + 40_000)), [false, true])
  assert.match(flowView([{ group: group([bot('1', chat)]), title: '', layout: layout(group([bot('1', chat)])) }], { ...START, sights: next }, now), /class="new pop"[^>]*>N</)
  // 잠깐 쉬었다 이어서 도는 것은 새 일이 아니고, 1분 넘게 쉬었다 도는 것은 새 일이다.
  const paused = sightsOf(next, data(AT + 20_000, old), now)
  assert.equal(isFresh(old, sightsOf(sightsOf(paused, data(AT + 40_000), AT + 20_000), data(AT + 50_000, old), AT + 40_000), AT + 50_000), false)
  const rested = [60_000, 90_000].reduce((sights, ms) => sightsOf(sights, data(AT + ms), AT + ms - 30_000), paused)
  assert.equal(isFresh(old, sightsOf(rested, data(AT + 100_000, old), AT + 90_000), AT + 100_000), true)
  // 오래 멈춰 두었다 다시 읽으면 무엇이 새것인지 알 수 없다.
  assert.equal(isFresh(old, sightsOf(next, data(AT + 900_000, old), now), AT + 900_000), false)
})
test('멈춘 봇에는 기다리는 이유가 나오고, 이유가 없는 봇만 쉬는 봇이 된다', () => {
  know(['1', '2', '3', '4', '5'].map((id) => ({ id, name: `봇${id}`, host: '', look: '' })))
  const wait = { id: 'w', title: '배포 준비', text: '시험 결과를 기다립니다.', at: AT - 300_000, wakes: null }, gone = work('g', { doing: { kind: 'gone', since: AT - 7_200_000 } }), idle = work('i', { doing: { kind: 'wait', since: AT - 60_000 } })
  const item = group([{ ...bot('1'), waits: [wait], held: 3 }, bot('2', gone), bot('3', work('r'), idle), bot('4'), { ...bot('5', work('q')), waits: [wait], held: 1 }])
  const html = (more = {}) => flowView([{ group: item, title: '', layout: layout(item) }], { ...START, ...more }, AT)
  assert.deepEqual([...html().matchAll(/data-key="(stop|idle)-(\d)"/g)].map((found) => `${found[1]} ${found[2]}`), ['stop 1', 'stop 2', 'idle 4'])
  assert.match(html(), /멈춘 봇 2개.*봇1.*5분째.*시험 결과를 기다립니다.*봇2.*2시간째.*작업 1건의 세션이 꺼져 있음.*멈춘 작업 1건/s)
  assert.match(html({ why: '1' }), /배포 준비.*기다리는 일 2건 더 있음/s)
  assert.match(html({ why: '2' }), /data-key="rest-g".*꺼짐/s)
})
test('얼굴을 누르면 그 봇이 하는 일과 넘긴 일만 남는다', () => {
  const item = group([bot('1', work('a')), bot('2', work('b', { at: AT, by: pass('1', '2') })), bot('3', work('c', { at: AT, by: pass('2', '3') }))])
  assert.deepEqual([relatedTo(item, botKey('1')), relatedTo(item, botKey('3'))], [{ bot: '1', own: ['a'], handed: ['b'] }, { bot: '3', own: ['c'], handed: [] }])
  assert.equal(relatedTo(group([bot('1'), bot('2', work('b'))]), botKey('1')), null)
})

/** 앞의 봇 하나가 나머지에게 일을 하나씩 준 그룹. 번호가 클수록 나중에 받았다. */
const crowd = (size: number) => group(Array.from({ length: size }, (_, i) => bot(`${i + 1}`, ...(i ? [work(`w${i + 1}`, { at: AT + i, by: pass('1', `${i + 1}`, { at: AT + i }) })] : []))))
test('줄이 다 들어가지 않으면 일을 나눠 준 봇과 방금 일을 받은 봇만 줄을 갖고, 나머지는 마지막 줄에 모인다', () => {
  const few = layoutOf(crowd(11), 400), many = layoutOf(crowd(30), 400), last = many.lanes.at(-1)
  assert.deepEqual([few.lanes.length, few.folded.length, few.lanes.some((lane) => lane.id === MORE)], [11, 0, false])
  assert.deepEqual(many.lanes.map((lane) => lane.id), ['1', '22', '23', '24', '25', '26', '27', '28', '29', '30', MORE])
  assert.deepEqual([last?.bots.length, last?.jobs.length, many.folded.length], [20, 20, 20])
  assert.equal(many.lane('5')?.id, MORE)
  assert.ok(layoutOf(crowd(30), 260).lanes.length < 11)
})
test('봇이 많으면 카드가 한 줄로 접히고, 누른 봇의 일만 펼쳐진다', () => {
  const item = crowd(30), html = (more = {}) => flowView([{ group: item, title: '', layout: layout(item) }], { ...START, ...more }, AT + 60_000), tips = (page: string) => [...page.matchAll(/data-tip="(\w+)"/g)].map(([, id]) => id), cards = (page: string) => [...page.matchAll(/data-lane="(\w+)"/g)].length
  assert.deepEqual([tips(html()), cards(html())], [[], 10])
  assert.deepEqual([tips(html({ card: '30' })), tips(html({ open: botKey('29') })), tips(html({ job: 'w28' }))], [['w30'], ['w29'], ['w28']])
  assert.deepEqual([tips(html({ job: 'w5' })), cards(html({ job: 'w5' })), cards(html({ more: ['g'] }))], [['w5'], 11, 30]) // 나머지에 든 봇도 그 일을 누르면 나온다
  const small = crowd(8)
  assert.equal(tips(flowView([{ group: small, title: '', layout: layout(small) }], START, AT)).length, 7)
})
test('혼자 일하는 봇이 많아도 카드를 한없이 늘어놓지 않는다', () => {
  const item = group(Array.from({ length: 30 }, (_, i) => bot(`${i + 1}`, work(`w${i + 1}`)))), { lanes, alone, folded, compact } = layout(item), near = layout(group(item.bots.slice(0, 11)))
  assert.deepEqual([lanes.length, alone.length, folded.length, compact], [0, 10, 20, true])
  assert.deepEqual([near.alone.length, near.folded.length], [11, 0]) // 하나만 남기고 접지 않는다
})
test('접힌 카드에도 작업마다 누구에게 받은 일인지 제목 앞에 나온다', () => {
  const by = (from: string) => ({ at: 5, by: pass(from, '3') }), from = (...works: Work[]) => [...page(group([bot('1'), bot('2'), bot('3', ...works)])).matchAll(/<span class="name"><span class="from"[^>]*><span class="avatar tiny(?: me)?" (?:data-bot="(\w)")?/g)].map(([, id]) => id)
  assert.deepEqual(from(work('a', by('1')), work('b', by('2')), work('c', by('1'))), ['1', '2', '1'])
  assert.deepEqual(from(work('a', by('3')), work('b')), []) // 스스로 나눈 일과 준 봇을 모르는 일
  assert.match(page(group([bot('1'), bot('2'), bot('3', work('a', by('1')))])), /class="from"[^]*?<\/span><span class="title"[^]*?class="state[^>]*><[^>]*class="agent/) // 얼굴과 화살표 바로 뒤가 제목이고, 에이전트는 상태 칸에 있다
  const lean = crowd(12), html = flowView([{ group: lean, title: '', layout: layout(lean) }], START, AT)
  assert.match(html, /class="from"[^>]*><span class="avatar tiny" data-bot="1"[\s\S]*?class="brief"/)
})

test('업무를 나눠 맡은 봇은 제 그룹의 색을 쓰고, 어느 그룹에도 없는 봇은 한 곳에서만 색을 받는다', () => {
  const teams = [{ id: '1', bots: ['가'] }, { id: '2', bots: ['나'] }], items = [{ bot: '나' }, { bot: '밖' }]
  assert.deepEqual(palettesOf(teams, [{ id: '1', outside: [{ id: '곁' }], items }, { id: '2', outside: [], items }]), [['가', '곁', '밖'], ['나']])
})
