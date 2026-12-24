import test from 'node:test'
import assert from 'node:assert/strict'
import { noteTail, readHeard } from '../src/flow/told.ts'
import { letterOf } from '../src/mail/handoffs.ts'
import type { Reader } from '../src/orca/reads.ts'
import type { Pass, Work } from '../src/types.ts'
import { askedOf, type Plan } from '../src/work/asked.ts'
import { type Heard, heardIn, joinLines, type Line, linesOf, markLines, toldFor } from '../src/work/heard.ts'

const MIN = 60_000, NOW = Date.UTC(2027, 0, 1, 12), at = (minutes: number) => NOW - minutes * MIN
const mail = (title: string, type = 'status') => `──── From: 봇 (structworker_1) (${type}) ────\nSubject: ${title}\n\n본문`
const letter = (title: string, minutes: number, to = 'run:mine') => letterOf({ id: `${title}${minutes}${to}`, type: 'status', from_handle: 'x', to_handle: to, run_id: null, subject: title, body: '', created_at: new Date(at(minutes)).toISOString() })
const letters = [letter('첫 보고', 50), letter('첫 보고', 45, 'run:other'), letter('둘째 보고', 20), letter('겹친 제목', 10), letter('겹친 제목', 5), letter('셋째 보고', 8), letter('남의 보고', 30, 'run:other')]
const where = { bot: 'a', chat: 'c', plans: [], runs: [] }, talk = (texts: readonly string[]) => ({ entries: texts.map((text) => ({ kind: 'message', role: 'user', text })) }), lines = (...texts: string[]) => linesOf(talk(texts), where)

test('사람이 시키지 않은 말은 사람이 한 말로 보지 않는다', () => {
  const kind = (...texts: string[]) => askedOf({ texts, bot: 'a', chat: 'c', plans: [], runs: [] })
  assert.equal(kind('Continue where you left off. Retry with the same models.', '이거 고쳐 줘')?.text, '이거 고쳐 줘')
  for (const text of ['Orca: you were just created. Start your first-run setup.', '[Request interrupted by user]', '<task-notification>\n<status>completed</status>', '<system-reminder>\n할 일', 'This session is being continued from a previous conversation.', '/compact']) assert.equal(kind(text), null, text)
  assert.equal(kind('<b>이 태그</b>는 왜 나와?')?.kind, 'direct')
  const bundle = kind(`[Orca: 2 messages, oldest first; a later message may supersede.]\n${mail('앞의 것')}\n\n${mail('뒤의 것', 'worker_done')}`)
  assert.deepEqual([bundle?.kind, bundle?.title], ['report', '뒤의 것'])
  assert.equal(kind('[Image #1] 여기 공백은 뭐야? [image]')?.text, '여기 공백은 뭐야?')
  assert.deepEqual([kind('[image]')?.kind, kind('[image]')?.text, kind('[image]')?.pictures], ['direct', '', 1])
  assert.deepEqual([kind('[Image #1] [Image #2]  너비가 틀어져.\n[image]\n[image]')?.pictures, kind('[Image #1] [Image #2] 끝이 잘린 말')?.pictures, kind('그림 없는 말')?.pictures], [2, 2, undefined])
})
test('사람이 한 말만 고르고, 앞뒤로 받은 메시지로 자리를 좁힌다', () => {
  const found = heardIn(markLines(lines('맨 처음 한 말', mail('첫 보고'), '가운데 한 말', mail('겹친 제목'), mail('남의 보고'), mail('둘째 보고'), mail('셋째 보고'), '마지막 말', '/compact'), letters), 'a', 'c')
  assert.deepEqual(found.map(({ text, after, before }) => [text, after, before]), [['맨 처음 한 말', null, at(50)], ['가운데 한 말', at(50), at(20)], ['마지막 말', at(8), null]])
})
test('이미 지운 한 번짜리 예약도 알고 있으면 사람의 말로 보지 않는다', () => {
  const plan: Plan = { id: 'p', bot: 'a', name: '확인', prompt: '음성 파일이 다 됐는지 본다.', enabled: true, checks: false, next: 0 }
  assert.deepEqual(heardIn(linesOf(talk(['음성 파일이 다 됐는지 본다. 그리고 올린다.', '고마워']), { ...where, plans: [plan] }), 'a', 'c').map((item) => item.text), ['고마워'])
})
test('같은 말을 되풀이해도 새것을 놓치지 않고, 마지막 말이 사라져도 옛말을 새것으로 보지 않는다', () => {
  const span = (items: readonly Line[]) => items.map((line) => [line.asked?.text, line.by])
  assert.deepEqual(span(joinLines(joinLines([], lines('계속', '응'), null, 100), lines('계속', '응', '계속', '응'), 100, 200)), [['계속', 100], ['응', 100], ['계속', 200], ['응', 200]])
  assert.deepEqual(span(joinLines(joinLines([], lines('가', '나', '다'), null, 100), lines('가', '나', '라'), 100, 200)), [['가', 100], ['나', 100], ['다', 100], ['라', 200]])
})
test('긴 글은 봇이 스스로 건 예약일 수 있어, 지켜보던 중에 들어온 것만 사람의 말로 본다', () => {
  const long = '시험이 끝났는지 본다. '.repeat(30), texts = (last: number | null, now: number) => heardIn(joinLines(joinLines([], lines('짧은 말'), null, 1_000), lines('짧은 말', long), last, now), 'a', 'c').length
  assert.deepEqual([texts(1_000, 4_000), texts(1_000, 900_000)], [2, 1])
})
test('밀려난 말도 기억하고, 새로 들어온 말은 읽은 때로 시각을 좁힌다', () => {
  const span = (items: readonly Line[]) => items.map((line) => [line.asked?.text, line.since, line.by])
  const first = joinLines([], lines('가', '나'), null, 100)
  assert.deepEqual(span(first), [['가', null, 100], ['나', null, 100]])
  assert.deepEqual(span(joinLines(first, lines('나', '다'), 100, 200)), [['가', null, 100], ['나', null, 100], ['다', 100, 200]])
  assert.deepEqual(span(joinLines(first, lines('가', '나'), 100, 200)), span(first))
  assert.deepEqual(span(joinLines(joinLines(first, lines('나', '응'), 100, 200), lines('나', '응', '다', '응'), 200, 300)).slice(2), [['응', 100, 200], ['다', 200, 300], ['응', 200, 300]])
  assert.deepEqual(span(joinLines(first, lines('라', '마'), 100, 200)).slice(2), [['라', null, 200], ['마', null, 200]])
  const [near, far] = [joinLines(first, lines('가', '나', '다'), 1_000, 4_000), joinLines(first, lines('가', '나', '다'), 1_000, 900_000)].map((items) => heardIn(items, 'a', 'c').at(-1))
  assert.deepEqual([[near?.at, near?.after, near?.before], [far?.at, far?.after, far?.before]], [[4_000, 1_000, 4_000], [null, 1_000, 900_000]])
})

const pass = (from: string, to: string, minutes: number): Pass => ({ id: `${from}${to}`, from, to, run: null, kind: 'handoff', title: '일', body: null, at: at(minutes), job: null })
const work = (bot: string, more: Partial<Work> = {}): Work & { bot: string } => ({ id: `w${bot}`, bot, kind: 'job', title: '일', agent: '', where: '', state: 'working', at: at(30), doing: null, now: null, before: null, by: null, got: [], ...more })
const heard = (bot: string, text: string, more: Partial<Heard> = {}): Heard => ({ id: text, bot, chat: 'home', sign: text, text, body: null, at: null, after: null, before: null, ...more })
test('지금 하는 일이 시작되기 전에 마지막으로 한 말을, 그 일을 시킨 봇의 자리에 둔다', () => {
  const group = { members: ['a', 'b'], handoffs: [], works: [work('b', { by: pass('a', 'b', 30) })] }
  const said = new Map([['a', [heard('a', '옛말', { after: at(90), before: at(80) }), heard('a', '시킨 말', { after: at(50), before: at(20) }), heard('a', '그 뒤의 말', { after: at(20), before: at(15) })]]])
  assert.deepEqual(toldFor(group, said, NOW).map((item) => [item.text, item.at, item.exact]), [['시킨 말', at(30) - 1, false], ['그 뒤의 말', at(15), false]])
  assert.deepEqual(toldFor(group, new Map([['a', [heard('a', '들은 말', { at: at(33) })]]]), NOW).map((item) => [item.at, item.exact]), [[at(33), true]])
  const late = new Map([['a', [heard('a', '어제 말', { after: at(300) }), heard('a', '방금 한 말', { after: at(31), at: at(29.5), before: at(29.5) })]]])
  assert.deepEqual(toldFor(group, late, NOW), [{ id: '방금 한 말', bot: 'a', chat: 'home', text: '방금 한 말', body: null, at: at(30) - 1, exact: true }])
  assert.deepEqual(toldFor(group, new Map([['a', [heard('a', '사흘 전 말', { after: at(3 * 1_440) })]]]), NOW), [])
})
test('일을 시킨 봇도 다른 봇에게 받았으면 그 봇이 들은 말을 찾고, 때를 전혀 모르면 보이지 않는다', () => {
  const group = { members: ['a', 'b', 'c'], handoffs: [pass('a', 'b', 40)], works: [work('c', { by: pass('b', 'c', 30) })] }
  assert.deepEqual(toldFor(group, new Map([['a', [heard('a', '처음 시킨 말', { after: at(60) })]]]), NOW).map((item) => [item.bot, item.text]), [['a', '처음 시킨 말']])
  assert.deepEqual(toldFor(group, new Map([['a', [heard('a', '언제인지 모르는 말')]]]), NOW), [])
})
test('사람과 나누는 대화에는 지금 하고 있는 그 말만 잇고, 앞서 한 말은 방금 한 것만 보인다', () => {
  const chat = work('a', { id: 'home', kind: 'chat', at: null, asked: { kind: 'direct', text: '가를 고쳐' } }), linked = work('b', { by: pass('a', 'b', 2_000) }), said = new Map([['a', [heard('a', '가를 고쳐', { after: at(90) }), heard('a', '나는 어때?', { chat: 'other', at: at(50) })]]])
  const from = (sign: string) => toldFor({ members: ['a', 'b'], handoffs: [], works: [{ ...chat, sign }, linked] }, said, NOW).map((item) => item.text)
  assert.deepEqual([from('가를 고쳐'), from('아직 읽지 못한 말')], [['가를 고쳐'], []])
})
test('방금 한 말은 이어진 일이 없어도 보이고, 한 대화에서 한 말의 순서가 뒤집히지 않는다', () => {
  const group = { members: ['a', 'b'], handoffs: [], works: [work('b', { by: pass('a', 'b', 6) })] }, texts = (...items: Heard[]) => toldFor(group, new Map([['a', items]]), NOW).map((item) => item.text)
  assert.deepEqual(texts(heard('a', '한 시간 전', { at: at(60) }), heard('a', '10분 전', { at: at(10) }), heard('a', '3분 전', { at: at(3) }), heard('a', '방금', { at: at(1) })), ['10분 전', '3분 전', '방금'])
  assert.deepEqual(texts(...[25, 20, 15, 10, 8, 5, 1].map((minutes) => heard('a', `${minutes}`, { at: at(minutes) }))), ['15', '10', '8', '5', '1'])
  // 두 말이 같은 두 메시지 사이에 있어 일이 어느 말로 시작됐는지 몰라도, 앞의 말이 뒤의 말보다 위에 온다.
  assert.deepEqual(texts(heard('a', '앞의 말', { after: at(8), before: at(2) }), heard('a', '뒤의 말', { after: at(8), before: at(2) })), ['앞의 말', '뒤의 말'])
  assert.deepEqual(toldFor({ ...group, works: [] }, new Map([['a', [heard('a', '방금', { at: at(1) })]]]), NOW), [])
})
test('그림을 붙인 말은 길어도 사람의 말이고, 여러 문단이면 전문도 함께 준다', () => {
  const long = '여기 간격이 어긋나 보여. '.repeat(30), [picture, plain, parts] = linesOf(talk([`[Image #1] ${long}`, long, '1. 너비를 맞춰 줘.\n\n2. 달력도 넣어 줘.']), where)
  assert.deepEqual([picture?.asked?.long, plain?.asked?.long], [undefined, true])
  assert.deepEqual(heardIn(parts ? [parts] : [], 'a', 'c').map((item) => [item.text, item.body]), [['1. 너비를 맞춰 줘.', '1. 너비를 맞춰 줘.\n\n2. 달력도 넣어 줘.']])
  assert.deepEqual(heardIn(lines('한 문단'), 'a', 'c').map((item) => item.body), [null])
})
test('글 없이 그림만 보낸 말도 사람이 한 말로 남긴다', () => {
  assert.deepEqual(heardIn(lines('[Image #1]\n[image]'), 'a', 'c').map(({ text, pictures }) => [text, pictures]), [['', 1]])
})
test('혼자 일하는 봇과 예약으로 도는 일에는 붙이지 않는다', () => {
  const said = new Map([['a', [heard('a', '한 말', { after: at(60) })]]])
  assert.deepEqual(toldFor({ members: ['a'], handoffs: [], works: [work('a')] }, said, NOW), [])
  assert.deepEqual(toldFor({ members: ['a', 'b'], handoffs: [], works: [work('a', { asked: { kind: 'schedule', text: '' } }), work('b', { by: pass('z', 'b', 30) })] }, said, NOW), [])
})
test('대화는 움직인 때만 다시 읽고, 읽지 못해도 앞서 알던 말을 둔다', async () => {
  let texts = ['첫 말'], reads = 0, broken = false
  const read: Reader = async ({ shape }) => { reads += 1; if (broken) throw new Error('끊김'); return shape.parse(talk(texts)) }
  const from = (moved: number, ok = true) => ({ bot: { id: 'a', host: '', chats: [{ id: 'c1', title: '', home: true, lastActivityAt: moved }] }, planned: { ok, plans: [], known: [], runs: [] }, letters: [] })
  const heardAt = async (moved: number, now: number) => (await readHeard(from(moved), now, read)).map((item) => [item.text, item.at])
  assert.deepEqual([await heardAt(1, 1_000), await heardAt(1, 20_000), reads], [[['첫 말', null]], [['첫 말', null]], 1])
  texts = ['첫 말', '둘째 말']
  assert.deepEqual([await heardAt(2, 30_000), reads], [[['첫 말', null], ['둘째 말', 30_000]], 2])
  assert.deepEqual([await heardAt(3, 35_000), reads], [[['첫 말', null], ['둘째 말', 30_000]], 2])
  texts = [...texts, '셋째 말']
  assert.deepEqual([(await readHeard(from(4, false), 50_000, read)).length, reads], [2, 2])
  broken = true
  assert.deepEqual([await heardAt(3, 45_000), reads], [[['첫 말', null], ['둘째 말', 30_000]], 3])
})
test('봇이 일하는 중에 끼워 넣은 말은 대화 목록이 그대로여도 읽는다', async () => {
  let texts = ['첫 말'], reads = 0
  const read: Reader = async ({ shape }) => { reads += 1; return shape.parse(talk(texts)) }
  const linesAt = async (now: number) => (await readHeard({ bot: { id: 'a', host: '', chats: [{ id: 'mid', title: '', home: true, lastActivityAt: 1 }] }, planned: { ok: true, plans: [], known: [], runs: [] }, letters: [] }, now, read)), heardAt = async (now: number) => (await linesAt(now)).map((item) => item.text)
  assert.deepEqual([await heardAt(1_000), await heardAt(20_000), reads], [['첫 말'], ['첫 말'], 1])
  texts = ['첫 말', '끼워 넣은 말']
  noteTail('mid', talk(texts), 21_000)
  assert.deepEqual([await heardAt(21_000), await heardAt(40_000), reads], [texts, texts, 2])
  noteTail('mid', { entries: [{ kind: 'tool', name: 'Bash', state: 'running' }] }, 41_000) // 끝부분에 사람의 말이 없으면 앞서 본 것을 그대로 둔다
  assert.deepEqual([await heardAt(41_000), reads], [texts, 2])
  texts = [...texts, '못 보고 지나간 말']
  assert.deepEqual([await heardAt(320_000), await heardAt(400_000), reads], [texts.slice(0, 2), texts, 3])
  assert.deepEqual((await linesAt(400_000)).map((item) => item.at), [null, 21_000, null]) // 놓쳤다가 찾은 말은 언제 들어왔는지 모른다
})
