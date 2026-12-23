import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { promisify } from 'node:util'
import * as z from 'zod/mini'

const exec = promisify(execFile)
// 앱에서 띄운 작업자는 PATH가 짧을 수 있어 앱 안의 명령을 먼저 찾는다.
export const CLI = [process.resourcesPath && join(process.resourcesPath, 'bin', 'orca'), '/usr/local/bin/orca', '/Applications/Orca.app/Contents/Resources/bin/orca'].find((path) => path && existsSync(path)) ?? 'orca'

/** Orca 명령 하나를 실행하고 모양을 확인한다. host는 연결된 컴퓨터의 이름이고, 비어 있으면 이 컴퓨터다. */
export const ask = async (args, shape, host = '') => {
  const { stdout } = await exec(CLI, [...args, '--environment', host || 'local', '--json'], { timeout: 9_000, maxBuffer: 16_777_216 })
  return z.object({ ok: z.literal(true), result: shape }).parse(JSON.parse(stdout)).result
}
