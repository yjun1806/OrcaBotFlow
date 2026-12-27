import test from 'node:test'
import assert from 'node:assert/strict'
import * as z from 'zod/mini'
import { know } from '../panel/bots.ts'
import { isShut, pressDay, pressHour, SHUT, START, type State } from '../panel/state.ts'
import { todayPart } from '../panel/today.ts'
import { speak } from '../panel/words.ts'
import { todayOf } from '../src/flow/today.ts'
import type { Reader } from '../src/orca/reads.ts'
import type { Finished, Moved, Today, Turned } from '../src/types.ts'
import { endedNow, readEnded } from '../src/work/ended.ts'
import type { Own } from '../src/work/items.ts'
import { readBots } from '../src/work/lists.ts'

const at = (hour: number, minute = 0, day = 26) => new Date(2026, 11, day, hour, minute).getTime(), NOW = at(14, 30), MIN = 60_000
const who = (id: string) => ({ id, name: id, host: '' })
type Raw = { uid: string; title: string; status: string; closedAt?: number; updatedAt?: number; closeNote?: string }
const done = (uid: string, closedAt: number, more: Partial<Raw> = {}): Raw => ({ uid, title: `일 ${uid}`, status: 'done', closedAt, updatedAt: closedAt, ...more })
/** 끝난 일을 가진 컴퓨터. 몇 번째 쪽을 물었는지 적어 둔다. */
const orca = (items: () => readonly Raw[]) => {
  const asked: number[] = [], read: Reader = async ({ params, shape }) => {
    const { limit, cursor } = z.object({ limit: z.number(), cursor: z._default(z.string(), '0') }).parse(params), from = Number(cursor), all = items()
    asked.push(from)
    return shape.parse({ items: all.slice(from, from + limit), ...(all.length > from + limit ? { nextCursor: String(from + limit) } : {}) })
  }
  return { asked, read }
}
const ids = (items: readonly Finished[]) => items.map(({ id }) => id)

test('오늘 자정 뒤에 끝난 일만 세고, 끝난 수가 그대로면 다시 읽지 않는다', async () => {
  let items = [done('셋', at(14)), done('둘', at(0, 0)), done('하나', at(23, 59, 25))]
  const { asked, read } = orca(() => items)
  assert.deepEqual(ids(await readEnded(who('수'), 3, NOW, read)), ['셋', '둘'])
  await readEnded(who('수'), 3, NOW + 5 * MIN, read)
  assert.deepEqual(asked, [0])
  items = [done('넷', at(14, 34)), ...items]
  assert.deepEqual(ids(await readEnded(who('수'), 4, NOW + 5 * MIN, read)), ['넷', '셋', '둘'])
  assert.deepEqual(asked, [0, 0])
})
test('봇이 일을 끝내며 적은 말도 함께 읽는다', async () => {
  const { read } = orca(() => [done('적음', at(9), { closeNote: '세 곳을 **고쳤습니다**.\n\n자세한 내용' }), done('안 적음', at(8))])
  assert.deepEqual((await readEnded(who('메모'), 2, NOW, read)).map(({ note }) => note), ['세 곳을 고쳤습니다.', null])
})
test('날이 바뀌면 어제 끝난 일은 수가 그대로여도 사라진다', async () => {
  let items = [done('밤', at(23, 50))]
  const { read } = orca(() => items)
  assert.equal((await readEnded(who('밤'), 1, at(23, 55), read)).length, 1)
  assert.equal(endedNow('밤', at(0, 1, 27)).length, 0)
  items = [done('새벽', at(0, 1, 27))]
  assert.deepEqual(ids(await readEnded(who('밤'), 1, at(0, 2, 27), read)), ['새벽'])
})
test('끝난 일이 많으면 오늘 것이 끝날 때까지만 거슬러 읽는다', async () => {
  const many = (count: number, from: number) => Array.from({ length: count }, (_, i) => done(`${from}-${i}`, from - i * MIN)), busy = orca(() => [...many(130, NOW), ...many(400, at(20, 0, 25))])
  assert.equal((await readEnded(who('많음'), 530, NOW, busy.read)).length, 130)
  assert.deepEqual(busy.asked, [0, 100])
})
test('오래전에 끝났지만 오늘 고친 일이 앞에 섞여 있어도 오늘 끝난 일을 놓치지 않는다', async () => {
  const { read } = orca(() => [...Array.from({ length: 100 }, (_, i) => done(`고침${i}`, at(9, 0, 20), { updatedAt: NOW - i })), done('오늘', at(10))])
  assert.deepEqual(ids(await readEnded(who('섞임'), 101, NOW, read)), ['오늘'])
})
test('잠깐 읽지 못하면 앞서 읽은 것을 보여 주고, 조금 뒤에 다시 읽는다', async (t) => {
  t.mock.method(console, 'error', () => {})
  const { asked, read } = orca(() => [done('하나', at(9))])
  let broken = false, tries = 0
  const flaky: Reader = async (request, host) => { tries += 1; if (broken) throw new Error('끊김'); return read(request, host) }
  await readEnded(who('끊김'), 1, NOW, flaky)
  broken = true
  assert.deepEqual(ids(await readEnded(who('끊김'), 2, NOW + MIN, flaky)), ['하나'])
  await readEnded(who('끊김'), 2, NOW + MIN + 3_000, flaky)
  assert.equal(tries, 2)
  broken = false
  await readEnded(who('끊김'), 2, NOW + 2 * MIN, flaky)
  assert.equal(asked.length, 2)
})
test('이제까지 끝난 일이 없으면 묻지 않고, 수를 알려 주지 않는 Orca에서도 읽는다', async () => {
  const { asked, read } = orca(() => [done('하나', at(9))])
  assert.deepEqual([(await readEnded(who('없음'), 0, NOW, read)).length, asked.length], [0, 0])
  assert.equal((await readEnded(who('모름'), null, NOW, read)).length, 1)
})
test('봇마다 이제까지 끝난 할 일의 수를 함께 읽는다', async () => {
  const read = (counts: object | undefined): Reader => async ({ method, shape }) => shape.parse(method === 'bots.items.list' ? { items: [], ...(counts ? { counts } : {}) } : { items: [], chats: [] })
  const countOf = async (id: string, counts?: object) => (await readBots('셈', [{ id, name: id, host: '셈' }], null, read(counts)))[0]?.done
  assert.deepEqual([await countOf('셈-가', { done: 7, working: 1 }), await countOf('셈-나', { working: 1 }), await countOf('셈-다')], [7, 0, null])
})

const finished = (id: string, bot: string, time: number, title = `일 ${id}`): Finished => ({ id, bot, title, at: time, note: null })
const turned = (id: string, time: number, more: Partial<Turned> = {}): Turned => ({ ...finished(id, '봇1', time), state: 'done', ...more })
const own = (id: string, state: Own['state'], time: number | null, more: Partial<Own> = {}): Own => ({ id, number: null, title: `일 ${id}`, state, under: null, jobs: [], chat: null, goal: null, note: null, at: time, made: time, ...more })
const NONE = new Map<string, readonly Own[]>(), never = () => false
const cellsOf = (today: Today | null) => today?.moved.map(({ hour, state, bot, count }) => `${hour} ${state} ${bot} ${count}`)
test('할 일을 지금 상태가 된 시각에 한 번씩, 상태와 봇으로 나눠 센다', () => {
  const ended = new Map([['가', [finished('1', '가', at(9, 5))]], ['나', [finished('2', '나', at(9, 40)), finished('3', '나', at(13))]], ['밖', [finished('4', '밖', at(10))]]])
  const open = new Map([['가', [own('5', 'working', at(9, 50)), own('6', 'waiting', at(11), { note: '답을 기다림' }), own('7', 'needs_you', at(13, 30)), own('8', 'planned', at(8)), own('9', 'done', at(8))]], ['밖', [own('10', 'working', at(12))]]])
  const found = todayOf(['가', '나', '다'], ended, open, never, NOW)
  assert.deepEqual(cellsOf(found), ['9 done 나 1', '9 done 가 1', '9 working 가 1', '11 waiting 가 1', '13 done 나 1', '13 needs_you 가 1'])
  assert.deepEqual(found?.latest.map(({ id, state }) => `${id} ${state}`), ['7 needs_you', '3 done', '6 waiting', '5 working', '2 done', '1 done']) // 목록에는 센 것이 모두, 새것부터 담긴다
  assert.deepEqual(found?.latest.find(({ id }) => id === '6'), { id: '6', bot: '가', title: '일 6', state: 'waiting', at: at(11), note: '답을 기다림' })
  assert.equal(todayOf(['다'], new Map(), NONE, never, NOW), null)
})
test('어제 시작한 것은 지금도 도는 것만 세고, 언제 시작했는지 모르면 지금으로 본다', () => {
  const old = at(20, 0, 25), open = new Map([['가', [own('돎', 'working', old, { jobs: ['d'] }), own('멈춤', 'working', old), own('기다림', 'waiting', old, { jobs: ['d'] }), own('모름', 'working', null)]]])
  assert.deepEqual(cellsOf(todayOf(['가'], new Map(), open, (item) => item.jobs.includes('d'), NOW)), ['-1 working 가 1', '14 working 가 1'])
  const unknown = (now: number) => todayOf(['가'], new Map(), new Map([['가', [own('모름', 'working', null)]]]), never, now)
  assert.deepEqual(unknown(NOW), unknown(NOW + 3_000)) // 읽을 때마다 달라지면 화면을 3초마다 다시 그린다
})
test('맡은 봇이 바뀌어 두 봇에게서 읽힌 일과 방금 끝난 일은 한 번만 세고, 목록은 새것 몇 건만 보낸다', () => {
  const twice = todayOf(['가', '나'], new Map([['가', [finished('1', '가', at(9))]], ['나', [finished('1', '나', at(9))]]]), new Map([['가', [own('1', 'working', at(8)), own('2', 'working', at(8))]], ['나', [own('2', 'working', at(8))]]]), never, NOW)
  assert.deepEqual(cellsOf(twice), ['8 working 가 1', '9 done 가 1'])
  const many = todayOf(['가'], new Map([['가', Array.from({ length: 220 }, (_, i) => finished(`${i}`, '가', at(1) + i * MIN))]]), NONE, never, NOW)
  assert.deepEqual([many?.latest.length, many?.latest[0]?.id, many?.moved.reduce((sum, cell) => sum + cell.count, 0)], [200, '219', 220])
})

const names = Array.from({ length: 9 }, (_, i) => `봇${i + 1}`)
know(names.map((id) => ({ id, name: id, host: '', look: '' })))
const cell = (hour: number, bot = '봇1', state: Moved['state'] = 'done', count = 1): Moved => ({ hour, state, bot, count })
const day = (bots: number, more: Partial<Today> = {}): Today => ({ moved: names.slice(0, bots).map((id) => cell(9, id, 'done', 2)), latest: [turned('새것', at(9, 5))], ...more })
const show = (today: Today | null, more: string[] = [], now = NOW, hour = '') => todayPart({ id: 'g', today }, { ...START, more, hour }, now), keys = (html: string, name: string) => [...html.matchAll(new RegExp(`data-key="${name}-([^"]+)"`, 'g'))].map(([, key]) => key)
test('오늘 움직인 일이 없으면 자리를 차지하지 않는다', () => { assert.equal(show(null), '') })
test('얼굴은 일곱까지 보이고, 넘으면 여섯만 두고 나머지는 수로 적는다', () => {
  assert.deepEqual([keys(show(day(7)), 'by').length, /봇 \d+개 더/.test(show(day(7)))], [7, false])
  assert.deepEqual([keys(show(day(9)), 'by').length, /봇 3개 더/.test(show(day(9)))], [6, true])
  assert.match(show(day(9)), /data-key="by-봇1" role="img" aria-label="봇1, 완료 2"/)
})
test('막대는 0시부터 지금까지만 그리고, 「지금」과 겹치는 시각은 적지 않는다', () => {
  const html = show(day(1))
  assert.deepEqual([keys(html, 'hour').length, keys(html, 'hour').at(-1), html.match(/class="some"/g)?.length], [15, '14', 1])
  const early = (hour: number) => show(day(1, { moved: [cell(0)] }), [], at(hour, 10))
  assert.deepEqual([0, 1, 7, 14, 15, 23].map((hour) => keys(early(hour), 'mark')), [[], ['0'], ['0', '6'], ['0', '6'], ['0', '6', '12'], ['0', '6', '12', '18']])
})
test('다른 컴퓨터의 시계가 빨라 다음 시간의 것으로 적힌 일도 막대에 나온다', () => {
  assert.equal(keys(show(day(1), [], at(8, 58)), 'hour').at(-1), '9')
})
test('막대마다 몇 시에 무엇이 몇 개인지 읽어 주는 누르는 자리이고, 빈 시간은 누를 수 없다', () => {
  const html = show(day(1, { moved: [cell(9, '봇2', 'done', 3), cell(9, '봇1', 'working')] }))
  assert.deepEqual([...html.matchAll(/<button class="some"[^>]*>/g)].map(([tag]) => tag), ['<button class="some" data-key="hour-9" data-hour="g:26:9" aria-expanded="false" aria-label="9시, 완료 3, 진행 중 1">'])
})
test('막대는 상태마다 나눠 쌓고, 손을 대면 상태마다 몇 개를 누가 했는지 나온다', () => {
  const html = show(day(1, { moved: [cell(9, '봇2', 'done', 3), cell(9, '봇1', 'done'), cell(9, '봇1', 'needs_you'), cell(13, '봇3', 'working', 2)] })), hour = (n: number) => html.split(`data-key="hour-${n}"`)[1]?.split('data-key="hour-')[0] ?? ''
  assert.deepEqual([...hour(9).matchAll(/<u class="st-(\w+)" data-key="\w+" style="--of:(\d)">/g)].map(([, state, count]) => `${state} ${count}`), ['done 4', 'needs_you 1'])
  assert.match(hour(9), /class="readout".*9시.*완료<\/span><b>4<\/b>.*<\/span>3<\/span>.*<\/span>1<\/span>.*확인 필요<\/span><b>1<\/b>/s)
  assert.match(html, /완료 <b>4<\/b>.*진행 중 <b>2<\/b>.*확인 필요 <b>1<\/b>/s)
  assert.doesNotMatch(html, /대기 중|예정/) // 없는 상태는 적지 않는다
  assert.match(html.split('data-key="by-봇1"')[1] ?? '', /^[^]*?봇1<\/b>.*?완료<\/span><b>1<\/b>.*?확인 필요<\/span><b>1<\/b>/)
})
test('어제부터 이어서 하는 것은 0시의 막대에 쌓고 그렇다고 적는다', () => {
  const only = show(day(1, { moved: [cell(-1, '봇1', 'working', 2)] })), mixed = show(day(1, { moved: [cell(-1, '봇1', 'working', 2), cell(0)] }))
  assert.match(only, /data-key="hour-0"[^>]*><span class="bar" style="--n:0.400">.*<b dir="auto">어제부터<\/b>/)
  assert.doesNotMatch(only, /이 가운데/)
  assert.match(mixed, /<b dir="auto">0시<\/b>.*이 가운데 2개는 어제부터/)
})
const listed = (html: string) => keys(html, 'turned').filter((key) => key !== 'more'), noted = (html: string) => [...html.matchAll(/<p class="said"[^>]*>([^<]*)</g)].map(([, text]) => text)
const BUSY = day(1, { moved: [cell(-1, '봇1', 'working'), cell(0), cell(9, '봇1', 'done', 2), cell(9, '봇2', 'waiting')], latest: [turned('다', at(9, 40), { note: '세 곳을 고쳤습니다.' }), turned('나', at(9, 20), { state: 'waiting', bot: '봇2', note: '답을 기다립니다.' }), turned('가', at(9, 5)), turned('새벽', at(0, 10)), turned('어제', at(20, 15, 25), { state: 'working' })] })
test('시간을 누르면 그 시간의 것만 상태마다 모아, 언제였고 끝내며 무엇을 적었는지 나온다', () => {
  const html = show(BUSY, [], NOW, 'g:26:9')
  assert.deepEqual([listed(html), noted(html)], [['다', '가', '나'], ['세 곳을 고쳤습니다.', '답을 기다립니다.']])
  assert.match(html, /<h3 data-key="title">9시<button class="shut" data-hour="g:26:9">접기/)
  assert.deepEqual([...html.matchAll(/<h4 data-key="of-(\w+)">.*?<b>(\d+)<\/b><\/h4>/g)].map(([, state, count]) => `${state} ${count}`), ['done 2', 'waiting 1'])
  assert.deepEqual([...html.matchAll(/<time>([^<]*)<\/time>/g)].map(([, time]) => time), ['09:40', '09:05', '09:20부터'])
  assert.deepEqual([...html.matchAll(/data-hour="(g:26:\d+)" aria-expanded="true"/g)].map(([, key]) => key), ['g:26:9'])
})
test('어제부터 이어서 하는 일은 0시를 누르면 나오고, 어느 날부터인지 적는다', () => {
  const html = show(BUSY, [], NOW, 'g:26:0')
  assert.deepEqual(listed(html), ['새벽', '어제'])
  assert.match(html, /<time>12월 25일 20:15부터<\/time>/)
  assert.match(show(day(1, { moved: [cell(-1, '봇1', 'working')], latest: [turned('어제', at(20, 15, 25), { state: 'working' })] }), [], NOW, 'g:26:0'), /<h3 data-key="title">어제부터</)
})
test('누른 시간이 다른 그룹이나 어제의 것이거나, 그 시간에 아무것도 없으면 펼치지 않는다', () => {
  assert.deepEqual([listed(show(BUSY, [], at(14, 30, 27), 'g:26:9')).length, listed(show(day(1, { latest: [turned('오늘', at(9, 5, 27))] }), [], at(14, 30, 27), 'g:27:9')).length], [0, 1]) // 켜 둔 채 날이 바뀌면 접힌다
  for (const hour of ['다른:26:9', 'g:25:9', 'g:26:10', 'g:26:30']) assert.doesNotMatch(show(BUSY, [], NOW, hour), /class="turned|aria-expanded="true"/)
})
test('제목을 누르면 오늘 것이 모두 나오고, 한 시간을 보는 동안에는 그 시간의 것만 나온다', () => {
  const all = show(BUSY, ['today:g']), one = show(BUSY, ['today:g'], NOW, 'g:26:0')
  assert.deepEqual([listed(show(BUSY)), listed(all), listed(one)], [[], ['다', '가', '새벽', '어제', '나'], ['새벽', '어제']])
  assert.match(all, /<button class="day" data-day="g" aria-expanded="true">/)
  assert.match(one, /<button class="day" data-day="g" aria-expanded="false">/)
  assert.doesNotMatch(all, /<h3/)
  assert.match(all, /title="세 곳을 고쳤습니다\."/) // 모두 볼 때는 두 줄에서 잘리므로 손을 대면 다 읽을 수 있다
  assert.doesNotMatch(one, /class="said"[^>]*title/)
})
test('많으면 새것 여덟 건만 먼저 나오고, 더 보기를 누르면 보낸 것이 모두 나온다. 한 건을 숨기려고 접지는 않는다', () => {
  const many = (count: number, moved = count) => day(1, { moved: [cell(9, '봇1', 'done', moved)], latest: Array.from({ length: count }, (_, i) => turned(`e${i}`, at(9, 59) - i * 1_000)) }), views: [string[], string, string][] = [[['today:g'], '', 'ended:g'], [[], 'g:26:9', 'hour:g:26:9']]
  for (const [more, hour, rest] of views) {
    const first = show(many(50, 60), more, NOW, hour), whole = show(many(50, 60), [...more, rest], NOW, hour), nine = show(many(9), more, NOW, hour)
    assert.deepEqual([listed(first).length, /42개 더 보기/.test(first), /더 오래된 항목/.test(first)], [8, true, false])
    assert.deepEqual([listed(whole).length, /더 오래된 항목 10개/.test(whole), /class="more"[^>]*aria-expanded="true">접기/.test(whole)], [50, true, true])
    assert.deepEqual([listed(nine).length, /class="more"/.test(nine)], [9, false])
  }
  const mixed = day(1, { moved: [cell(9, '봇1', 'done', 9), cell(9, '봇1', 'working', 2)], latest: [...['ㄱ', 'ㄴ'].map((id) => turned(id, at(9, 59), { state: 'working' })), ...Array.from({ length: 9 }, (_, i) => turned(`e${i}`, at(9, 50) - i * 1_000))] })
  assert.deepEqual(listed(show(mixed, [], NOW, 'g:26:9')), Array.from({ length: 8 }, (_, i) => `e${i}`)) // 상태를 섞지 않고 앞의 것부터 채운다
})
test('제목과 적은 말에 든 꺾쇠가 화면을 깨지 않고, 영어 화면에는 영어로 적는다', () => {
  assert.doesNotMatch(show(day(1, { latest: [turned('x', NOW, { title: '<img src=x onerror="1">', note: '<img src=y>' })] }), ['today:g']), /<img/)
  speak('en')
  try {
    assert.match(show(day(9)), /<b>18<\/b> items moved today.*>06:00<.*Now.*3 more bots/s)
    assert.match(show(BUSY, [], NOW, 'g:26:9'), /aria-label="09:00, Done 2, Waiting 1".*<h3 data-key="title">09:00<.*since 09:20/s)
  } finally { speak('ko') }
})
test('시간을 다시 누르거나 Esc를 누르면 접히고, 한 시간을 보다가 제목을 누르면 오늘 것이 모두 나온다', () => {
  const run = (...presses: readonly ((state: State) => Partial<State>)[]) => { const { hour, more } = presses.reduce<State>((state, press) => ({ ...state, ...press(state) }), START); return [hour, ...more] }
  const nine = (state: State) => pressHour(state, 'g:26:9'), ten = (state: State) => pressHour(state, 'g:26:10'), title = (state: State) => pressDay(state, 'g'), other = (state: State) => pressDay(state, 'h')
  assert.deepEqual([run(nine), run(nine, ten), run(nine, nine), run(nine, () => SHUT)], [['g:26:9'], ['g:26:10'], [''], ['']])
  assert.deepEqual([run(title), run(title, title), run(nine, title), run(title, nine, title), run(title, nine, nine)], [['', 'today:g'], [''], ['', 'today:g'], ['', 'today:g'], ['', 'today:g']])
  assert.deepEqual(run(nine, other), ['g:26:9', 'today:h'])
  assert.deepEqual([isShut(START), isShut({ ...START, hour: 'g:26:9' }), isShut({ ...START, work: 'w' })], [true, false, false])
})
