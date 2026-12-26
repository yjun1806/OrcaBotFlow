import type { ItemState } from '../src/types.ts'
import { t } from './words.ts'

// 할 일(Orca의 「항목」)의 상태. 이름과 모양, 색은 Orca에 나오는 것 그대로다.
const HALF = '<circle cx="12" cy="12" r="10"/><path fill="currentColor" stroke="none" d="'
const SHAPES: Readonly<Record<ItemState, string>> = {
  planned: '<circle cx="12" cy="12" r="9.6" stroke-dasharray="6 6.06"/>', working: `${HALF}M12 4.4a7.6 7.6 0 0 1 0 15.2z"/>`, waiting: `${HALF}M4.4 12a7.6 7.6 0 0 0 15.2 0z"/>`,
  needs_you: '<circle cx="12" cy="12" r="12" fill="currentColor" stroke="none"/>', done: '<circle cx="12" cy="12" r="10"/><path d="m8.5 12.2 2.4 2.4 4.6-4.8"/>'
}
/** 여럿을 함께 적을 때의 순서. 막대에서는 아래부터 이 순서로 쌓인다. */
export const ORDER: readonly ItemState[] = ['done', 'working', 'waiting', 'needs_you', 'planned']
export const stateDot = (state: ItemState): string => `<svg class="phase st-${state}" viewBox="0 0 24 24" aria-hidden="true">${SHAPES[state]}</svg>`
/** 모양과 이름을 함께 적는다. 모양이나 색만으로 알리지 않는다. */
export const stateMark = (state: ItemState): string => `<span class="status" data-key="state-${state}">${stateDot(state)}${t.states[state]}</span>`
