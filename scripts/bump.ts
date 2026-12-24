// 버전의 N을 1 올린다.
import { readFile, writeFile } from 'node:fs/promises'
import { nextOf, versionIn } from './version.ts'

const file = new URL('../orca-plugin.json', import.meta.url)
const text = await readFile(file, 'utf8'), version = versionIn(text), next = nextOf(version)
await writeFile(file, text.replace(`"version": "${version}"`, `"version": "${next}"`))
console.log(`${version} → ${next}`)
