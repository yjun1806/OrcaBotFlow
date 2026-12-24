// 버전은 0.0.N으로만 쓰고, main에 넣을 때마다 N을 1 올린다.
export const nextOf = (version: string): string => {
  const last = /^0\.0\.(\d+)$/.exec(version)?.[1]
  if (!last) throw new Error(`버전이 0.0.N 모양이 아닙니다: ${version}`)
  return `0.0.${Number(last) + 1}`
}
export const versionIn = (manifest: string): string => String((JSON.parse(manifest) as { version?: unknown }).version)
