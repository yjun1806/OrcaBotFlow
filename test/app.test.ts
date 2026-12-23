import test from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { commandIn, resourcesFrom } from '../src/orca/app.ts'

const mark = (resources: string) => join(resources, 'app.asar.unpacked', 'out', 'cli', 'index.js'), only = (...paths: string[]) => (path: string) => paths.includes(path)

test('작업자를 실행한 프로그램에서 위로 올라가며 설치된 Orca를 찾는다', () => {
  const mac = '/Users/a/Apps/Orca.app/Contents/Resources'
  assert.equal(resourcesFrom([undefined, `${mac}/runtime/bun-aot/orca-runtime`], only(mark(mac))), mac)
  assert.equal(resourcesFrom(['/opt/Orca/orca-ide'], only(mark('/opt/Orca/resources'))), '/opt/Orca/resources')
  assert.equal(resourcesFrom(['/usr/bin/node', '/Applications/Orca.app/Contents/Resources'], only(mark('/Applications/Orca.app/Contents/Resources'))), '/Applications/Orca.app/Contents/Resources')
  assert.equal(resourcesFrom(['/usr/bin/node'], () => false), null)
})
test('운영체제마다 다른 명령 이름을 쓰고, 설치본에 없으면 PATH의 것을 쓴다', () => {
  const at = (name: string) => join('/r', 'bin', name)
  assert.equal(commandIn('/r', 'linux', only(at('orca-ide'), at('orca'))), at('orca-ide'))
  assert.equal(commandIn('/r', 'linux', only(at('orca'))), at('orca'))
  assert.equal(commandIn('/r', 'win32', only(at('orca.exe'))), at('orca.exe'))
  assert.deepEqual([commandIn(null, 'darwin'), commandIn(null, 'linux'), commandIn(null, 'win32')], ['orca', 'orca-ide', 'orca.exe'])
})
