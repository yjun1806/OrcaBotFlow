import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import * as z from 'zod/mini'
import { CLI } from './app.ts'

const exec = promisify(execFile)

export type Shape<T> = z.ZodMiniType<T>
/** Orca 명령 하나를 실행하고 모양을 확인한다. host는 연결된 컴퓨터의 이름이고, 비어 있으면 이 컴퓨터다. */
export const ask = async <T>(args: readonly string[], shape: Shape<T>, host = ''): Promise<T> => {
  const { stdout } = await exec(CLI, [...args, '--environment', host || 'local', '--json'], { timeout: 9_000, maxBuffer: 16_777_216, windowsHide: true })
  const { result } = z.object({ ok: z.literal(true), result: z.unknown() }).parse(JSON.parse(stdout))
  return shape.parse(result)
}
