import type { Ask, Bot, BotFlow, Doing, Face, Flow, Helper, Item, Lang, Machine, Pass, Told, Wait, Work } from '../src/types.ts'
import { dayWith, sampleEnded } from './today.ts'

// 소개 그림과 화면 확인에 쓰는 지어낸 팀. 실제 봇이나 작업이 아니다.
const MIN = 60_000
type Said = readonly [en: string, ko: string]
type Job = { id: string; title: Said; agent: string; ago: number; doing: Doing['kind']; for: number; now: Said; before?: Said; by?: Pass; got?: Pass[]; helpers?: Help[] }
type Help = readonly [title: Said, doing: Helper['doing'], ago: number]

const HOSTS: Machine[] = [{ id: '', os: 'darwin' }, { id: 'studio', name: 'Studio' }]
const TEAM = [
  { id: 'maple', name: 'Maple', host: '', color: '#f2994a', about: ['Plans the work and reviews it', '일을 나누고 검토합니다'] },
  { id: 'river', name: 'River', host: 'studio', color: '#4aa3df', about: ['Backend', '백엔드'] },
  { id: 'wren', name: 'Wren', host: 'studio', color: '#b07fe0', about: ['Frontend', '프론트엔드'] },
  { id: 'moss', name: 'Moss', host: 'studio', color: '#6fae6a', about: ['Testing', '시험'] },
  { id: 'juno', name: 'Juno', host: '', color: '#e0709a', about: ['Morning briefing', '아침 브리핑'] },
  { id: 'otto', name: 'Otto', host: '', color: '#8d99a6', about: ['Expenses', '지출 정리'] },
  { id: 'fern', name: 'Fern', host: '', color: '#3fb6a8', about: ['Research', '자료 조사'] }
] as const
export type BotId = (typeof TEAM)[number]['id']

/** 그림 파일 없이 색과 표정만으로 구분되는 얼굴. */
export const faceOf = (color: string, i: number): Face => {
  const ears = ['<circle cx="22" cy="24" r="11"/><circle cx="74" cy="24" r="11"/>', '<path d="M14 40 22 8l22 18Z"/><path d="M82 40 74 8 52 26Z"/>', '<path d="M48 4 60 26H36Z"/>'][i % 3]
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><rect width="96" height="96" rx="24" fill="${color}" fill-opacity=".28"/><g fill="${color}">${ears}<rect x="14" y="20" width="68" height="62" rx="28"/></g><circle cx="37" cy="50" r="5.5" fill="#1c1d21"/><circle cx="59" cy="50" r="5.5" fill="#1c1d21"/></svg>`
  return { image: `data:image/svg+xml;base64,${btoa(svg)}`, emoji: null }
}
export const FACES: Readonly<Record<string, Face>> = Object.fromEntries(TEAM.map(({ id, color }, i) => [id, faceOf(color, i)]))

export const sample = (lang: Lang, now: number) => {
  const say = ([en, ko]: Said) => (lang === 'ko' ? ko : en), ago = (minutes: number) => now - minutes * MIN
  const pass = (id: string, from: BotId, to: BotId, minutes: number, kind: Pass['kind'], title: Said, body: Said = title): Pass => ({ id, from, to, run: null, kind, title: say(title), body: say(body), at: ago(minutes), job: null })
  const job = (item: Job): Work => ({
    id: item.id, kind: 'job', title: say(item.title), agent: item.agent, where: '', dispatch: item.id, state: 'working', at: ago(item.ago), doing: { kind: item.doing, since: ago(item.for) },
    now: { text: say(item.now), at: ago(item.for) }, before: item.before ? { text: say(item.before), at: ago(item.for + 4) } : null, by: item.by ?? null, got: item.got ?? [], ...(item.helpers ? { helpers: item.helpers.map(([title, doing, minutes], i) => ({ id: `${item.id}-${i}`, title: say(title), doing, since: ago(minutes) })) } : {})
  })
  const given = {
    river: pass('g1', 'maple', 'river', 74, 'handoff', ['Save carts across devices', '장바구니를 기기끼리 이어 주기'], ['A cart should follow the shopper from phone to laptop. Keep the old carts readable.', '휴대폰에서 담은 것이 노트북에서도 보여야 합니다. 옛 장바구니도 그대로 읽히게 해 주세요.']),
    wren: pass('g2', 'maple', 'wren', 52, 'handoff', ['New checkout page', '새 결제 화면'], ['One page, no steps. The design is approved.', '단계 없이 한 화면으로 만듭니다. 디자인은 확정됐습니다.']),
    fern: pass('g4', 'maple', 'fern', 14, 'question', ['Compare delivery prices', '배송비 비교'], ['Compare three carriers for parcels under 2 kg. A table is enough.', '2kg 아래 소포를 세 배송사로 견줘 주세요. 표 하나면 됩니다.']),
    moss: pass('g3', 'river', 'moss', 21, 'handoff', ['Test carts with two devices', '두 기기로 장바구니 시험'], ['The first version is up on the test server.', '첫 판을 시험 서버에 올렸습니다.'])
  }
  const told: Told[] = [
    { id: 't1', bot: 'maple', chat: 'home', text: say(['Carts should follow people from phone to laptop. Ship it this week.', '휴대폰에서 담은 장바구니가 노트북에서도 보이게 해 줘. 이번 주에 내보내자.']), at: ago(76), exact: true },
    { id: 't2', bot: 'maple', chat: 'home', text: say(['The checkout design is approved. Start building it.', '결제 화면 디자인 확정됐어. 만들기 시작해 줘.']), pictures: 2, at: ago(53), exact: true },
    { id: 't3', bot: 'maple', chat: 'home', text: say(['Compare three carriers and switch us to the cheapest.', '배송사 세 곳 비교해서 더 싼 데로 바꿔 줘.']), at: ago(15), exact: true }
  ]
  const news = pass('n1', 'river', 'wren', 9, 'news', ['Cart totals now include shipping', '장바구니 합계에 배송비가 들어감'])
  const work: Partial<Record<BotId, Work[]>> = {
    river: [
      job({ id: 'w1', title: ['Save carts across devices', '장바구니를 기기끼리 이어 주기'], agent: 'claude', ago: 73, doing: 'command', for: 1.4, by: given.river, now: ['Old carts load correctly. Running the full test suite once more before I hand it over.', '옛 장바구니도 잘 읽힙니다. 넘기기 전에 전체 시험을 한 번 더 돌리고 있습니다.'], before: ['The new table is in place and copying took 40 seconds.', '새 표를 만들었고 옮기는 데 40초 걸렸습니다.'],
        helpers: [[['Check the old cart format', '옛 장바구니 형식 확인'], 'read', 3.2], [['Review the copy script', '옮기는 코드 검토'], 'command', 2.1]] })
    ],
    wren: [
      job({ id: 'w2', title: ['New checkout page', '새 결제 화면'], agent: 'cursor', ago: 51, doing: 'edit', for: 0.4, by: given.wren, got: [news], now: ['Shipping is in the total now. Fixing the layout on narrow phones.', '합계에 배송비를 넣었습니다. 좁은 휴대폰에서 어긋나는 배치를 고칩니다.'] }),
      job({ id: 'w3', title: ['Replace the old icons', '옛 아이콘 바꾸기'], agent: 'codex', ago: 18, doing: 'think', for: 0.2, now: ['34 of 41 icons are done. The rest need a decision about their size.', '41개 가운데 34개를 바꿨습니다. 나머지는 크기를 정해야 합니다.'] })
    ],
    moss: [job({ id: 'w4', title: ['Test carts with two devices', '두 기기로 장바구니 시험'], agent: 'gemini', ago: 20, doing: 'delegate', for: 6, by: given.moss, now: ['12 of 15 checks passed. Three subagents are running the rest.', '15가지 가운데 12가지를 통과했습니다. 나머지는 하위 에이전트 셋이 나눠 돌리고 있습니다.'],
      helpers: [[['Add on the phone, open on the laptop', '휴대폰에서 담고 노트북에서 열기'], 'web', 6], [['Lose the connection halfway', '도중에 통신이 끊기는 경우'], 'command', 5.4], [['Change both carts at once', '두 기기에서 동시에 바꾸기'], 'edit', 1.3]] })],
    juno: [{ ...job({ id: 'w5', title: ['Morning briefing', '아침 브리핑'], agent: 'opencode', ago: 3, doing: 'web', for: 0.6, now: ['Two meetings today. Checking the weather for the afternoon.', '오늘 회의는 두 건입니다. 오후 날씨를 확인하고 있습니다.'] }), kind: 'chat', home: true, asked: { kind: 'schedule', text: say(['Prepare my morning briefing.', '아침 브리핑을 준비해 줘.']) } }]
  }
  // 어느 그룹에도 없는 봇이 Maple에게 받은 일
  const outside: Partial<Record<BotId, Work[]>> = {
    fern: [{ ...job({ id: 'w6', title: ['Compare delivery prices', '배송비 비교'], agent: 'grok', ago: 14, doing: 'web', for: 0.8, by: given.fern, now: ['Two carriers are done. Reading the price list of the third.', '두 곳은 끝났습니다. 세 번째 배송사의 요금표를 읽고 있습니다.'] }), kind: 'chat' }]
  }
  const asks: Partial<Record<BotId, Ask[]>> = {
    maple: [{ id: 'a1', number: 12, title: say(['When to release', '배포할 때 정하기']), text: say(['Release the new carts tonight, or wait until Monday morning? Tonight reaches fewer shoppers if something goes wrong.', '새 장바구니를 오늘 밤에 올릴까요, 월요일 아침까지 기다릴까요? 오늘 밤이면 문제가 생겨도 영향받는 손님이 적습니다.']), at: ago(26), chat: 'c1' }]
  }
  const waits: Partial<Record<BotId, Wait[]>> = {
    maple: [{ id: 'h1', title: say(['Release the new carts', '새 장바구니 내보내기']), text: say(['Moss sends the test results, then I ask you when to release.', 'Moss의 시험 결과가 오면 배포할 때를 여쭙습니다.']), at: ago(26), wakes: null }],
    otto: [{ id: 'h2', title: say(['December receipts', '12월 영수증']), text: say(['The card statement arrives on Friday. I sort the receipts after that.', '금요일에 카드 명세서가 오면 영수증을 정리합니다.']), at: ago(190), wakes: now + 95 * MIN }]
  }
  // 업무별 보기의 할 일. 이끄는 봇의 일 하나를 넷이 나눠 맡았다.
  const item = (number: number, bot: BotId, state: Item['state'], title: Said, minutes: number, more: Partial<Item> = {}): Item => ({ id: `i${number}`, number, bot, state, title: say(title), parent: 'i101', jobs: [], chat: null, goal: null, note: null, at: ago(minutes), made: ago(minutes), ...more })
  const items: Item[] = [
    item(101, 'maple', 'waiting', ['Make carts follow the shopper across devices', '여러 기기에서 장바구니를 이어 쓰게 만들기'], 26, { parent: null, made: ago(75), goal: say(['A cart filled on the phone shows up on the laptop.', '휴대폰에서 담은 장바구니가 노트북에서도 보인다.']), note: say(['The server is almost done. The page and the tests are next.', '서버는 거의 다 됐고, 화면과 시험이 남았습니다.']) }),
    item(102, 'fern', 'done', ['Decide how long a cart is kept', '장바구니를 얼마나 보관할지 정하기'], 58, { note: say(['Ninety days, as before.', '지금처럼 90일로 정했습니다.']) }),
    item(103, 'river', 'working', ['Store carts on the server and sync them', '장바구니를 서버에 저장하고 기기끼리 맞추기'], 73, { jobs: ['w1'] }),
    item(104, 'wren', 'working', ['Add the shipping line to the new checkout page', '새 결제 화면의 합계 아래에 배송비 줄 넣기'], 51, { jobs: ['w2'] }),
    item(105, 'moss', 'working', ['Test the path from cart to payment on two devices', '두 기기로 장바구니에 담고 결제까지 가는 흐름 시험'], 20, { jobs: ['w4'] }),
    item(106, 'maple', 'planned', ['Update the help page for shared carts', '바뀐 장바구니에 맞춰 사용 안내 고치기'], 70),
    item(12, 'maple', 'needs_you', ['When to release', '배포할 때 정하기'], 26, { id: 'a1', parent: null }),
    item(109, 'wren', 'working', ['Replace the old icons', '옛 아이콘 바꾸기'], 18, { parent: null, jobs: ['w3'] }),
    item(110, 'river', 'waiting', ['Send refunds through the new payment company', '환불을 새 결제 대행사로 보내기'], 292, { parent: null, note: say(['The company reviews our account this afternoon.', '대행사가 오늘 오후에 계정을 심사합니다.']) }),
    item(111, 'moss', 'waiting', ['Borrow two older phones for testing', '시험에 쓸 옛 휴대폰 두 대 빌리기'], 171, { parent: null, note: say(['The design team lends them after lunch.', '디자인팀이 점심 뒤에 빌려주기로 했습니다.']) }),
    item(107, 'maple', 'waiting', ['Renew the test server certificate', '시험 서버의 인증서 갱신'], 1500, { parent: null, note: say(['The hosting company replies on Monday.', '호스팅 회사가 월요일에 답합니다.']) }),
    item(108, 'otto', 'waiting', ['December receipts', '12월 영수증'], 190, { parent: null, note: say(['The card statement arrives on Friday.', '금요일에 카드 명세서가 옵니다.']) })
  ]
  const people: Bot[] = TEAM.map(({ id, name, host, about }) => ({ id, name, host, about: say(about), look: id }))
  const botOf = (id: string): BotFlow => ({ id, seen: ago(id === 'otto' ? 190 : 12), asks: asks[id as BotId] ?? [], waits: waits[id as BotId] ?? [], held: waits[id as BotId]?.length ?? 0, next: id === 'otto' ? { at: now + 95 * MIN, title: say(['Sort receipts', '영수증 정리']) } : null, work: work[id as BotId] ?? [] })
  return {
    roster: { bots: people, offline: [], off: [], hosts: HOSTS },
    groups: [{ id: 'shop', name: say(['Shop', '쇼핑몰']), bots: ['maple', 'river', 'wren', 'moss'] }, { id: 'home', name: say(['Personal', '개인']), bots: ['juno', 'otto'] }],
    flow: (groups: readonly { id: string; bots: readonly string[] }[]): Flow => ({
      at: Date.now(), truncated: false, partial: [], offline: [], off: [], people, hosts: HOSTS,
      groups: groups.map((group) => ({ id: group.id, told: told.filter((item) => group.bots.includes(item.bot)), items: items.filter((one) => group.bots.includes(one.bot) || (one.parent && group.bots.includes('maple'))), today: dayWith(group.bots, sampleEnded(now, lang), items, Object.values(work).flat(), now), handoffs: [news].filter((item) => group.bots.includes(item.from) && group.bots.includes(item.to)), bots: group.bots.map(botOf), unread: [], outside: Object.entries(outside).filter(([id, works]) => !groups.some((item) => item.bots.includes(id)) && works.some((work) => work.by && group.bots.includes(work.by.from))).map(([id, works]) => ({ ...botOf(id), work: works })) }))
    })
  }
}
