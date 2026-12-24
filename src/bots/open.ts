import * as z from 'zod/mini'
import { ask } from '../orca/cli.ts'
import { botArg } from '../orca/reads.ts'
import { SHAPES } from '../orca/shapes.ts'
import type { Host } from '../plugin.ts'
import type { Bot, Opened } from '../types.ts'
import { messageOf } from '../util/run.ts'
import { linkTo, openLink } from './link.ts'

export const OPEN = z.object({ bot: z.string(), chat: z.nullish(z.string()), item: z.nullish(z.number()) })

/** 봇의 공간을 이 컴퓨터의 Orca 창에 연다. 고른 대화의 탭이 닫혀 있으면 먼저 되살린다. */
export const openChat = async (host: Host, { name, host: where }: Pick<Bot, 'name' | 'host'>, chat: string | null | undefined): Promise<Opened> => {
  const { worktrees } = await ask(['worktree', 'ps'], SHAPES.spaces, where)
  const home = worktrees.find((space) => space.botHome && space.bot === name)
  if (!home) throw new Error('봇의 공간이 없습니다')
  // --focus는 그 봇이 있는 컴퓨터의 화면을 바꾸므로, 다른 컴퓨터의 봇에는 쓰지 않는다.
  if (chat) await ask(['bot', 'chats', 'open', chat, botArg(name), ...(where ? [] : ['--focus'])], z.unknown(), where).catch((error: unknown) => console.error('대화 탭을 고르지 못했습니다:', messageOf(error)))
  await host.call('workspace.open', { workspaceId: home.worktreeId })
  return { opened: true }
}
/** 내 답을 기다리는 일을, 답할 수 있는 화면으로 연다. 번호가 없거나 링크를 열 수 없는 컴퓨터에서는 그 일이 나온 대화를 연다. */
export const openAsk = async (host: Host, bot: Pick<Bot, 'id' | 'name' | 'host'>, { item, chat }: { item: number | null | undefined; chat: string | null | undefined }, open = openLink): Promise<Opened> => {
  if (!item) return openChat(host, bot, chat)
  try {
    await open(linkTo(bot.id, item))
    return { opened: true }
  } catch (error) {
    console.error('답하는 화면을 열지 못해 대화를 엽니다:', messageOf(error))
    return openChat(host, bot, chat)
  }
}
