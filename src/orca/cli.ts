import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import * as z from 'zod/mini'
import { codeOf } from '../util/run.ts'
import { CLI } from './app.ts'

const exec = promisify(execFile)

/** 실패한 명령이 남긴 오류의 종류. 답이 없어 끊은 것은 컴퓨터가 응답하지 않은 것으로 본다. */
const FAILED = z.object({ error: z.object({ code: z.string() }) })
const failed = (error: unknown): never => {
  const { stdout, killed } = z.object({ stdout: z.catch(z.string(), ''), killed: z.catch(z.boolean(), false) }).parse(error)
  const code = killed ? 'runtime_timeout' : FAILED.safeParse(jsonOf(stdout)).data?.error.code
  throw Object.assign(new Error(`orca 명령이 실패했습니다(${code ?? codeOf(error) ?? '까닭 모름'})`, { cause: error }), code ? { code } : {})
}
/** 깨진 글을 오류에 담지 않는다. 명령의 출력이 기록에 섞이지 않게 한다. */
const jsonOf = (text: string): unknown => { try { return JSON.parse(text) } catch { return null } }

export type Shape<T> = z.ZodMiniType<T>
/** Orca 명령 하나를 실행하고 모양을 확인한다. host는 연결된 컴퓨터의 이름이고, 비어 있으면 이 컴퓨터다. 컴퓨터를 고를 수 없는 명령에는 null을 준다. */
export const ask = async <T>(args: readonly string[], shape: Shape<T>, host: string | null = ''): Promise<T> => {
  const { stdout } = await exec(CLI, [...args, ...(host === null ? [] : ['--environment', host || 'local']), '--json'], { timeout: 9_000, maxBuffer: 16_777_216, windowsHide: true }).catch(failed)
  const { result } = z.object({ ok: z.literal(true), result: z.unknown() }).parse(jsonOf(stdout))
  return shape.parse(result)
}
