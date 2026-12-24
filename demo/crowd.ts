import type { Ask, Bot, BotFlow, Doing, Flow, Pass, Told, Work } from '../src/types.ts'

// 여럿이 한꺼번에 일하는 지어낸 팀. 줄과 카드가 많을 때의 화면을 확인하는 데만 쓴다. 주소에 ?crowd를 붙이면 여덟, ?crowd=20을 붙이면 스물이다.
const MIN = 60_000
const NAMED = [['c1', 'Maple', '#f2994a'], ['c2', 'River', '#4aa3df'], ['c3', 'Wren', '#b07fe0'], ['c4', 'Moss', '#6fae6a'], ['c5', 'Juno', '#e0709a'], ['c6', 'Otto', '#8d99a6'], ['c7', 'Fern', '#3fb6a8'], ['c8', 'Pike', '#c9a13b']] as const
const MORE = ['Sage', 'Finn', 'Hazel', 'Reed', 'Iris', 'Cove', 'Lark', 'Birch', 'Opal', 'Dune', 'Skye', 'Rowan']
const AGENTS = ['claude', 'gemini', 'codex', 'cursor', 'opencode', 'copilot', 'claude', 'grok', 'amp', 'codex', 'droid']
/** 이름과 얼굴 색이 저마다 다른 봇 여럿. */
export const crowdOf = (size: number): readonly (readonly [id: string, name: string, color: string])[] => Array.from({ length: size }, (_, i) => NAMED[i] ?? [`c${i + 1}`, `${MORE[(i - 8) % 12] ?? ''}${i < 20 ? '' : ` ${Math.floor((i - 8) / 12) + 1}`}`, `hsl(${Math.round(i * 137.5) % 360} 55% 58%)`])
const TITLES = ['장바구니를 기기끼리 이어 주기', '새 결제 화면', '두 기기로 장바구니 시험', '옛 아이콘 바꾸기', '배송비 계산 고치기', '느린 목록 화면 원인 찾기', '환불 안내 문구 다듬기', '주문 알림을 한 번만 보내기']
const SAYS = ['옛 장바구니도 잘 열립니다. 전체 시험을 한 번 더 돌립니다.', '합계에 배송비를 넣었습니다. 좁은 휴대폰 화면을 맞추고 있습니다.', '15개 가운데 12개를 통과했습니다. 느린 회선 시험이 끝나기를 기다립니다.', '41개 가운데 34개를 바꿨습니다. 나머지는 크기를 정해야 합니다.']
const DOES: Doing['kind'][] = ['command', 'edit', 'background', 'think', 'read', 'background', 'delegate', 'web']

export const crowd = (now: number, size = 8) => {
  const members = crowdOf(size), all = size * 3, gap = 170 / all
  const people: Bot[] = members.map(([id, name], i) => ({ id, name, host: i % 3 ? 'studio' : '', about: '', look: id })), ago = (minutes: number) => now - minutes * MIN
  const pass = (i: number, from: string, to: string, minutes: number): Pass => ({ id: `p${i}`, from, to, run: null, kind: 'handoff', title: TITLES[i % 8] ?? '', body: null, at: ago(minutes), job: null })
  // 앞의 둘이 나머지에게 일을 나눠 준다. 일은 세 시간에 걸쳐 봇마다 세 건이다.
  const jobs = Array.from({ length: all }, (_, i) => ({ i, bot: `c${i % size + 1}`, from: i % size === 0 ? 'c2' : i % 5 === 0 && i % size !== 1 ? 'c2' : 'c1', minutes: Math.round(178 - i * gap) }))
  const work = ({ i, bot, from, minutes }: (typeof jobs)[number]): Work => {
    const doing = DOES[(i + Math.floor(i / size)) % 8] ?? 'think', text = SAYS[i % 4] ?? ''
    return { id: `j${i}`, kind: 'job', title: TITLES[i % 8] ?? '', agent: AGENTS[i % AGENTS.length] ?? '', where: '', state: 'working', at: ago(minutes), doing: { kind: doing, since: ago(doing === 'background' ? 9 + i % 24 : 0.3 + (i % 24) / 9) }, now: { text, at: ago(1) }, before: null, by: pass(i, from, bot, minutes), got: [] }
  }
  const asks: Ask[] = [{ id: 'a1', number: 12, title: '배포할 때 정하기', text: '새 장바구니를 오늘 밤에 올릴까요, 월요일 아침까지 기다릴까요?', at: ago(14) }, { id: 'a2', number: 13, title: '아이콘 크기', text: '남은 7개를 16px로 맞춰도 될까요?', at: ago(41) }].map((item) => ({ ...item, chat: null }) as Ask)
  const told: Told[] = [{ id: 't1', bot: 'c1', chat: 'home', text: '휴대폰에서 담은 장바구니가 노트북에서도 보이게 해 줘. 이번 주에 내보내자.', at: ago(181), exact: true }, { id: 't2', bot: 'c1', chat: 'home', text: '결제 화면 디자인 확정됐어. 만들기 시작해 줘.', at: ago(96), exact: true }]
  const bots = members.map(([id]): BotFlow => ({ id, seen: ago(2), asks: id === 'c1' ? asks : [], waits: [], held: 0, next: null, work: jobs.filter((job) => job.bot === id).slice(0, id === 'c1' ? 1 : 3).map(work) }))
  return {
    roster: { bots: people, offline: [], hosts: [{ id: '', os: 'darwin' }, { id: 'studio', name: 'Studio' }] },
    groups: [{ id: 'crowd', name: '쇼핑몰', bots: members.map(([id]) => id) }],
    flow: (): Flow => ({ at: Date.now(), truncated: false, partial: [], offline: [], people, hosts: [{ id: '', os: 'darwin' }, { id: 'studio', name: 'Studio' }], groups: [{ id: 'crowd', told, handoffs: [pass(30, 'c3', 'c4', 12)], bots, unread: [] }] })
  }
}
