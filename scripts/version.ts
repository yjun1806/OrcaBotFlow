/** 바로 다음 버전. main에 넣을 때마다 끝자리를 1 올리고, 큰 기능을 더할 때만 가운뎃자리를 1 올린다. */
export const nextOf = (version: string, step: 'patch' | 'minor' = 'patch'): string => {
  const [, major = '', minor = '', patch = ''] = /^(\d+)\.(\d+)\.(\d+)$/.exec(version) ?? []
  if (!patch) throw new Error(`버전이 0.1.2 같은 모양이 아닙니다: ${version}`)
  return step === 'minor' ? `${major}.${Number(minor) + 1}.0` : `${major}.${minor}.${Number(patch) + 1}`
}
export const versionIn = (manifest: string): string => String((JSON.parse(manifest) as { version?: unknown }).version)
