// 버전을 한 단계 올린다. 큰 기능을 더할 때는 bun run bump minor로 가운뎃자리를 올린다.
import { readFile, writeFile } from 'node:fs/promises'
import { nextOf, versionIn } from './version.ts'

const file = new URL('../orca-plugin.json', import.meta.url)
const text = await readFile(file, 'utf8'), version = versionIn(text), next = nextOf(version, process.argv[2] === 'minor' ? 'minor' : 'patch')
await writeFile(file, text.replace(`"version": "${version}"`, `"version": "${next}"`))
console.log(`${version} → ${next}`)
