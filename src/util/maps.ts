/** 고친 사본을 돌려준다. 원래 것은 그대로 둔다. */
export const put = <K, V>(map: ReadonlyMap<K, V>, key: K, value: V): Map<K, V> => new Map([...map, [key, value]])
export const drop = <K, V>(map: ReadonlyMap<K, V>, key: K): Map<K, V> => new Map([...map].filter(([item]) => item !== key))
export const add = <T>(set: ReadonlySet<T>, item: T): Set<T> => new Set([...set, item])
export const without = <T>(set: ReadonlySet<T>, item: T): Set<T> => new Set([...set].filter((other) => other !== item))
