import { avatar, nameOf, tone } from './bots.ts'
import { isFresh } from './fresh.ts'
import { type Layout, widthOf } from './layout.ts'
import { botKey } from './related.ts'
import type { State } from './state.ts'
import { esc } from './text.ts'
import { t } from './words.ts'

const EDGE = 8 // 이름표의 안쪽 여백
/** 이름표가 화면 밖으로 나가지 않게 안쪽으로 미는 거리. */
const shiftOf = (name: string, x: number, width: number) => { const half = widthOf(name) / 2 + EDGE; return Math.round(Math.max(half - EDGE, Math.min(x, width + EDGE - half)) - x) }
/** 그래프의 머리. 얼굴에 손을 대면 이름과 그 봇의 길이 켜지고, 누르면 그 봇의 일만 남는다. 방금 일을 시작한 봇은 한 번 뛰어오른다. 모든 이름이 한 줄에 들어가면 이름도 늘 적는다. */
export const heads = ({ lanes, named, col, width }: Layout, state: State, now: number): string => (lanes.length ? `<div class="heads ${named ? 'named' : ''}" data-key="heads" style="--col:${col}px">${lanes.map(({ id, x, jobs }) => {
  const name = esc(nameOf(id)), key = esc(botKey(id)), hop = jobs.some((work) => isFresh(work, state.sights, now))
  return `<button class="head ${hop ? 'hop' : ''}" data-key="head-${esc(id)}" data-head="${esc(id)}" data-open="${key}" data-pass="${key}" aria-pressed="${state.open === botKey(id)}" aria-label="${esc(t.only(nameOf(id)))}" style="left:${x}px;width:${col}px;--tone:${jobs.length ? tone(id) : 'var(--pass)'};--shift:${shiftOf(nameOf(id), x, width)}px">${avatar(id, { size: col < 22 ? 'tiny' : '' })}${named ? `<b>${name}</b>` : `<span class="plate">${name}</span>`}</button>`
}).join('')}</div>` : '')
