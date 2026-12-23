import test from 'node:test'
import assert from 'node:assert/strict'
import { assignTones } from '../panel/bots.js'
import { chosen, openTo, put, remove, restore, titleOf, toggle, toggleAll } from '../panel/groups.js'
import { layoutOf } from '../panel/layout.js'

const groups = [{ id: 'a', name: '팀', bots: ['1', '2'] }, { id: 'b', name: '', bots: ['3'] }], bots = ['1', '2', '3', '4'].map((id) => ({ id }))

test('봇 하나는 그룹 하나에만 들어간다', () => {
  assert.deepEqual(put(groups, 'b', ['1']).map((group) => group.bots), [['2'], ['3', '1']])
  assert.deepEqual(openTo(groups, 'b', bots).map((bot) => bot.id), ['3', '4'])
  assert.deepEqual(toggle(groups, 'a', '2')[0].bots, ['1'])
})
test('모두 고르기는 남은 것을 넣고, 다 골랐으면 모두 뺀다', () => {
  const all = toggleAll(groups, 'a', ['1', '2', '4'])
  assert.deepEqual([all[0].bots, toggleAll(all, 'a', ['1', '2', '4'])[0].bots], [['1', '2', '4'], []])
})
test('빈 그룹은 보이지 않고, 마지막 그룹을 지우면 빈 그룹이 하나 남는다', () => {
  assert.deepEqual(chosen([...groups, { id: 'c', name: '', bots: [] }]).map((group) => group.id), ['a', 'b'])
  assert.deepEqual(remove([groups[0]], 'a').map((group) => group.bots), [[]])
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
test('그룹 안에서 주고받은 적이 없는 봇은 그래프에 줄이 없고 카드만 나온다', () => {
  const work = (id) => ({ id, at: null, doing: { kind: 'think' }, got: [], by: null }), id = (name) => name
  const alone = layoutOf({ handoffs: [], bots: [{ id: '1', work: [work('x')] }, { id: '2', work: [] }] }, 400, id)
  assert.deepEqual([alone.lanes, alone.events, alone.alone.map((lane) => lane.id), alone.text], [[], [], ['1'], 32])
  const mixed = layoutOf({ handoffs: [{ id: 'm', from: '2', to: '3', at: 1 }], bots: [{ id: '1', work: [work('x')] }, { id: '2', work: [] }, { id: '3', work: [work('y')] }] }, 400, id)
  assert.deepEqual([mixed.lanes.map((lane) => lane.id), mixed.alone.map((lane) => lane.id), mixed.text], [['2', '3'], ['1'], 68])
})
test('그룹 밖의 봇이 시킨 일은 화살표 없이 시작점만 남고, 줄은 고른 순서대로 놓인다', () => {
  const work = (id, from) => ({ id, at: 5, doing: { kind: 'think' }, got: [], by: from && { id: `m${id}`, from } })
  const { events, lanes } = layoutOf({ handoffs: [], bots: [{ id: '2', work: [work('x', '9')] }, { id: '1', work: [work('y', '2')] }, { id: '3', work: [] }] }, 400, (id) => id)
  assert.deepEqual([events.map((event) => event.pass?.from ?? null), lanes.map((lane) => lane.id)], [[null, '2'], ['2', '1']])
})
test('같은 분에 같은 봇이 시킨 일은 지난 일 한 줄에 모이고, 분이나 시킨 봇이 다르면 따로 놓인다', () => {
  const work = (id, at, from) => ({ id, at, doing: { kind: 'think' }, got: [], by: { id: `m${id}`, from } })
  const { rows, rowOf } = layoutOf({ handoffs: [], bots: [{ id: '1', work: [] }, { id: '2', work: [work('a', 60_000, '1'), work('d', 150_000, '1')] }, { id: '3', work: [work('b', 90_000, '1'), work('c', 90_000, '2')] }] }, 400, (id) => id)
  assert.deepEqual(rows.map((row) => row.events.map((event) => event.id)), [['a', 'b'], ['c'], ['d']])
  assert.deepEqual(['a', 'b', 'c', 'd'].map((id) => rowOf.get(id)), ['a', 'a', 'c', 'd'])
})
