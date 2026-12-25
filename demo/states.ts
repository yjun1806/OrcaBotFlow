import type { BotFlow, Flow, Work } from '../src/types.ts'

// 처음 쓰거나 무언가 잘못됐을 때의 화면. 주소에 &state=idle처럼 붙인다.
export type Scene = 'idle' | 'old' | 'off' | 'busy' | 'stuck' | 'zero' | 'saved' | 'unsaved' | 'late' | 'down' | 'fail' | 'list'
const HOUR = 3_600_000
const each = (flow: Flow, show: (bot: BotFlow) => BotFlow): Flow => ({ ...flow, groups: flow.groups.map((group) => ({ ...group, bots: group.bots.map(show) })) })
/** 오래 걸리는 일. 시작한 때와 주고받은 때를 며칠 앞으로 옮긴다. */
const older = (work: Work, by: number): Work => ({ ...work, at: work.at && work.at - by, by: work.by && { ...work.by, at: work.by.at - by }, got: work.got.map((item) => ({ ...item, at: item.at - by / 2 })) })

export const sceneOf = (flow: Flow, scene: string | null): Flow => {
  if (scene === 'idle') return { ...flow, groups: flow.groups.map((group) => ({ ...group, told: [], handoffs: [], outside: [], bots: group.bots.map((bot) => ({ ...bot, asks: [], waits: [], held: 0, work: [] })) })) }
  if (scene === 'old') return { ...each(flow, (bot) => ({ ...bot, work: bot.work.map((work, i) => older(work, (i + 2) * 23 * HOUR)) })), groups: each(flow, (bot) => ({ ...bot, work: bot.work.map((work, i) => older(work, (i + 2) * 23 * HOUR)) })).groups.map((group) => ({ ...group, told: group.told.map((item) => ({ ...item, at: item.at - 47 * HOUR })) })) }
  if (scene === 'off') return { ...sceneOf(flow, 'idle'), off: [''] }
  if (scene === 'busy') return each(flow, (bot) => ({ ...bot, work: bot.work.map((work) => ({ ...work, agent: 'gemini', now: null, before: null, note: null, doing: { kind: 'busy', since: Date.now() - 200_000 } })) }))
  // 봇마다 첫 일은 사람의 승인을, 둘째 일은 맡긴 봇의 답을, 셋째 일은 뒤에서 돌린 명령을 기다린다.
  if (scene === 'stuck') return each(flow, (bot) => ({ ...bot, work: bot.work.map((work, i) => ({ ...work, doing: { kind: (['blocked', 'asks', 'background'] as const)[i % 3] ?? 'think', since: Date.now() - (i + 2) * 95_000 } })) }))
  return flow
}
const broken = (code: string) => Object.assign(new Error(code), { code })
/** 요청이나 저장이 실패하는 장면이면 던질 오류. */
export const failureOf = (scene: string | null, name: string): Error | null =>
  scene === 'saved' && name === 'get' ? broken('rate_limited') : scene === 'unsaved' && name === 'set' ? broken('action_failed') : scene === 'late' && name === 'flow.read' ? broken('timeout') : scene === 'down' && name !== 'get' && name !== 'set' ? broken('unavailable') : scene === 'fail' && name === 'flow.read' ? broken('action_failed') : scene === 'list' && name === 'bots.list' ? broken('timeout') : null
