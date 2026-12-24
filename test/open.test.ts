import test from 'node:test'
import assert from 'node:assert/strict'
import { linkTo, openerOf } from '../src/bots/link.ts'
import { openAsk } from '../src/bots/open.ts'
import { bundleOf } from '../src/orca/app.ts'
import type { Host } from '../src/plugin.ts'

const bot = { id: '876e-9dce', name: '봇', host: '' }
const never: Host = { call: async () => { throw new Error('대화를 열면 안 된다') } }

test('할 일의 번호로 Orca 링크를 만들고, 링크에 넣을 수 없는 값은 거절한다', () => {
  assert.equal(linkTo('876e-9dce', 258), 'orca://bot/876e-9dce?botItem=258')
  for (const [id, item] of [['a b', 1], ['a?x=1', 1], ['a/../b', 1], ['a', 0], ['a', 1.5], ['a', NaN]] as const) assert.throws(() => linkTo(id, item))
})
test('운영체제에 맞는 명령으로 열고, 맥에서는 이 플러그인을 실행한 Orca로 연다', () => {
  assert.deepEqual(openerOf('orca://x', 'darwin', '/A/Orca.app'), ['/usr/bin/open', ['-a', '/A/Orca.app', 'orca://x']])
  assert.deepEqual(openerOf('orca://x', 'darwin', null), ['/usr/bin/open', ['orca://x']])
  assert.deepEqual([openerOf('orca://x', 'win32', null)[0], openerOf('orca://x', 'linux', null)[0]], ['rundll32.exe', 'xdg-open'])
  assert.deepEqual([bundleOf('/A/Orca.app/Contents/Resources'), bundleOf('/opt/orca/resources'), bundleOf(null)], ['/A/Orca.app', null, null])
})
test('질문이 있으면 대화 대신 답하는 화면을 연다', async () => {
  const opened: string[] = []
  assert.deepEqual(await openAsk(never, bot, { item: 258, chat: 'c' }, async (link) => { opened.push(link) }), { opened: true })
  assert.deepEqual(opened, ['orca://bot/876e-9dce?botItem=258'])
})
