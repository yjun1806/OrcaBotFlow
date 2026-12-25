/** 고친 사본을 돌려준다. 원래 것은 그대로 둔다. */
export const put = <K, V>(map: ReadonlyMap<K, V>, key: K, value: V): Map<K, V> => new Map([...map, [key, value]])
export const drop = <K, V>(map: ReadonlyMap<K, V>, key: K): Map<K, V> => new Map([...map].filter(([item]) => item !== key))
export const add = <T>(set: ReadonlySet<T>, item: T): Set<T> => new Set([...set, item])
export const without = <T>(set: ReadonlySet<T>, item: T): Set<T> => new Set([...set].filter((other) => other !== item))
/** keep에 맞는 것만 남긴다. */
export const only = <K, V>(map: ReadonlyMap<K, V>, keep: (value: V) => boolean): Map<K, V> => new Map([...map].filter(([, value]) => keep(value)))
/** 뒤에서 size개만 남긴다. 다시 넣은 것은 뒤로 간다. */
export const tail = <K, V>(map: ReadonlyMap<K, V>, size: number): Map<K, V> => new Map([...map].slice(-size))
