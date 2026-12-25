import * as z from 'zod/mini'
import { ask } from '../orca/cli.ts'
import { showPlace } from '../orca/place.ts'
import { botArg } from '../orca/reads.ts'
import { SHAPES } from '../orca/shapes.ts'
import type { Host } from '../plugin.ts'
import type { Bot, Opened } from '../types.ts'
import { messageOf } from '../util/run.ts'
import { workerOf } from '../work/workers.ts'
import { linkTo, openLink } from './link.ts'

export const OPEN = z.object({ bot: z.string(), chat: z.nullish(z.string()), item: z.nullish(z.number()), dispatch: z.nullish(z.string()) })

/** 대화의 탭을 보인다. 못 보이면 이유를 남기고 false를 돌려준다. */
const shown = (key: string, where: string, show: typeof showPlace): Promise<boolean> => show(key, where).catch((error: unknown) => { console.error('대화의 탭을 보이지 못했습니다:', messageOf(error)); return false })

/** 봇의 대화를 이 컴퓨터의 Orca 창에 연다. 고른 대화의 탭이 닫혀 있으면 되살리고, 고른 것이 없거나 보일 수 없으면 봇의 공간을 연다. */
export const openChat = async (host: Host, { name, host: where }: Pick<Bot, 'name' | 'host'>, chat: string | null | undefined, show = showPlace): Promise<Opened> => {
  // --focus는 그 봇이 있는 컴퓨터의 화면을 바꾼다. 그래서 다른 컴퓨터의 대화는 이 컴퓨터의 창에 탭을 따로 보인다.
  const away = !!chat && !!where
  if (away && await shown(chat, where, show)) return { opened: true }
  const { worktrees } = await ask(['worktree', 'ps'], SHAPES.spaces, where)
  const home = worktrees.find((space) => space.botHome && space.bot === name)
  if (!home) throw new Error('봇의 공간이 없습니다')
  if (chat) await ask(['bot', 'chats', 'open', chat, botArg(name), ...(where ? [] : ['--focus'])], z.unknown(), where).catch((error: unknown) => console.error('대화 탭을 고르지 못했습니다:', messageOf(error)))
  if (!away || !await shown(chat, where, show)) await host.call('workspace.open', { workspaceId: home.worktreeId })
  return { opened: true }
}
/** 봇이 맡긴 작업을 하는 에이전트의 대화를 연다. 그 작업은 봇의 공간이 아닌 곳에서 돌기도 하므로, 못 찾으면 다른 것을 대신 열지 않는다. */
export const openJob = async ({ host: where }: Pick<Bot, 'host'>, dispatch: string, show = showPlace, find: (dispatch: string, host: string) => Promise<string | null> = workerOf): Promise<Opened> => {
  const key = await find(dispatch, where)
  return { opened: !!key && await shown(key, where, show) }
}
/** 내 답을 기다리는 일을, 답할 수 있는 화면으로 연다. 번호가 없거나 링크를 열 수 없는 컴퓨터에서는 그 일이 나온 대화를 연다. */
export const openAsk = async (host: Host, bot: Pick<Bot, 'id' | 'name' | 'host'>, { item, chat }: { item: number | null | undefined; chat: string | null | undefined }, open = openLink, talk: (host: Host, bot: Pick<Bot, 'name' | 'host'>, chat: string | null | undefined) => Promise<Opened> = openChat): Promise<Opened> => {
  if (!item) return talk(host, bot, chat)
  try {
    await open(linkTo(bot.id, item))
    return { opened: true }
  } catch (error) {
    console.error('답하는 화면을 열지 못해 대화를 엽니다:', messageOf(error))
    return talk(host, bot, chat)
  }
}
