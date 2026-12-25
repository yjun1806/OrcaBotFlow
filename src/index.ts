import * as z from 'zod/mini'
import { watchAsks } from './alert/watch.ts'
import { faceOf, facePart } from './bots/faces.ts'
import { OPEN, openAsk, openJob } from './bots/open.ts'
import { readRoster } from './bots/roster.ts'
import { keepTeams } from './flow/keep.ts'
import { pickedIn, readFlow } from './flow/read.ts'
import type { Orca } from './plugin.ts'
import type { Bot, FacePart, Flow, Opened } from './types.ts'
import { failing, once } from './util/run.ts'

const RECENT_MS = 120_000 // 이보다 오래된 것은 그사이 달라졌을 만하므로 먼저 보여 주지 않는다
const FACE = z.object({ id: z.string(), from: z._default(z.number().check(z.int(), z.gte(0)), 0) })
const roster = (maxAge?: number) => once('bots', () => readRoster(maxAge)).catch(failing('봇 목록 조회 실패'))
const CHOOSING_MS = 5_000 // 고르는 화면에는 방금 만든 봇도 곧 나와야 한다
const botOf = async (id: string): Promise<Bot | undefined> => (await roster()).bots.find((bot) => bot.id === id)

export default (orca: Orca): void => {
  const watch = watchAsks(orca)
  keepTeams(orca)
  let last: { key: string; flow: Flow } | null = null

  orca.panels.handle('bots.list', () => roster(CHOOSING_MS))
  orca.panels.handle('bots.face', async (input): Promise<FacePart> => {
    const { id, from } = FACE.parse(input), bot = await botOf(id)
    return bot ? once(`face ${id} ${from}`, () => facePart(id, from, () => faceOf(id, bot.host))).catch(failing('봇 얼굴 조회 실패')) : { image: null, emoji: null }
  })
  orca.panels.handle('chat.open', async (input): Promise<Opened> => {
    const { bot: id, chat, item, dispatch } = OPEN.parse(input), bot = await botOf(id)
    return bot ? once(`open ${id} ${dispatch ?? item ?? chat ?? ''}`, () => (dispatch ? openJob(bot, dispatch) : openAsk(orca.host, bot, { item, chat }))).catch(failing('봇 대화 열기 실패')) : { opened: false }
  })
  orca.panels.handle('flow.read', (input) => {
    const key = JSON.stringify(input)
    return once(`flow ${key}`, async () => {
      const flow = await readFlow(input)
      last = { key, flow }
      watch.seen(flow, pickedIn(input))
      return flow
    }).catch(failing('Orca 상태 조회 실패'))
  })
  // 패널을 다시 열면 새로 읽는 동안 조금 전에 본 것을 먼저 보여 준다.
  orca.panels.handle('flow.last', (input) => (last && last.key === JSON.stringify(input) && Date.now() - last.flow.at < RECENT_MS ? last.flow : null))
}
