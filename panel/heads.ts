import { avatar, nameOf } from './bots.ts'
import { isFresh } from './fresh.ts'
import { plus } from './fold.ts'
import { icon } from './icons.ts'
import { type Layout, MORE, widthOf } from './layout.ts'
import { botKey } from './related.ts'
import type { State } from './state.ts'
import { esc } from './text.ts'
import { tone } from './tones.ts'
import { t } from './words.ts'

const EDGE = 8 // 이름표의 안쪽 여백
/** 이름표가 화면 밖으로 나가지 않게 안쪽으로 미는 거리. 화면보다 긴 이름은 panel.css가 줄여 적는다. */
const shiftOf = (name: string, x: number, width: number) => { const half = Math.min(widthOf(name) / 2 + EDGE, width / 2); return Math.round(Math.max(half - EDGE, Math.min(x, width + EDGE - half)) - x) }
/** 그래프의 머리. 얼굴에 손을 대면 이름과 그 봇의 길이 켜지고, 누르면 그 봇의 일만 남는다. 방금 일을 시작한 봇은 한 번 뛰어오른다. 얼굴을 감싸는 테두리(frames)은 wires.ts가 그린다. 사용 한도에 걸려 멈춘 봇(limits)은 얼굴에 표시가 붙고, 언제 풀리는지는 이름표에 나온다. */
export const heads = (group: string, layout: Layout, limits: ReadonlyMap<string, string>, state: State, now: number): string => { const { lanes, col, face, width, folded } = layout; return lanes.length ? `<div class="heads" data-key="heads" style="--size:${face}px"><div class="frames" aria-hidden="true" data-key="frames" data-keep></div>${lanes.map(({ id, bots, x, jobs }) => {
  if (id === MORE) return `<button class="head" data-key="head-${MORE}" data-head="${MORE}" data-more="${esc(group)}" aria-expanded="${state.more.includes(group)}" aria-label="${esc(t.moreBots(folded.length || bots.length))}" title="${esc(bots.map(nameOf).join(', '))}" style="left:${x}px;width:${col}px;--tone:${tone(id)}"><b class="avatar plus">${plus(layout)}</b></button>`
  const limit = limits.get(id), name = limit ? `${nameOf(id)} · ${limit}` : nameOf(id), key = esc(botKey(id)), hop = jobs.some((work) => isFresh(work, state.sights, now))
  return `<button class="head ${hop ? 'hop' : ''}" data-key="head-${esc(id)}" data-head="${esc(id)}" data-open="${key}" data-pass="${key}" aria-pressed="${state.open === botKey(id)}" aria-label="${esc(limit ? `${t.only(nameOf(id))}, ${limit}` : t.only(nameOf(id)))}" style="left:${x}px;width:${col}px;--tone:${jobs.length ? tone(id) : 'var(--pass)'};--shift:${shiftOf(name, x, width)}px">${avatar(id)}${limit ? `<i class="limit pop" data-key="limit">${icon('gauge')}</i>` : ''}<span class="plate" dir="auto">${esc(name)}</span></button>`
}).join('')}</div>` : '' }
