import test from 'node:test'
import assert from 'node:assert/strict'
import { know } from '../panel/bots.ts'
import { bundlesOf } from '../panel/bundles.ts'
import { subjectMark } from '../panel/josa.ts'
import { START } from '../panel/state.ts'
import { worksPart } from '../panel/works.ts'
import type { BotFlow, GroupFlow, Item, Pass, Told, Work } from '../src/types.ts'

const AT = new Date(2026, 0, 2, 9, 30).getTime(), MIN = 60_000, NOW = AT + 30 * MIN
const pass = (from: string, to: string, at = AT): Pass => ({ id: `${from}>${to}`, from, to, run: null, kind: 'handoff', title: '맥락', body: null, at, job: null })
const work = (id: string, more: Partial<Work> = {}): Work => ({ id, kind: 'job', title: `작업 ${id}`, agent: 'claude', where: '', dispatch: `d-${id}`, state: 'working', at: AT, doing: { kind: 'think', since: null }, now: null, before: null, by: null, got: [], ...more })
const bot = (id: string, ...works: Work[]): BotFlow => ({ id, seen: null, asks: [], waits: [], held: 0, next: null, work: works })
const item = (id: string, owner: string, state: Item['state'], more: Partial<Item> = {}): Item => ({ id, bot: owner, number: null, title: `일 ${id}`, state, parent: null, jobs: [], chat: null, goal: null, note: null, at: AT, made: AT, ...more })
const said = (id: string, text: string, at: number, more: Partial<Told> = {}): Told => ({ id, bot: '이끎', chat: 'c', text, at, exact: true, ...more })
const group = (bots: BotFlow[], more: Partial<GroupFlow> = {}): GroupFlow => ({ id: 'g', told: [], handoffs: [], bots, unread: [], outside: [], ...more })
know(['이끎', '둘째', '셋째', '밖'].map((id) => ({ id, name: id, host: '', look: '' })))
/** 업무마다 이름과 맡은 일, 그리고 따로 하는 일. */
const shape = (one: GroupFlow) => { const { bundles, single, loose } = bundlesOf(one); return [bundles.map(({ title, parts }) => [title, ...parts.map((part) => `${part.bot} ${part.title} ${part.mode}`)]), [...single, ...loose].map((part) => part.title)] }
/** 줄마다 제목과 그 아랫줄에 적힌 말. */
const lines = (html: string) => [...html.matchAll(/<article [^]*?<span class="title"[^>]*>([^<]*)<\/span>[^]*?data-key="act">([^]*?)<\/span><\/button>/g)].map(([, title, act = '']) => `${title}: ${act.replace(/<i class="sep">·<\/i>/g, ' · ').replace(/<[^>]+>/g, '')}`)

test('윗일이 같은 할 일은 한 업무로 묶고, 끝난 일부터 남은 일의 순서로 놓는다', () => {
  const items = [item('윗일', '이끎', 'waiting'), item('예정', '셋째', 'planned', { parent: '윗일' }), item('손자', '셋째', 'working', { parent: '둘째 몫', jobs: ['d-b'] }), item('둘째 몫', '둘째', 'working', { parent: '윗일', jobs: ['d-a'], at: AT - MIN }), item('끝', '밖', 'done', { parent: '윗일' })]
  const one = group([bot('이끎'), bot('둘째', work('a')), bot('셋째', work('b', { at: AT + MIN, doing: { kind: 'background', since: null } }))], { items })
  assert.deepEqual(shape(one), [[['일 윗일', '밖 일 끝 done', '둘째 일 둘째 몫 run', '셋째 일 손자 held', '셋째 일 예정 plan']], []])
  const html = worksPart(one, START, NOW)
  assert.match(html, /4개 중 <b>1개<\/b> 완료/)
  assert.deepEqual([...html.matchAll(/<i class="st-(\w+)" data-key="bit-/g)].map(([, state]) => state), ['done', 'working', 'working', 'planned'])
  // 접어 두면 지금 도는 일만 나오고, 펼치면 모두 나온다
  assert.equal(html.match(/data-key="part-/g)?.length, 2)
  assert.equal(worksPart(one, { ...START, work: 'item 윗일' }, NOW).match(/data-key="part-/g)?.length, 4)
})
test('할 일이 없어도 내가 시킨 말로 묶고, 그 말을 제목으로 적는다', () => {
  const one = group([bot('이끎'), bot('둘째', work('a', { by: pass('이끎', '둘째') })), bot('셋째', work('b', { by: pass('둘째', '셋째', AT + MIN) }), work('c'))], { told: [said('t', '장바구니를 고쳐 줘', AT - MIN)] })
  assert.deepEqual(shape(one), [[['장바구니를 고쳐 줘', '둘째 작업 a run', '셋째 작업 b run']], ['작업 c']])
  const html = worksPart(one, START, NOW)
  assert.match(html, /“장바구니를 고쳐 줘”/)
  assert.match(html, /내가 이끎에게 시킴/)
  assert.doesNotMatch(html, /개 중/) // 몇 개로 나눴는지 적어 둔 것이 없으면 세지 않는다
})
test('말을 들은 봇의 할 일이 하나면 말로 이어진 일도 그 업무에 넣고, 처음 시킨 때를 적는다', () => {
  const items = [item('윗일', '이끎', 'waiting'), item('몫', '둘째', 'working', { parent: '윗일', jobs: ['d-a'] })]
  const one = group([bot('이끎'), bot('둘째', work('a', { by: pass('이끎', '둘째') })), bot('셋째', work('b', { at: AT + MIN, by: pass('이끎', '셋째', AT + MIN) }))], { items, told: [said('t', '고쳐 줘', AT - 5 * MIN)] })
  assert.deepEqual(shape(one), [[['일 윗일', '둘째 일 몫 run', '셋째 작업 b run']], []])
  assert.match(worksPart(one, START, NOW), /시킴<i class="sep">·<\/i>09:25/)
  assert.deepEqual(bundlesOf(one).bundles[0]?.by, { kind: 'me', bot: '', at: AT - 5 * MIN })
})
test('누가 시켰는지 모르는 일은 따로 두고, 시킨 봇이 하는 일이 여럿이면 어느 일에서 나왔는지 짐작하지 않는다', () => {
  const given = work('c', { by: pass('이끎', '셋째') })
  assert.deepEqual(shape(group([bot('이끎', work('a')), bot('셋째', given)])), [[['작업 a', '셋째 작업 c run']], []])
  assert.deepEqual(shape(group([bot('이끎', work('a'), work('b')), bot('셋째', given)])), [[], ['작업 a', '작업 b', '작업 c']])
  assert.deepEqual(shape(group([bot('이끎'), bot('셋째', given)])), [[], ['작업 c']])
})
test('두 보기에 나오는 움직이는 일은 늘 같다', () => {
  // 서로 시킨 일이 돌고 돌아도 빠지거나 겹치지 않는다
  const one = group([bot('이끎', work('a', { by: pass('셋째', '이끎') })), bot('둘째', work('b', { by: pass('이끎', '둘째') }), work('e', { kind: 'chat' })), bot('셋째', work('c', { by: pass('둘째', '셋째') }))], { outside: [bot('밖', work('d', { by: pass('이끎', '밖') }))], told: [said('t', '해 줘', AT - MIN), said('u', '이것도', AT + MIN)], items: [item('x', '둘째', 'working', { jobs: ['d-b', 'd-c'] })] })
  const { bundles, single, loose } = bundlesOf(one), shown = [...bundles.flatMap(({ own, parts }) => [...(own ? [own.id] : []), ...parts.flatMap((part) => part.works.map(({ id }) => id))]), ...[...single, ...loose].flatMap((part) => part.works.map(({ id }) => id))]
  assert.deepEqual(shown.sort(), ['a', 'b', 'c', 'd', 'e'])
})
const keysIn = (html: string) => [...html.matchAll(/data-key="([^"]+)"/g)].map(([, key = '']) => key)
test('서로 일을 넘긴 봇들의 일은 한 업무로 한 번씩만 나온다', () => {
  const two = group([bot('이끎', work('a', { by: pass('둘째', '이끎') })), bot('둘째', work('b', { by: pass('이끎', '둘째') }))])
  assert.deepEqual(shape(two), [[['작업 a', '둘째 작업 b run']], []])
  const three = group([bot('이끎', work('a', { by: pass('셋째', '이끎') })), bot('둘째', work('b', { by: pass('이끎', '둘째') })), bot('셋째', work('c', { by: pass('둘째', '셋째') }))])
  assert.deepEqual(shape(three), [[['작업 a', '둘째 작업 b run', '셋째 작업 c run']], []])
})
test('이끄는 봇이 나눈 몫을 직접 해도 그 일은 한 줄로만 나온다', () => {
  const items = [item('윗일', '이끎', 'waiting'), item('제 몫', '이끎', 'working', { parent: '윗일', chat: 'a' }), item('몫', '둘째', 'working', { parent: '윗일', jobs: ['d-b'], at: AT + MIN })]
  const [bundle] = bundlesOf(group([bot('이끎', work('a', { kind: 'chat' })), bot('둘째', work('b'))], { items })).bundles
  assert.deepEqual([bundle?.own, bundle?.parts.map((part) => part.id).sort()], [null, ['몫', '제 몫']])
})
test('할 일 하나로 도는 작업이 둘이면 한 줄로 묶는다', () => {
  const by = pass('이끎', '둘째'), one = group([bot('이끎'), bot('둘째', work('a', { by }), work('b', { by, at: AT + MIN }))], { items: [item('x', '둘째', 'working', { jobs: ['d-a', 'd-b'] })], told: [said('t', '해 줘', AT - MIN)] })
  const { bundles } = bundlesOf(one), keys = keysIn(worksPart(one, START, NOW)).filter((key) => /^(?:part|work)-/.test(key))
  assert.deepEqual(bundles.map(({ parts }) => parts.map((part) => part.works.map(({ id }) => id))), [[['a', 'b']]])
  assert.equal(new Set(keys).size, keys.length)
})
test('일을 넘긴 뒤에 시작한 일에는 묶지 않는다', () => {
  const given = work('c', { by: pass('이끎', '셋째', AT) })
  assert.deepEqual(shape(group([bot('이끎', work('a', { at: AT + 5 * MIN })), bot('셋째', given)])), [[], ['작업 c', '작업 a']])
})
test('이끄는 봇에게 시킨 봇이 여럿이면 누가 시켰는지 적지 않는다', () => {
  const items = [item('윗일', '이끎', 'waiting'), item('몫 1', '이끎', 'working', { parent: '윗일', jobs: ['d-a'] }), item('몫 2', '이끎', 'working', { parent: '윗일', jobs: ['d-b'] })]
  const by = (second: string) => bundlesOf(group([bot('이끎', work('a', { by: pass('둘째', '이끎') }), work('b', { by: pass(second, '이끎', AT + MIN) }))], { items })).bundles[0]?.by?.bot
  assert.deepEqual([by('셋째'), by('둘째')], [undefined, '둘째'])
})
test('막힌 일과 사용 한도에 걸린 일은 업무에 남고, 무엇 때문인지 적는다', () => {
  const items = [item('윗일', '이끎', 'waiting'), item('막힘', '둘째', 'working', { parent: '윗일', jobs: ['d-a'] }), item('한도', '셋째', 'working', { parent: '윗일', jobs: ['d-b'] })]
  const one = group([bot('이끎'), bot('둘째', work('a', { doing: { kind: 'blocked', since: AT } })), bot('셋째', work('b', { at: AT + MIN, doing: { kind: 'limit', since: AT, limit: { at: AT + 90 * MIN, auto: true, open: false } } }))], { items })
  assert.deepEqual(shape(one)[0], [['일 윗일', '둘째 일 막힘 ask', '셋째 일 한도 limit']])
  const html = worksPart(one, START, NOW)
  assert.match(html, /사용 한도 · 11:00에/)
  assert.match(html, /class="part fade is-ask on"/)
})
test('움직임 없는 할 일은 수만 적어 두고, 펼치면 새것부터 나온다', () => {
  const items = [item('옛것', '이끎', 'waiting', { at: AT - 99 * MIN, note: '답을 기다림' }), item('새것', '이끎', 'waiting'), item('남의 것', '밖', 'waiting')], one = group([{ ...bot('이끎'), held: 5 }], { items })
  assert.match(worksPart(one, START, NOW), /움직임 없는 항목 5개/)
  const open = worksPart(one, { ...START, more: ['quiet:g'] }, NOW)
  assert.deepEqual([...open.matchAll(/data-key="quiet-([^"]+)"/g)].map(([, id]) => id), ['새것', '옛것'])
  assert.match(open, /대기 중<\/span><i class="sep">·<\/i>답을 기다림/)
  assert.match(open, /지금 움직이는 일이 없습니다/)
})
test('묶는 법은 나눠 적은 할 일이 하나도 없고 따로 하는 일이 둘 이상일 때만 알려 준다', () => {
  const two = [bot('둘째', work('a')), bot('셋째', work('b'))]
  assert.match(worksPart(group(two), START, NOW), /Parent: #번호/)
  assert.doesNotMatch(worksPart(group([bot('둘째', work('a'))]), START, NOW), /Parent:/)
  assert.doesNotMatch(worksPart(group(two, { items: [item('윗일', '이끎', 'waiting'), item('몫', '둘째', 'working', { parent: '윗일', jobs: ['d-a'] })] }), START, NOW), /Parent:/)
})
test('할 일의 제목에 든 꺾쇠와 따옴표가 화면을 깨지 않는다', () => {
  const nasty = '<img src=x onerror="1">', items = [item('윗일', '이끎', 'waiting', { title: nasty, goal: nasty, note: nasty }), item('몫', '둘째', 'done', { parent: '윗일', title: nasty, note: nasty }), item('남은', '둘째', 'working', { parent: '윗일', jobs: ['d-a'] })]
  assert.doesNotMatch(worksPart(group([bot('둘째', work('a'))], { items }), { ...START, work: 'item 윗일' }, NOW), /<img src=x/)
})
test('이름 뒤의 이와 가는 끝소리로 고른다', () => {
  assert.deepEqual(['민준', '제임스', 'Maple', 'River', 'Fern', 'Juno', 'Bot 1', 'Bot 2', 'King', 'Rex'].map(subjectMark), ['이', '가', '이', '가', '이', '가', '이', '가', '이', '가'])
})
test('봇 하나가 맡은 할 일은 그 이름과 상태로 나오고, 할 일로 적지 않은 일은 따로 둔다', () => {
  const items = [item('기다림', '둘째', 'waiting', { number: 7, jobs: ['d-a'] }), item('진행', '셋째', 'working', { jobs: ['d-b'] }), item('답', '셋째', 'needs_you', { jobs: ['d-c'] })]
  const one = group([bot('둘째', work('a'), work('e')), bot('셋째', work('b', { doing: { kind: 'background', since: null } }), work('c', { at: AT + MIN }))], { items }), html = worksPart(one, START, NOW), [single = '', loose = ''] = html.split('data-key="loose"')
  assert.deepEqual(lines(single), ['일 답: 확인 필요 · 셋째 · 생각 · 09:31부터', '일 진행: 진행 중 · 셋째 · 결과 대기 · 09:30부터', '일 기다림: 대기 중 · 둘째 · 생각 · 09:30부터'])
  assert.deepEqual(lines(loose), ['작업 e: 진행 중 · 둘째 · 09:30부터'])
  assert.deepEqual([/봇 하나가 맡은 항목/.test(single), /따로 하는 일/.test(loose), /title="#7 일 기다림"/.test(single)], [true, true, true])
})
test('할 일이 진행 중이고 봇이 그 일을 하고 있으면 같은 말을 두 번 적지 않는다', () => {
  assert.deepEqual(lines(worksPart(group([bot('둘째', work('a'))], { items: [item('진행', '둘째', 'working', { jobs: ['d-a'] })] }), START, NOW)), ['일 진행: 진행 중 · 둘째 · 09:30부터'])
})
test('대화에서 하는 할 일도 그 이름과 상태로 나온다', () => {
  const chat = work('c', { kind: 'chat', dispatch: null })
  assert.deepEqual(lines(worksPart(group([bot('둘째', chat)], { items: [item('진행', '둘째', 'working', { chat: 'c' })] }), START, NOW)), ['일 진행: 진행 중 · 둘째 · 09:30부터'])
})
test('업무의 머리에는 할 일의 상태가, 말로 묶은 업무에는 하는 일의 상태가 나온다', () => {
  const head = (one: GroupFlow) => /<span class="order"[^>]*>(.*?)<span class="(?:gave|avatar)/.exec(worksPart(one, START, NOW))?.[1] ?? ''
  const shared = group([bot('이끎'), bot('둘째', work('a'))], { items: [item('윗일', '이끎', 'needs_you'), item('몫', '둘째', 'working', { parent: '윗일', jobs: ['d-a'] }), item('끝 1', '둘째', 'done', { parent: '윗일' }), item('끝 2', '둘째', 'done', { parent: '윗일' })] })
  assert.match(head(shared), /st-needs_you.*확인 필요/)
  assert.match(worksPart(shared, START, NOW), /3개 중 <b>2개<\/b> 완료/)
  const mine = (kind: 'think' | 'blocked' | 'limit') => head(group([bot('이끎'), bot('둘째', work('a', { by: pass('이끎', '둘째'), doing: { kind, since: null } }))], { told: [said('t', '해 줘', AT - MIN)] }))
  assert.match(mine('think') ?? '', /st-working.*진행 중/)
  assert.match(mine('blocked'), /st-needs_you.*확인 필요/)
  assert.match(mine('limit'), /st-working.*진행 중/)
})
