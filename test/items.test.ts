import test from 'node:test'
import assert from 'node:assert/strict'
import * as z from 'zod/mini'
import type { Reader } from '../src/orca/reads.ts'
import { SHAPES } from '../src/orca/shapes.ts'
import type { Item } from '../src/types.ts'
import { itemsFor, itemsOf, linkItems, type Own } from '../src/work/items.ts'
import { readAside, readBots } from '../src/work/lists.ts'

const raw = (number: number, status: string, more = {}) => ({ uid: `u${number}`, number, title: `일 ${number}`, status, createdAt: number, updatedAt: number * 10, ...more })
const parsed = (...items: object[]) => itemsOf(SHAPES.items.parse({ items }).items)

test('설명의 첫 줄에 적은 윗일의 번호만 읽는다', () => {
  const under = (description: unknown) => parsed(raw(1, 'working', { description }))[0]?.under
  assert.deepEqual(['Parent: #001', 'parent:12\n자세한 설명', '\n  PARENT ： #7', 'Parent: #001번'].map(under), [1, 12, 7, 1])
  assert.deepEqual(['설명\nParent: #1', 'Parent: 장바구니', 'Parents: #1', '#1', null, undefined, 3].map(under), [null, null, null, null, null, null, null])
})
test('할 일은 상태에 맞는 때와 덧붙은 말을 갖고, 취소한 일과 모르는 상태는 빠진다', () => {
  const found = parsed(raw(1, 'done', { closedAt: 500, closeNote: '끝냈습니다' }), raw(2, 'waiting', { wait: { at: 300, text: '작업자(dispatch:ctx_74508d4e)의 결과' } }), raw(3, 'in_progress', { closeNote: '옛 말', links: [{ kind: 'dispatch', ref: 'ctx_1' }, { kind: 'pr', ref: 'x' }] }), raw(4, 'canceled'), raw(5, '새 상태'))
  assert.deepEqual(found.map(({ id, state, at, note, jobs }) => [id, state, at, note, jobs]), [['u1', 'done', 500, '끝냈습니다', []], ['u2', 'waiting', 300, '작업자의 결과', []], ['u3', 'working', 3, null, ['ctx_1']]])
})
test('다시 맡긴 작업은 처음 번호와 새 번호를 모두 갖고, 하는 중인 일은 마지막으로 맡긴 때부터 센다', () => {
  const links = [{ kind: 'dispatch', ref: 'ctx_1', startedAt: 40 }, { kind: 'dispatch', ref: 'ctx_2', latest: 'ctx_9', startedAt: 70 }, { kind: 'dispatch', ref: 'ctx_3', latest: 'ctx_3' }, { kind: 'automation', ref: 'x', latest: 'y', startedAt: 90 }]
  const [found, odd, asks] = parsed(raw(1, 'working', { links }), raw(2, 'working', { links: [{ kind: 'dispatch', ref: 'ctx_4', latest: 5, startedAt: '어제' }] }), raw(3, 'needs_you', { links }))
  assert.deepEqual([found?.jobs, found?.at], [['ctx_1', 'ctx_2', 'ctx_9', 'ctx_3'], 70])
  assert.deepEqual([odd?.jobs, odd?.at], [['ctx_4'], 2]) // 모양이 다른 칸은 그 칸만 버린다
  assert.equal(asks?.at, 30) // 묻는 일은 마지막으로 고친 때, 곧 물은 때다
})

test('할 일의 글에 든 비밀값과 주소는 가린다', () => {
  const secret = 'ghp_abcdefghijklmnopqrstuvwxyz0123456789 a@example.com', [found] = parsed(raw(1, 'done', { title: secret, doneMeans: secret, closeNote: secret }))
  assert.doesNotMatch(JSON.stringify(found), /ghp_|example/)
})

const own = (number: number, under: number | null = null, more: Partial<Own> = {}): Own => ({ id: `u${number}`, number, title: `일 ${number}`, state: 'working', under, jobs: [], chat: null, goal: null, note: null, at: number, made: number, ...more })
test('윗일은 번호로 잇고, 없는 번호와 돌고 도는 번호는 잇지 않는다', () => {
  const parents = (...bots: Own[][]) => Object.fromEntries(linkItems(bots.map((items, i) => ({ id: `b${i}`, items }))).map((item) => [item.id, item.parent]))
  assert.deepEqual(parents([own(1)], [own(2, 1), own(3, 2)], [own(4, 99)]), { u1: null, u2: 'u1', u3: 'u2', u4: null })
  assert.deepEqual(parents([own(1, 1), own(2, 3), own(3, 2), own(4, 2)]), { u1: null, u2: null, u3: null, u4: null })
})
test('그룹에는 나눠 맡은 업무 전체와 지금 하거나 기다리는 일만 보낸다', () => {
  const item = (id: string, bot: string, state: Item['state'], more: Partial<Item> = {}): Item => ({ id, bot, number: null, title: id, state, parent: null, jobs: [], chat: null, goal: null, note: null, at: 1, made: 1, ...more })
  const items = [
    item('윗일', '가', 'waiting'), item('끝난 몫', '밖', 'done', { parent: '윗일' }), item('예정된 몫', '밖', 'planned', { parent: '윗일' }),
    item('다 끝난 윗일', '가', 'done'), item('다 끝난 몫', '나', 'done', { parent: '다 끝난 윗일' }),
    item('예정', '가', 'planned'), item('끝남', '가', 'done'), item('대기', '나', 'waiting'), item('남의 대기', '밖', 'waiting'), item('밖에서 하는 일', '밖', 'working', { jobs: ['d1'] }), item('남의 일', '밖', 'working', { jobs: ['d2'] })
  ]
  assert.deepEqual(itemsFor(['가', '나'], items, [{ id: 'j1', kind: 'job', dispatch: 'd1' }]).map(({ id }) => id), ['윗일', '끝난 몫', '예정된 몫', '밖에서 하는 일', '대기'])
})

/** 봇마다 할 일을 가진 컴퓨터. 무엇을 물었는지 적어 둔다. */
const orca = (items: Record<string, ReturnType<typeof raw>[]>) => {
  const asked: string[] = [], read: Reader = async ({ method, params, shape }) => {
    if (method !== 'bots.items.list') return shape.parse({ items: [], chats: [] })
    const { botId, statuses, limit, cursor } = z.object({ botId: z.string(), statuses: z.array(z.string()), limit: z.number(), cursor: z._default(z.string(), '0') }).parse(params), mine = items[botId] ?? [], from = Number(cursor), found = mine.filter((item) => statuses.includes(item.status))
    asked.push(`${botId} ${statuses.join('+')}`)
    return shape.parse({ items: found.slice(from, from + limit), ...(found.length > from + limit ? { nextCursor: String(from + limit) } : {}), counts: Object.fromEntries([...Map.groupBy(mine, (item) => item.status)].map(([status, list]) => [status, list.length])) })
  }
  return { asked, read }
}
/** 물은 것마다 다르게 답하게 한다. 실패하게 하려면 null을 돌려준다. */
const faulty = (read: Reader, answer: (statuses: readonly string[]) => 'fail' | 'ok'): Reader => async (request, host) => {
  const { statuses } = z.object({ statuses: z._default(z.array(z.string()), []) }).parse(request.params)
  if (answer(statuses) === 'fail') throw new Error('끊김')
  return read(request, host)
}
const who = (host: string, ...ids: string[]) => ids.map((id) => ({ id: `${host}-${id}`, name: id, host }))
test('윗일을 적지 않은 컴퓨터에서는 끝난 일을 읽지 않고, 고르지 않은 봇의 할 일도 읽지 않는다', async () => {
  const { asked, read } = orca({ '평소-가': [raw(1, 'working'), raw(2, 'done')] })
  const [bot] = await readBots('평소', who('평소', '가'), null, read)
  assert.deepEqual([bot?.items.map(({ id }) => id), await readAside('평소', who('평소', '나'), read)], [['u1'], []])
  assert.deepEqual(asked.filter((line) => line.includes('done') || line.includes('나')), [])
})
test('윗일을 처음 보면 함께 읽은 봇의 끝난 일까지 곧바로 마저 읽는다', async () => {
  const { asked, read } = orca({ '묶음-가': [raw(1, 'waiting')], '묶음-나': [raw(2, 'done', { description: 'Parent: #1' }), raw(3, 'planned', { description: 'Parent: #1' })], '묶음-밖': [raw(4, 'done', { description: 'Parent: #1' })] })
  const found = await readBots('묶음', who('묶음', '가', '나'), null, read)
  assert.deepEqual(found.map(({ items }) => items.map(({ id }) => id).sort()), [['u1'], ['u2', 'u3']])
  const [aside] = await readAside('묶음', who('묶음', '밖'), read)
  assert.deepEqual(aside?.items.map(({ id }) => id), ['u4'])
  asked.length = 0
  await readAside('묶음', who('묶음', '밖'), read)
  assert.deepEqual(asked, [])
})

const many = (from: number, count: number, status: string, more = {}) => Array.from({ length: count }, (_, i) => raw(from + i, status, more))
test('할 일이 아주 많아도 기다리는 일과 나에게 묻는 일은 밀려나지 않는다', async () => {
  const { read } = orca({ '많음-가': [...many(100, 100, 'planned'), raw(1, 'waiting', { wait: { at: 1, text: '검토를 기다림' } })], '많음-나': [...many(300, 100, 'working'), raw(2, 'needs_you', { question: { text: '어느 쪽으로 할까요?' } })] })
  const [first, second] = await readBots('많음', who('많음', '가', '나'), null, read)
  assert.deepEqual([first?.waits.length, first?.held, second?.asks.length], [1, 1, 1])
})
test('끝난 일이 많이 쌓여도 나눠 맡은 업무의 끝난 몫은 남는다', async () => {
  const part = { description: 'Parent: #1' }, { read } = orca({ '쌓임-가': [raw(1, 'waiting'), raw(2, 'working', part), ...many(100, 240, 'done'), ...many(3, 2, 'done', part)] })
  const [bot] = await readBots('쌓임', who('쌓임', '가'), null, read)
  assert.deepEqual(bot?.items.filter((item) => item.under === 1).map(({ id }) => id).sort(), ['u2', 'u3', 'u4'])
})
test('일부를 읽지 못해도 앞서 읽은 할 일을 버리지 않는다', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1_000_000 })
  const part = { description: 'Parent: #1' }, { read } = orca({ '끊김-가': [raw(1, 'waiting'), raw(2, 'working', part), raw(3, 'done', part)] }), team = who('끊김', '가')
  const seen = async (reader: Reader) => { t.mock.timers.tick(120_000); return (await readBots('끊김', team, null, reader))[0]?.items.map(({ id }) => id).sort() }
  assert.deepEqual(await seen(read), ['u1', 'u2', 'u3'])
  for (const lost of ['done', 'working', 'waiting']) assert.deepEqual(await seen(faulty(read, (statuses) => (statuses.includes(lost) ? 'fail' : 'ok'))), ['u1', 'u2', 'u3'], lost)
})
test('기다리는 일에 윗일을 나중에 적어도 알아챈다', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1_000_000 })
  const team = who('나중', '가'), before = orca({ '나중-가': [raw(1, 'working'), raw(2, 'waiting')] }), after = orca({ '나중-가': [raw(1, 'working'), raw(2, 'waiting', { description: 'Parent: #1' }), raw(3, 'done', { description: 'Parent: #1' })] })
  await readBots('나중', team, null, before.read)
  t.mock.timers.tick(120_000)
  const [bot] = await readBots('나중', team, null, after.read)
  assert.deepEqual(bot?.items.map(({ id }) => id).sort(), ['u1', 'u2', 'u3'])
})
test('두 봇에게서 읽힌 할 일은 한 번만 쓰고, 번호가 겹치면 잇지 않는다', () => {
  assert.deepEqual(linkItems([{ id: '가', items: [own(1)] }, { id: '나', items: [own(1), own(2, 1)] }]).map(({ id, bot, parent }) => [id, bot, parent]), [['u1', '가', null], ['u2', '나', 'u1']])
  assert.deepEqual(linkItems([{ id: '가', items: [own(1), { ...own(1), id: '다른 할 일' }, own(2, 1)] }]).map(({ parent }) => parent), [null, null, null])
})
test('윗일을 적지 않은 컴퓨터에서도 기다리는 일을 스무 건 넘게 읽어, 오래 기다린 일의 작업도 그 일에 이어진다', async () => {
  const { read } = orca({ '오래-가': Array.from({ length: 60 }, (_, i) => raw(i + 1, 'waiting')) })
  assert.equal((await readBots('오래', who('오래', '가'), null, read))[0]?.items.length, 60)
})
