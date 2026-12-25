import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { BUNDLE } from '../orca/app.ts'

const exec = promisify(execFile)
const ID = /^[\w-]{1,128}$/

/** 봇의 할 일 하나를 여는 Orca 링크. Orca가 연결된 모든 컴퓨터에서 그 봇을 찾아, 답할 수 있는 화면을 이 컴퓨터의 창에 연다. */
export const linkTo = (bot: string, item: number): string => {
  if (!ID.test(bot) || !Number.isSafeInteger(item) || item < 1) throw new Error('링크로 열 수 없는 할 일입니다')
  return `orca://bot/${bot}?botItem=${item}`
}
/** 링크를 여는 명령. 맥에서는 이 플러그인을 실행한 Orca를 짚어, 함께 설치된 다른 Orca가 열리지 않게 한다. Linux의 Orca는 플러그인에 화면이 어디인지(DISPLAY) 넘기지 않는다. 그때 xdg-open은 아무것도 열지 못하고도 성공으로 끝날 수 있어 쓰지 않는다. */
export const openerOf = (link: string, platform: NodeJS.Platform = process.platform, bundle: string | null = BUNDLE, screen = !!(process.env.DISPLAY || process.env.WAYLAND_DISPLAY)): readonly [string, readonly string[]] | null =>
  platform === 'darwin' ? ['/usr/bin/open', [...(bundle ? ['-a', bundle] : []), link]] : platform === 'win32' ? ['rundll32.exe', ['url.dll,FileProtocolHandler', link]] : screen ? ['xdg-open', [link]] : null

export const openLink = async (link: string, opener = openerOf(link)): Promise<void> => {
  if (!opener) throw new Error('이 컴퓨터에서는 플러그인이 링크를 열 수 없습니다')
  const [command, args] = opener
  await exec(command, [...args], { timeout: 9_000, windowsHide: true })
}
