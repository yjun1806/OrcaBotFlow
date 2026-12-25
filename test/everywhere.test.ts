import test from 'node:test'
import assert from 'node:assert/strict'
import { empty, headline, notice, subline } from '../panel/head.ts'
import { layoutOf } from '../panel/layout.ts'
import { causeOf, load, save } from '../panel/orca.ts'
import { know } from '../panel/bots.ts'
import { START, type State } from '../panel/state.ts'
import { past, stamp } from '../panel/text.ts'
import { flowView } from '../panel/view.ts'
import { settingsView } from '../panel/settings.ts'
import { speak, t } from '../panel/words.ts'
import { facePart } from '../src/bots/faces.ts'
import { originsOf } from '../src/mail/origin.ts'
import { commandIn, linkedIn, resourcesFrom } from '../src/orca/app.ts'
import { get, isClosed, READS } from '../src/orca/reads.ts'
import type { RawOutput, RawTalk } from '../src/orca/shapes.ts'
import type { BotFlow, Doing, Flow, GroupFlow, Work } from '../src/types.ts'
import { mask } from '../src/util/text.ts'
import { askedOf } from '../src/work/asked.ts'
import { readChat } from '../src/work/chats.ts'
import { liveChat, liveOf } from '../src/work/live.ts'

// 이 맥이 아닌 곳에서도 되는지. 다른 에이전트, 다른 설정, 다른 운영체제, 읽지 못하는 때를 하나씩 본다.
type Block = NonNullable<RawOutput['transcript']>['messages'][number]['blocks'][number]
const message = (role: string, at: number, ...blocks: Partial<Block>[]) => ({ role, timestamp: at, completedAt: null, blocks: blocks.map((block) => ({ type: 'text', ...block })) as Block[] })
const output = (activity: string | null, ...messages: ReturnType<typeof message>[]): RawOutput => ({ projection: { runId: 'r', liveness: null, attention: null, stage: { activity, backgroundWait: null } }, transcript: messages.length ? { messages } : null })
const doing = (raw: RawOutput) => { const found = liveOf(raw).doing; return found && [found.kind, found.since] }

test('도구의 상태를 적지 않는 터미널 에이전트도 결과가 왔는지로 지금 쓰는 도구를 안다', () => {
  const call = (callId: string | null, name = 'Bash') => ({ type: 'tool-call', name, callId }), result = (callId: string | null) => ({ type: 'tool-result', callId })
  assert.deepEqual(doing(output('working', message('assistant', 5, call('1')))), ['command', 5])
  assert.deepEqual(doing(output('working', message('assistant', 5, call('1')), message('tool', 6, result('1')))), ['think', 6])
  assert.deepEqual(doing(output('working', message('assistant', 5, call('1'), call('2', 'Read')), message('tool', 6, result('1')))), ['read', 5])
  assert.deepEqual(doing(output('working', message('assistant', 5, call(null)), message('tool', 6, result(null)))), ['think', 6])
  assert.deepEqual(doing(output('working', message('assistant', 5, call('1')), message('assistant', 7, { text: '끝났습니다' }))), ['think', 7])
  // Orca는 내용이 없는 결과를 빼고 넘긴다. 결과가 없는 옛 도구가 계속 도는 것으로 보이지 않게 한다.
  const next = [message('assistant', 5, call('1')), message('assistant', 6, call('2', 'Read')), message('tool', 7, result('2'))]
  assert.deepEqual(doing(output('working', ...next)), ['think', 7])
  assert.deepEqual(doing(output('working', message('assistant', 5, call('1')), message('user', 9, { text: '이것도 해 줘' }))), ['think', 9])
})
test('기록을 읽을 수 없는 에이전트는 Orca가 아는 만큼만 말하고, 모르면 비운다', () => {
  assert.deepEqual([doing(output('working')), doing(output('done')), doing(output('unknown')), doing(output(null))], [['busy', null], ['wait', null], null, null])
  assert.deepEqual(liveChat({ entries: [] }, 9).doing, { kind: 'busy', since: 9 })
})
test('속으로 한 생각은 소리 내어 한 말이 없을 때만 보여 준다', () => {
  const think = message('reasoning', 1, { text: '무엇부터 볼까' }), say = message('assistant', 2, { text: '표를 고칩니다' })
  assert.deepEqual([liveOf(output('working', think, say)).now?.text, liveOf(output('working', think, say)).before, liveOf(output('working', think)).now?.text], ['표를 고칩니다', null, '무엇부터 볼까'])
})

const heard = (text: string) => { const asked = askedOf({ texts: [text], bot: 'b', chat: 'c', plans: [], runs: [] }); return asked && [asked.kind, asked.title] }
test('덧붙인 말이 있는 명령은 사람이 시킨 일이고, 명령만 있거나 설정을 바꾸는 명령은 아니다', () => {
  assert.deepEqual(['/code-review', '/plugin:skill', '/compact 요점만', '/model opus'].map(heard), [null, null, null, null])
  assert.deepEqual([heard('/login 페이지 고쳐 줘'), heard('/code-review high')], [['direct', '/login 페이지 고쳐 줘'], ['direct', '/code-review high']])
})
test('공간을 넘겨받은 일은 Orca의 안내문이 아니라 목표나 공간의 이름으로 적는다', () => {
  const head = "[Orca: your owner just handed you the workspace fix-login (id:repo::/w/fix-login). Orca already moved it under your home, so don't move it. It has no agents open.]"
  assert.deepEqual(heard(`${head}\n\nThen tell your owner in a few lines where things stand.\n\nYour owner's words:\n\n로그인 오류를 마저 고쳐 줘`), ['direct', '로그인 오류를 마저 고쳐 줘'])
  assert.deepEqual(heard(`${head}\n\nYour owner gave no goal for it yet.`), ['direct', 'fix-login'])
})
test('함께 쓰는 봇에게 다른 사람이 시킨 일은 내가 시킨 것으로 적지 않는다', async () => {
  const talkOf = (text: string): RawTalk => ({ entries: [{ kind: 'message', role: 'user', text, name: null, state: null, tools: null }] }), session = { orcaSessionId: 's', paneKey: null, title: null, worktreeId: null, hostId: null, agent: 'claude', state: 'working', updatedAt: 1 }
  const kind = async (id: string, homeOf: string | null, text = '배포해 줘') => (await readChat({ bot: { id: 'b', host: '' }, chat: { id, title: '', home: true, homeOf, closed: false, lastActivityAt: null, lastAsked: null }, session }, { known: [], runs: [] }, 'ko', () => {}, null, (async () => talkOf(text)) as unknown as typeof get)).asked?.kind
  assert.deepEqual([await kind('h1', 'owner'), await kind('h2', null), await kind('h3', 'user_2')], ['direct', 'direct', 'message'])
  assert.equal(await kind('h4', 'user_2', "[Orca: this message is from your owner, in Jo's chat.]\n배포해 줘"), 'direct') // 다른 사람의 대화에서 내가 한 말
  assert.deepEqual(['Jo', 'Jo, Kim'].map((name) => heard(`[Orca: this chat is ${name === 'Jo' ? "Jo's, a teammate" : `for ${name}, teammates`} your owner shared you with. Messages here are from them, not your owner.]\n배포해 줘`)), [['message', '배포해 줘'], ['message', '배포해 줘']])
})
test('제목의 첫 낱말이 우연히 다른 봇의 이름과 같아도 진짜로 시킨 봇을 찾는다', () => {
  const sent = (id: string, from: string, title: string, at: number) => ({ id, from, to: 'dev', kind: 'handoff' as const, title, body: null, at })
  const jobs = [{ id: 'j', bot: 'dev', title: 'QA 체크리스트 작성', at: 3_000_000 }], names = new Map([['lead', ['Team Lead', 'Lead']], ['dev', ['Team Dev', 'Dev']], ['qa', ['Team QA', 'QA']]])
  assert.equal(originsOf(jobs, [sent('other', 'qa', '로그인 버그 재현 방법', 1_800_000), sent('real', 'lead', 'QA 체크리스트를 작성해 주세요', 2_940_000)], names).get('j')?.id, 'real')
  assert.equal(originsOf(jobs, [sent('real', 'qa', 'QA 체크리스트를 작성해 주세요', 2_940_000)], names).get('j')?.id, 'real')
  // 제목에 쌍점이 있어도 이름 바로 뒤가 아니면 이름이라고 단정하지 않는다. DevOps는 Dev가 아니다.
  const pick = (title: string, bot: string, wrong: string) => originsOf([{ id: 'j', bot, title, at: 3_000_000 }], [{ ...sent('other', wrong, '로그인 버그', 1_800_000), to: bot }, { ...sent('real', 'lead', title.replace(':', ''), 2_940_000), to: bot }], names).get('j')?.id
  assert.deepEqual([pick('QA 체크리스트: 결제', 'dev', 'qa'), pick('DevOps: 배포 자동화', 'qa', 'dev')], ['real', 'real'])
  assert.equal(originsOf([{ id: 'j', bot: 'qa', title: 'DevOps 배포 자동화', at: 3_000_000 }], [{ ...sent('other', 'dev', '로그인 버그', 2_940_000), to: 'qa' }], names).size, 0)
})

test('여러 언어와 여러 서비스의 비밀값을 가리고 평범한 글은 남긴다', () => {
  const secrets: readonly (readonly [string, string])[] = [
    ['パスワードは Tokyo2026!x です', 'Tokyo'], ['密码是 Beijing2026!x', 'Beijing'], ['la contraseña es Madrid2026!x', 'Madrid'], ['Passwort: Berlin!x', 'Berlin'], ['mot de passe : Paris!x', 'Paris'],
    ['비밀번호는 correcthorsebattery 입니다', 'correct'], ['| 비밀번호 | Fake9pw!x |', 'Fake9pw'], ['docker login -u me -p Fake9pw!x host', 'Fake9pw'], ['Cookie: sid=abcd1234efgh', 'abcd1234'], ['2FA 코드는 918273 입니다', '918273'],
    ['인증번호918273', '918273'], ['PIN은 4821 이야', '4821'], ['+44 20 7946 0958 로 전화', '7946'], ['SSN 123-45-6789', '6789'], ['password: missing-Dog9', 'Dog9'], ['password: required!7x', '7x'], ['api key: set-abc-123-def', 'abc-123'], ['token=invalid.abc123def', 'abc123'], ['token: /AbC123/xyz789+==', 'xyz789'], ['비밀번호: hunter2입니다', 'hunter2'], ['密码：Beijing2026!x。请登录', 'Beijing'], ['+34 612 345 678', '612'], ['podman login -p Fake9pw', 'Fake9pw'],
    ['IBAN DE89 3704 0044 0532 0130 00', '0532'], [`GOCSPX-${'aB'.repeat(9)}`, 'aBaB'], [`SG.${'aB1'.repeat(7)}.${'cD2'.repeat(9)}`, 'aB1aB1']
  ]
  for (const [text, value] of secrets) assert.ok(!mask(text, 300).includes(value), text)
  for (const text of ['handleIncomingWebhookRequestForSlackChannel 함수', 'pwd: /home/app 로 이동', 'api key: stored in 1Password', 'password policy: min 12 chars', 'test_pass: 48', '주문 20261225000123 확인', '비밀번호는 다음 주에 바꿉니다', 'The secret is to keep tests small.', 'PIN 번호 칸을 추가', 'src/work/live.ts:43 을 고쳤습니다',
    'login page -preview', '비밀번호는 docs/security.md 로 옮겼습니다', '| password | string | required |', 'パスワード: 8文字以上にしてください', 'PIN 2026년', '+15 000 000', 'max_tokens: 4096', '암호: AES-256', 'password: string', 'pwd: /Users/me2/x', '비밀번호: 8자 이상']) assert.equal(mask(text, 300), text)
})

test('봇 기능을 끈 Orca에는 같은 것을 명령으로 다시 묻지 않는다', async () => {
  const closed = Object.assign(new Error('off'), { code: 'bots_disabled' }), asked: string[] = []
  const ways = { direct: (async () => { throw closed }) as never, command: (async () => { asked.push('command'); return {} }) as never }
  await assert.rejects(get(READS.jobs({ id: 'b', name: 'B' }), 'closed-host', ways), (error) => isClosed(error))
  assert.deepEqual(asked, [])
})
test('기본 위치가 아닌 곳에 설치한 Orca를 PATH의 명령에서 찾는다', () => {
  const sep = process.platform === 'win32' ? '\\' : '/', gap = process.platform === 'win32' ? ';' : ':', at = (name: string) => ['', 'b', name].join(sep)
  const find = (platform: NodeJS.Platform, name: string) => linkedIn(['', 'a'].join(sep) + gap + ['', 'b'].join(sep), platform, (file) => file === at(name), (file) => `real ${file}`)
  assert.deepEqual([find('win32', 'orca.cmd'), find('linux', 'orca-ide'), find('darwin', 'orca'), find('darwin', 'other')], [[`real ${at('orca.cmd')}`], [`real ${at('orca-ide')}`], [`real ${at('orca')}`], []])
  // Linux의 /usr/bin/orca는 이름만 같은 화면 낭독기다. 앞에 있어도 그 뒤의 것까지 본다. 읽을 수 없는 연결은 건너뛴다.
  const both = linkedIn([['', 'usr'].join(sep), ['', 'b'].join(sep)].join(gap), 'linux', (file) => [['', 'usr', 'orca'].join(sep), at('orca-ide'), at('orca')].includes(file), (file) => { if (file === at('orca')) throw new Error('끊긴 연결'); return file })
  assert.deepEqual(both, [['', 'usr', 'orca'].join(sep), at('orca-ide')])
})
test('Orca의 안쪽 구조가 달라져도 명령은 찾는다', () => {
  const sep = process.platform === 'win32' ? '\\' : '/', path = (...parts: string[]) => parts.join(sep), exists = (file: string) => file === path('', 'app', 'resources', 'bin', 'orca')
  const starts = [path('', 'app', 'orca')]
  assert.equal(resourcesFrom(starts, exists), null)
  assert.equal(commandIn(resourcesFrom(starts, exists, [path('bin', 'orca')]), 'darwin', exists), path('', 'app', 'resources', 'bin', 'orca'))
})
test('큰 얼굴은 나누어 보내고, 이으면 원래 그림이 된다', async () => {
  const image = `data:image/png;base64,${'0123456789'.repeat(180_000)}`, counts = { read: 0 }
  const read = async () => { counts.read += 1; return { image, emoji: null } }
  const all = async (from = 0): Promise<string> => { const { image: part, next } = await facePart('big', from, read); assert.ok((part?.length ?? 0) < 1_000_000); return (part ?? '') + (next ? await all(next) : '') }
  assert.equal(await all(), image)
  assert.equal(counts.read, 1)
  // 둘을 번갈아 받는 동안 그림이 바뀌어도, 저마다 처음에 읽은 그림의 나머지가 이어진다.
  const old = { a: 'a'.repeat(1_500_000), b: 'b'.repeat(1_500_000) }, firsts = await Promise.all((['a', 'b'] as const).map((id) => facePart(id, 0, async () => ({ image: old[id], emoji: null }))))
  const rests = await Promise.all(['a', 'b'].map((id, i) => facePart(id, firsts[i]?.next ?? 0, async () => ({ image: 'x'.repeat(1_500_000), emoji: null }))))
  assert.deepEqual(rests.map(({ image: part }) => part?.[0]), ['a', 'b'])
  assert.deepEqual(await facePart('small', 0, async () => ({ image: 'x', emoji: null })), { image: 'x', emoji: null })
})

const AT = new Date(2026, 0, 2, 9, 30).getTime(), DAY = 86_400_000
const work = (id: string, more: Partial<Work> = {}): Work => ({ id, kind: 'job', title: `일 ${id}`, agent: 'claude', where: '', state: 'working', at: null, doing: { kind: 'think', since: null }, now: null, before: null, by: null, got: [], ...more })
const bot = (id: string, ...works: Work[]): BotFlow => ({ id, seen: null, asks: [], waits: [], held: 0, next: null, work: works })
const group = (...bots: BotFlow[]): GroupFlow => ({ id: 'g', told: [], handoffs: [], bots, unread: [], outside: [] })
const flow = (more: Partial<Flow> = {}): Flow => ({ at: AT, truncated: false, partial: [], offline: [], off: [], people: [], hosts: [], groups: [], ...more })
const state = (more: Partial<State> = {}): State => ({ ...START, groups: [{ id: 'g', name: '팀', bots: ['1', '2'] }], ...more })

test('하루가 지난 시각에는 날짜를 붙이고, 자정을 막 넘긴 어젯밤은 시각만 적는다', () => {
  const night = new Date(2026, 0, 1, 23, 50).getTime(), morning = new Date(2026, 0, 2, 0, 10).getTime()
  assert.deepEqual([past(AT, AT + 60_000), past(AT, AT + 2 * DAY), stamp(AT, AT + 2 * DAY), stamp(night, morning)], ['09:30', '1월 2일 09:30', '1/2', '23:50'])
})
test('요청이 실패한 까닭마다 할 일을 다르게 알린다', () => {
  const failed = (code?: string) => causeOf(code ? Object.assign(new Error('x'), { code }) : new Error('x'))
  assert.deepEqual([failed('timeout'), failed('unavailable'), failed('action_failed'), failed(), causeOf(null)], ['late', 'down', 'other', 'other', 'other'])
  const told = (['late', 'down', 'other'] as const).map((cause) => notice(state({ error: 'read', cause })))
  assert.equal(new Set(told).size, 3)
  for (const text of told) assert.ok(text.length > 10 && !text.includes('undefined'), text)
})
test('저장해 둔 그룹을 읽지 못한 것과 저장한 적이 없는 것을 가른다', async () => {
  const quiet = console.error, use = (storage: object) => Object.assign(globalThis, { orca: { locale: 'ko', storage, plugin: {} } })
  console.error = () => {}
  try {
    use({ get: async () => null, set: async () => {} })
    assert.deepEqual([await load('groups'), await save('groups', [])], [{ ok: true, value: null }, true])
    use({ get: async () => { throw new Error('x') }, set: async () => { throw new Error('x') } })
    assert.deepEqual([await load('groups'), await save('groups', [])], [{ ok: false, value: null }, false])
  } finally { console.error = quiet }
  const lost = state({ groups: null, error: 'saved' })
  assert.deepEqual([headline(lost), notice(lost).includes(t.savedSafe)], [t.savedFailed, true])
  assert.ok(notice(state({ unsaved: ['groups'] })).includes(t.unsaved))
})
test('봇이 하나도 없으면 고르라고 하지 않는다', () => {
  const none = state({ bots: [], groups: [], editing: true })
  assert.deepEqual([empty(none), empty(state({ bots: [], editing: true })), empty(state({ bots: null, groups: [] }))], [true, false, false])
  assert.equal(subline(none), '')
  const page = settingsView([], [], false)
  assert.ok(page.includes(t.noBots) && !page.includes('role="switch"') && !page.includes('data-add'))
})
test('모두 쉬고 있으면 봇의 이름과, 무엇을 하면 되는지를 보여 준다', () => {
  know([{ id: '1', name: '하나', host: '', look: '' }, { id: '2', name: '둘', host: '', look: '' }] as never)
  const view = (...bots: BotFlow[]) => { const item = group(...bots); return flowView([{ group: item, title: '팀', layout: layoutOf(item, 400) }], state(), AT) }, idle = view(bot('1'), bot('2')), busy = view(bot('1', work('x')), bot('2'))
  assert.ok(idle.includes(t.quietHint) && idle.includes('<span>하나</span>'))
  assert.ok(!busy.includes(t.quietHint) && !busy.includes('<span>둘</span>'))
})
test('아주 긴 봇 이름도 이름표가 화면 밖으로 나가지 않는다', () => {
  know([{ id: 'l1', name: '긴이름'.repeat(40), host: '', look: '' }, { id: 'l2', name: '둘', host: '', look: '' }] as never)
  const by = { id: 'm', from: 'l1', to: 'l2', run: null, kind: 'handoff' as const, title: '맥락', body: null, at: AT, job: 'x' }, item = group(bot('l1'), bot('l2', work('x', { at: AT, by }))), width = 400
  const page = flowView([{ group: item, title: '팀', layout: layoutOf(item, width) }], state(), AT), [, left, shift] = /data-head="l1"[^>]*style="left:([\d.]+)px[^"]*--shift:(-?\d+)px/.exec(page) ?? []
  assert.ok(left && shift, '이름표가 없습니다')
  assert.ok(Math.abs(Number(left) + Number(shift) - width / 2) <= 9, `${left} ${shift}`)
})
test('봇 기능을 끈 컴퓨터가 있으면 켜는 곳을 알린다', () => {
  assert.ok(notice(state({ data: flow({ off: [''] }) })).includes(t.botsOff('')?.slice(-10) ?? ''))
  assert.equal(notice(state({ data: flow() })), '')
})
test('한국어가 아닌 언어는 영어로, 한국어는 어떻게 적혀 있어도 한국어로 보여 준다', () => {
  const korean = t, spoken = (locale: string | undefined) => { speak(locale); return t === korean }
  try { assert.deepEqual(['ko', 'ko-KR', 'KO-kr', 'ko_KR', 'kok', 'ja', '', undefined].map(spoken), [true, true, true, true, false, false, false, false]) } finally { speak('ko') }
})
test('화면이 모르는 상태가 하나 와도 나머지를 그대로 보여 준다', () => {
  const odd = work('1', { doing: { kind: 'future' as Doing['kind'], since: null }, helpers: [{ id: 'k', title: '하위', doing: 'later' as Doing['kind'], since: null }] }), item = group(bot('1', odd, work('2')))
  const html = flowView([{ group: item, title: '팀', layout: layoutOf(item, 400) }], { ...START, job: '1' }, AT)
  assert.ok(html.includes(t.doing.unknown[0]) && html.includes('일 2') && !html.includes('undefined'))
})
test('잘릴 수 있는 이름과 제목은 글의 방향을 따른다', () => {
  const item = group(bot('1', work('1', { title: 'مراجعة سلة المشتريات', now: { text: 'شغّلت الاختبارات', at: AT } }))), html = flowView([{ group: item, title: '팀', layout: layoutOf(item, 400) }], START, AT)
  assert.match(html, /class="title" dir="auto"[^>]*>مراجعة/)
  assert.match(html, /class="said" dir="auto"[^>]*>شغّلت/)
})
