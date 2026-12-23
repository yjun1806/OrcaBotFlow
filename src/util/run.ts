import { drop, put } from './maps.ts'

/** 한 번에 size개까지만 함께 실행하고, 하나가 끝나면 바로 다음을 시작한다. */
export const pool = async <T, R>(items: readonly T[], size: number, work: (item: T) => Promise<R>): Promise<R[]> => {
  const queue = items.entries(), done: [number, R][] = []
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => { for (const [i, item] of queue) done.push([i, await work(item)]) }))
  return done.sort(([a], [b]) => a - b).map(([, value]) => value)
}

let running: ReadonlyMap<string, Promise<unknown>> = new Map()
/** 같은 것을 동시에 두 번 하지 않는다. */
export const once = <T>(key: string, run: () => Promise<T>): Promise<T> => {
  const old = running.get(key)
  if (old) return old as Promise<T>
  const now = run().finally(() => { running = drop(running, key) })
  running = put(running, key, now)
  return now
}

export const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error))
export const codeOf = (error: unknown): unknown => (typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined)
/** 자세한 까닭은 기록에만 남기고, 화면에는 무엇이 실패했는지만 알린다. */
export const failing = (label: string) => (error: unknown): never => { console.error(label, messageOf(error)); throw new Error(label) }
