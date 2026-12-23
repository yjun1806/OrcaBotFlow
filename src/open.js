import * as z from 'zod/mini'
import { ask } from './cli.js'
import { SHAPES } from './orca.js'

export const OPEN = z.object({ bot: z.string(), chat: z.nullish(z.string()) })

/** 봇의 공간을 이 컴퓨터의 Orca 창에 연다. 고른 대화의 탭이 닫혀 있으면 먼저 되살린다. */
export const openChat = async (host, { name, host: where }, chat) => {
  const { worktrees } = await ask(['worktree', 'ps'], SHAPES.spaces, where)
  const home = worktrees.find((space) => space.botHome && space.bot === name)
  if (!home) throw new Error('봇의 공간이 없습니다')
  // --focus는 그 봇이 있는 컴퓨터의 화면을 바꾸므로, 다른 컴퓨터의 봇에는 쓰지 않는다.
  if (chat) await ask(['bot', 'chats', 'open', chat, '--bot', name, ...(where ? [] : ['--focus'])], z.unknown(), where).catch((error) => console.error('대화 탭을 고르지 못했습니다:', error?.message))
  await host.call('workspace.open', { workspaceId: home.worktreeId })
  return { opened: true }
}
