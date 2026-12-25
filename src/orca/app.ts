import { existsSync, realpathSync } from 'node:fs'
import { delimiter, dirname, join } from 'node:path'

// 설치된 Orca를 찾는다. 작업자는 Orca 안에 든 프로그램으로 실행되므로, 그 자리에서 위로 올라가면 운영체제와 설치 위치에 상관없이 찾을 수 있다.
const OUT = join('app.asar.unpacked', 'out')
const MARK = join(OUT, 'cli', 'index.js')
const COMMANDS: Partial<Record<NodeJS.Platform, readonly string[]>> = { win32: ['orca.exe'], linux: ['orca-ide', 'orca'] }
const MAC = '/Applications/Orca.app/Contents/Resources'

type Exists = (path: string) => boolean
const above = (path: string): string[] => { const up = dirname(path); return up === path ? [path] : [path, ...above(up)] }

/** 자원 폴더. start에서 위로 올라가며, 폴더 자신과 그 안의 resources를 본다. marks 가운데 하나라도 있으면 그 폴더다. */
export const resourcesFrom = (starts: readonly (string | undefined)[], exists: Exists = existsSync, marks: readonly string[] = [MARK]): string | null =>
  starts.filter((start) => start !== undefined).flatMap(above).flatMap((folder) => [folder, join(folder, 'resources'), join(folder, 'Resources')]).find((folder) => marks.some((mark) => exists(join(folder, mark)))) ?? null

/** orca 명령. 설치본 안에 없으면 PATH에 있는 것을 쓴다. */
export const commandIn = (resources: string | null, platform: NodeJS.Platform = process.platform, exists: Exists = existsSync): string => {
  const names = COMMANDS[platform] ?? ['orca']
  return (resources && names.map((name) => join(resources, 'bin', name)).find(exists)) || names[0] || 'orca'
}

const LINKS: typeof COMMANDS = { ...COMMANDS, win32: ['orca.cmd', 'orca.exe'] } // Windows의 PATH에는 orca.cmd가 놓인다
/** PATH에 있는 orca 명령의 실제 자리 모두. 앱을 기본 위치가 아닌 곳에 설치했어도 명령이 등록돼 있으면 거기에서 앱을 찾는다. 이름만 같은 다른 프로그램이 앞에 있을 수 있어 하나에서 멈추지 않는다. */
export const linkedIn = (paths: string, platform: NodeJS.Platform = process.platform, exists: Exists = existsSync, real: (path: string) => string = realpathSync): string[] =>
  paths.split(delimiter).filter(Boolean).flatMap((folder) => (LINKS[platform] ?? ['orca']).map((name) => join(folder, name))).filter(exists).flatMap((path) => { try { return [real(path)] } catch { return [] } })

const electron = (process as NodeJS.Process & { resourcesPath?: string }).resourcesPath
const STARTS = [process.env.ORCA_APP_RESOURCES_PATH, electron, process.execPath, MAC, ...linkedIn(process.env.PATH ?? '')], RESOURCES = resourcesFrom(STARTS)
export const CLI = commandIn(RESOURCES ?? resourcesFrom(STARTS, existsSync, [join('bin', COMMANDS[process.platform]?.[0] ?? 'orca')])) // Orca의 안쪽 구조가 바뀌어 모듈은 못 찾아도 명령은 그대로일 수 있다. Linux의 /usr/bin/orca는 화면 낭독기라 찾지 않는다
/** 맥에 설치된 Orca 앱 자체의 자리. */
export const bundleOf = (resources: string | null): string | null => resources?.match(/^(.+\.app)\/Contents\/Resources$/)?.[1] ?? null
export const BUNDLE = bundleOf(RESOURCES)
/** 설치된 Orca의 프로그램 폴더. */
export const app = (): string => {
  if (!RESOURCES) throw new Error('설치된 Orca를 찾지 못했습니다')
  return join(RESOURCES, OUT)
}
