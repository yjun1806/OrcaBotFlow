// 병합될 곳보다 버전이 정확히 1 높은지 본다. 쓰는 법: node scripts/check-version.ts <비교할 커밋>
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { nextOf, versionIn } from './version.ts'

const base = process.argv[2] ?? 'origin/main'
const want = nextOf(versionIn(execFileSync('git', ['show', `${base}:orca-plugin.json`], { encoding: 'utf8' })))
const got = versionIn(readFileSync(new URL('../orca-plugin.json', import.meta.url), 'utf8'))
if (got !== want) {
  console.error(`::error file=orca-plugin.json::The version is ${got}, but it must be ${want}, one above main. Merge main, then set "version" in orca-plugin.json to ${want}.`)
  process.exit(1)
}
console.log(`${got}: one above ${base}`)
