import test from 'node:test'
import assert from 'node:assert/strict'
import { ORDER, stateMark } from '../panel/states.ts'
import { LANGUAGES, speak } from '../panel/words.ts'

test('상태의 이름은 Orca에 나오는 말과 같고, 모양과 이름을 함께 적는다', () => {
  const [ko, en] = LANGUAGES, named = (states: Record<string, string>) => ORDER.map((state) => states[state])
  assert.deepEqual(named(ko.states), ['완료', '진행 중', '대기 중', '확인 필요', '예정'])
  assert.deepEqual(named(en.states), ['Done', 'In progress', 'Waiting', 'Needs you', 'Planned'])
  for (const state of ORDER) assert.match(stateMark(state), new RegExp(`<svg class="phase st-${state}".*</svg>${ko.states[state]}</span>`))
  assert.equal(new Set(ORDER.map((state) => stateMark(state).replace(/.*?viewBox/, '').replace(/<\/svg>.*/, ''))).size, ORDER.length) // 색을 못 봐도 모양으로 갈린다
  speak('en')
  try { assert.match(stateMark('needs_you'), /Needs you/) } finally { speak('ko') }
})
