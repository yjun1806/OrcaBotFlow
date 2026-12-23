// 버전은 0.0.N으로만 쓰고, 바꿀 때마다 N을 1 올린다.
import { readFile, writeFile } from 'node:fs/promises'

const file = new URL('../orca-plugin.json', import.meta.url)
const text = await readFile(file, 'utf8')
const { version } = JSON.parse(text)
const last = /^0\.0\.(\d+)$/.exec(version)?.[1]
if (!last) throw new Error(`버전이 0.0.N 모양이 아닙니다: ${version}`)

const next = `0.0.${Number(last) + 1}`
await writeFile(file, text.replace(`"version": "${version}"`, `"version": "${next}"`))
console.log(`${version} → ${next}`)
