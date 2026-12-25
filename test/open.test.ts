import test from 'node:test'
import assert from 'node:assert/strict'
import { linkTo, openerOf, openLink } from '../src/bots/link.ts'
import { openAsk, openChat, openJob } from '../src/bots/open.ts'
import { bundleOf } from '../src/orca/app.ts'
import { placeIn, reveal, windowHost } from '../src/orca/place.ts'
import type { RawSession } from '../src/orca/shapes.ts'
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
  assert.deepEqual([openerOf('orca://x', 'win32', null)?.[0], openerOf('orca://x', 'linux', null, true)?.[0]], ['rundll32.exe', 'xdg-open'])
  assert.deepEqual([bundleOf('/A/Orca.app/Contents/Resources'), bundleOf('/opt/orca/resources'), bundleOf(null)], ['/A/Orca.app', null, null])
})
test('질문이 있으면 대화 대신 답하는 화면을 연다', async () => {
  const opened: string[] = []
  assert.deepEqual(await openAsk(never, bot, { item: 258, chat: 'c' }, async (link) => { opened.push(link) }), { opened: true })
  assert.deepEqual(opened, ['orca://bot/876e-9dce?botItem=258'])
})
test('화면이 어디인지 모르는 Linux에서는 링크를 열려 하지 않고, 그 일이 나온 대화를 연다', async () => {
  const opener = openerOf('orca://x', 'linux', null, false), talked: unknown[] = []
  assert.equal(opener, null)
  const { opened } = await openAsk(never, bot, { item: 258, chat: 'c' }, (link) => openLink(link, opener), async (_host, { name }, chat) => { talked.push([name, chat]); return { opened: true } })
  assert.deepEqual([opened, talked], [true, [['봇', 'c']]])
})
test('대화는 번호로, 터미널의 에이전트는 자리 이름으로 탭을 찾고, 자리를 모르면 없는 것으로 본다', () => {
  const agent = (more: Partial<RawSession>): RawSession => ({ orcaSessionId: null, paneKey: null, worktreeId: 'w', state: 'working', ...more } as RawSession)
  const agents = [agent({ orcaSessionId: 's1', paneKey: 'structured-agent-session-s1:leaf', worktreeId: 'repo::/a b', hostId: 'ssh:box' }), agent({ paneKey: 'tab:pane' }), agent({ orcaSessionId: 's2' }), agent({ orcaSessionId: 's3', paneKey: 'tab3:pane3', worktreeId: null })]
  assert.deepEqual(placeIn(agents, 's1'), { worktreeId: 'repo::/a b', chat: 's1', on: 'ssh:box' })
  assert.deepEqual(placeIn(agents, 'tab:pane'), { worktreeId: 'w', tabId: 'tab', leafId: 'pane', on: 'local' })
  assert.deepEqual(['s2', 's3', '없음'].map((key) => placeIn(agents, key)), [null, null, null])
})
type Sent = { method: string; params: unknown; host: string }
/** 보낸 요청을 적어 두는 가짜 Orca. tabs는 그 공간의 탭 목록이고, navigated는 창이 그 공간을 열었는지다. */
const orca = (tabs: unknown[], navigated = true) => {
  const sent: Sent[] = []
  const send = async (method: string, params: unknown, host = '') => { sent.push({ method, params, host }); return method === 'session.tabs.list' ? { tabs } : method === 'terminal.reveal' ? { reveal: { navigated } } : {} }
  return { sent, send }
}
const chatTabs = [{ type: 'terminal', id: 't1' }, { type: 'agent-session', id: 'agent-session:s0', sessionId: 's0' }, { type: 'agent-session', id: 'tab-of-s1', sessionId: 's1' }]
test('다른 컴퓨터의 대화는 공간을 연 뒤 그 컴퓨터에서 고르고, 그 컴퓨터의 화면은 바꾸지 않는다', async () => {
  const { sent, send } = orca(chatTabs)
  assert.equal(await reveal({ worktreeId: 'w', chat: 's1', on: 'local' }, 'Studio', 'runtime:e1', send), true)
  assert.deepEqual(sent, [
    { method: 'session.tabs.list', params: { worktree: 'id:w' }, host: 'Studio' },
    { method: 'terminal.reveal', params: { worktreeId: 'w', tabId: 'tab-of-s1', executionHostId: 'runtime:e1' }, host: '' }, // 칸 번호를 보내면 터미널에서만 찾는다
    { method: 'session.tabs.activate', params: { worktree: 'id:w', tabId: 'tab-of-s1', navigation: 'clients' }, host: 'Studio' }
  ])
})
test('이 컴퓨터의 대화는 이 컴퓨터의 창에서 고른다', async () => {
  const { sent, send } = orca(chatTabs)
  assert.equal(await reveal({ worktreeId: 'w', chat: 's1', on: 'ssh:box' }, '', null, send), true)
  assert.deepEqual(sent.slice(1), [
    { method: 'terminal.reveal', params: { worktreeId: 'w', tabId: 'tab-of-s1', executionHostId: 'ssh:box' }, host: '' },
    { method: 'session.tabs.activate', params: { worktree: 'id:w', tabId: 'tab-of-s1', navigation: 'host' }, host: '' }
  ])
})
test('대화의 탭이 닫혀 있으면 공간도 열지 않고, 공간을 열지 못하면 탭을 고르지 않는다', async () => {
  const closed = orca(chatTabs.slice(0, 2)), stuck = orca(chatTabs, false), place = { worktreeId: 'w', chat: 's1', on: 'local' }
  assert.deepEqual([await reveal(place, '', null, closed.send), await reveal(place, '', null, stuck.send)], [false, false])
  assert.deepEqual([closed.sent.length, stuck.sent.length], [1, 2])
})
test('터미널에서 도는 에이전트는 그 칸까지 고른다', async () => {
  const { sent, send } = orca([])
  assert.equal(await reveal({ worktreeId: 'w', tabId: 'tab', leafId: 'pane', on: 'local' }, '', null, send), true)
  assert.deepEqual(sent, [{ method: 'terminal.reveal', params: { worktreeId: 'w', tabId: 'tab', leafId: 'pane', executionHostId: 'local' }, host: '' }])
})
test('다른 컴퓨터는 등록된 번호로 부르고, 이름이 같은 SSH 연결과 헷갈리지 않는다', () => {
  const hosts = [{ id: 'ssh-1', name: 'Studio', kind: 'ssh' }, { id: 'e 1', name: 'Studio', kind: 'environment' }]
  assert.deepEqual([windowHost(hosts, 'Studio'), windowHost(hosts, 'e 1')], ['runtime:e%201', 'runtime:e%201'])
  assert.throws(() => windowHost(hosts, '없는 컴퓨터'))
})
test('맡은 작업은 그 일을 하는 에이전트의 대화를 열고, 못 찾으면 다른 것을 열지 않는다', async () => {
  const asked: string[][] = [], show = (found: boolean) => async (key: string, host: string) => { asked.push([key, host]); return found }
  assert.deepEqual(await openJob({ host: 'Studio' }, 'ctx_1', show(true), async (dispatch) => `s-${dispatch}`), { opened: true })
  assert.deepEqual(asked, [['s-ctx_1', 'Studio']])
  assert.deepEqual(await openJob({ host: '' }, 'ctx_1', show(false), async () => 's'), { opened: false })
  assert.deepEqual(await openJob({ host: '' }, 'ctx_1', async () => { throw new Error('끊김') }, async () => 's'), { opened: false })
  assert.deepEqual([await openJob({ host: '' }, 'ctx_1', show(true), async () => null), asked.length], [{ opened: false }, 2]) // 누가 맡았는지 모르면 찾아보지도 않는다
})
test('다른 컴퓨터의 대화는 탭이 열려 있으면 봇의 공간을 거치지 않고 바로 연다', async () => {
  assert.deepEqual(await openChat(never, { ...bot, host: 'Studio' }, 'c', async (key, host) => key === 'c' && host === 'Studio'), { opened: true })
})
