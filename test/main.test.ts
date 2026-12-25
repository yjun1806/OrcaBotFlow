import test, { afterEach, beforeEach, mock } from 'node:test'
import assert from 'node:assert/strict'
import { open, storeOf } from './screen.ts'

// 저장소를 읽지 못하거나 저장이 늦을 때, 고른 봇이 사라지거나 실패가 감춰지지 않는지 본다.
beforeEach(() => { mock.method(console, 'error', () => {}) })
afterEach(() => { mock.restoreAll(); mock.timers.reset() })

test('저장한 그룹을 못 읽는 동안 다시 읽기를 여러 번 눌러도 읽는 차례는 하나뿐이다', async () => {
  const store = storeOf(null, { bad: true }), page = await open(store)
  for (const _ of Array(5)) await page.click('retry')
  const before = store.reads
  await page.go(60_000)
  assert.ok(store.reads - before <= 8, `1분에 ${store.reads - before}번`) // 8초마다 한 번
  page.hide(true)
  const hidden = store.reads
  await page.go(30_000)
  assert.equal(store.reads, hidden) // 숨어 있는 동안에는 읽지 않는다
})
test('늦게 끝난 읽기가 방금 고른 봇과 그룹 이름을 되돌리지 않는다', async () => {
  const store = storeOf(null, { bad: true }), page = await open(store)
  await page.go(100)
  store.bad = false
  await page.click('retry')
  store.slow = 2_000
  const id = /data-name="([^"]+)"/.exec(page.node('settings').html)?.[1] ?? ''
  await page.press({ pick: '1', of: id })
  await page.go(8_500)
  page.type(id, '새 이름')
  await page.press({ pick: '2', of: id })
  await page.go(3_000)
  assert.equal(page.picked(), 2)
  await page.click('done')
  assert.deepEqual(page.saved().map(({ name, bots }) => [name, bots]), [['새 이름', ['1', '2']]])
})
test('저장이 겹쳐도 차례로 하고, 마지막 저장이 실패했으면 안내가 남는다', async () => {
  const store = storeOf([{ id: 'g', name: '팀', bots: ['1', '2'] }]), page = await open(store)
  await page.click('gear')
  store.plan = [{ ms: 300, fails: false }, { ms: 10, fails: true }]
  await page.press({ pick: '1', of: 'g' })
  await page.press({ pick: '2', of: 'g' })
  await page.go(1_000)
  assert.deepEqual([page.picked(), page.node('notice').hidden], [0, false])
  await page.click('retry') // 「다시 저장」
  assert.deepEqual([page.node('notice').hidden, page.saved()[0]?.bots], [true, []])
})
