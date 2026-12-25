import type { GroupFlow } from '../src/types.ts'
import { stillRow } from './cards.ts'
import { icon } from './icons.ts'
import { blocked, moving, type Solo } from './layout.ts'
import type { State } from './state.ts'
import { stopRow, stopsOf } from './still.ts'
import { t } from './words.ts'

/** 그룹의 봇이 그룹 밖에 맡긴 일. 그룹의 카드와 섞이지 않게 제목을 따로 두고, 맡긴 일이 끝나면 통째로 사라진다. 한도에 걸려 멈춘 것도 여기에 적는다. */
export const outsidePart = ({ outside }: GroupFlow, cards: readonly Solo[], card: (item: Solo, order: number) => string, state: State, now: number): string => {
  const stops = stopsOf(outside, now), stopped = new Set(stops.map(({ bot }) => bot.id)), still = outside.filter(({ id }) => !stopped.has(id)).flatMap(({ id, work }) => work.filter((item) => !moving(item) && !blocked(item)).map((item) => stillRow(item, id, id, state, now)))
  const parts = [...cards.map(card), ...stops.map((stop) => stopRow(stop, state, now)), ...still]
  return parts.length ? `<section class="outside fade" data-key="outside"><h3 class="label">${icon('given')}${t.outside}</h3>${parts.join('')}</section>` : ''
}
