import * as z from 'zod/mini'
import { faceOf } from './bots/faces.ts'
import { OPEN, openChat } from './bots/open.ts'
import { readRoster } from './bots/roster.ts'
import { readFlow } from './flow/read.ts'
import type { Orca } from './plugin.ts'
import type { Bot, Face, Opened } from './types.ts'
import { failing, once } from './util/run.ts'

const FACE = z.object({ id: z.string() })
const roster = () => once('bots', readRoster)
const botOf = async (id: string): Promise<Bot | undefined> => (await roster()).bots.find((bot) => bot.id === id)

export default (orca: Orca): void => {
  orca.panels.handle('bots.list', () => roster().catch(failing('봇 목록 조회 실패')))
  orca.panels.handle('bots.face', async (input): Promise<Face> => {
    const { id } = FACE.parse(input), bot = await botOf(id)
    return bot ? once(`face ${id}`, () => faceOf(id, bot.host)).catch(failing('봇 얼굴 조회 실패')) : { image: null, emoji: null }
  })
  orca.panels.handle('chat.open', async (input): Promise<Opened> => {
    const { bot: id, chat } = OPEN.parse(input), bot = await botOf(id)
    return bot ? once(`open ${id} ${chat ?? ''}`, () => openChat(orca.host, bot, chat)).catch(failing('봇 대화 열기 실패')) : { opened: false }
  })
  orca.panels.handle('flow.read', (input) => once(`flow ${JSON.stringify(input)}`, () => readFlow(input)).catch(failing('Orca 상태 조회 실패')))
}
