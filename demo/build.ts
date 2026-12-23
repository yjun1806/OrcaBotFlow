// 예시 팀으로 채운 화면을 demo/out/index.html에 만든다. 브라우저로 바로 열어 볼 수 있다.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const root = new URL('..', import.meta.url), at = (path: string) => new URL(path, root)
const mock = execFileSync('bun', ['build', 'demo/orca.ts', '--target=browser', '--format=iife'], { cwd: root, encoding: 'utf8' })
mkdirSync(at('demo/out/'), { recursive: true })
writeFileSync(at('demo/out/index.html'), readFileSync(at('index.html'), 'utf8').replace('</title>', () => `</title><script>${mock.replaceAll('</script', '<\\/script')}</script>`))
console.log('demo/out/index.html')
