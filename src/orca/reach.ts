import { drop, put, without, add } from '../util/maps.ts'
import { codeOf } from '../util/run.ts'

const AWAY = new Set<unknown>(['remote_runtime_unavailable', 'remote_runtime_busy', 'runtime_unavailable', 'runtime_timeout'])
/** 컴퓨터가 꺼졌거나 바쁜 것인지. 요청 하나만 안 되는 것과 나눠야, 멀쩡한 컴퓨터가 꺼진 것으로 보이지 않는다. */
export const isAway = (error: unknown): boolean => AWAY.has(codeOf(error))

// 꺼진 컴퓨터 하나를 기다리느라 다른 컴퓨터의 봇까지 멈춰 보이지 않게 한다.
const HOLD_MS = 60_000 // 돌아왔는지 아무도 확인하지 않아도 이만큼 지나면 다시 묻는다
let down: ReadonlyMap<string, number> = new Map() // 컴퓨터와, 꺼진 것을 마지막으로 확인한 때
let trying: ReadonlySet<string> = new Set()
const mark = (host: string) => { down = put(down, host, Date.now()) }

/** 꺼진 것으로 확인한 지 얼마 안 된 컴퓨터인지. 줄을 서 있던 요청이 저마다 제한 시간까지 기다리지 않게 한다. */
export const isDown = (host: string, now = Date.now()): boolean => now - (down.get(host) ?? -Infinity) < HOLD_MS
export const downError = (): Error => Object.assign(new Error('연결되지 않은 컴퓨터입니다'), { code: 'remote_runtime_unavailable' })

/** 한 컴퓨터를 읽는다. 한 번 실패하면 다음부터는 기다리지 않고 바로 실패로 알리며, 뒤에서 응답을 확인해 돌아오면 다시 읽는다. */
export const reach = async <T>(host: string, run: () => Promise<T>, knock: () => Promise<unknown>): Promise<T> => {
  if (host && down.has(host)) {
    if (!trying.has(host)) {
      trying = add(trying, host)
      knock().then(() => { down = drop(down, host) }, () => mark(host)).finally(() => { trying = without(trying, host) })
    }
    throw downError()
  }
  try {
    return await run()
  } catch (error) {
    if (host && isAway(error)) mark(host)
    throw error
  }
}
