// 병합될 곳보다 버전이 정확히 한 단계 높은지 본다. 끝자리나 가운뎃자리 하나만 올릴 수 있다. 쓰는 법: node scripts/check-version.ts <비교할 커밋>
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { nextOf, versionIn } from './version.ts'

const base = process.argv[2] ?? 'origin/main'
const main = versionIn(execFileSync('git', ['show', `${base}:orca-plugin.json`], { encoding: 'utf8' })), want = nextOf(main), minor = nextOf(main, 'minor')
const got = versionIn(readFileSync(new URL('../orca-plugin.json', import.meta.url), 'utf8'))
if (got !== want && got !== minor) {
  console.error(`::error file=orca-plugin.json::The version is ${got}, but it must be ${want}, one above main, or ${minor} for a big new feature. Merge main, then set "version" in orca-plugin.json to one of them.`)
  process.exit(1)
}
console.log(`${got}: one above ${base}`)
