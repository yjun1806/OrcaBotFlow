import type { Doing, Flow, Lang, Pass, Root, Work } from '../src/types.ts'

// 대화에서 대화로 넘긴 일. Maple이 대화 하나를 따로 열어 전체를 맡기고, 그 대화가 세 봇에게 나눠 주었다. 할 일로는 적어 두지 않은 화면이다.
const MIN = 60_000
type Said = readonly [en: string, ko: string]
type One = { id: string; bot: string; agent: string; title: Said; ago: number; doing: Doing['kind']; now: Said; from: string; by: string }
const HOME = 'home', TOP = 'c-review'
const WORKS: readonly One[] = [
  { id: TOP, bot: 'maple', agent: 'claude', title: ['Go through everything still waiting and close what we no longer need', '기다리는 일을 모두 살펴보고 필요 없는 것 정리'], ago: 22, doing: 'background', now: ['Asked three bots about their own items. Two have started closing them.', '세 봇에게 저마다 맡은 항목을 물었습니다. 둘은 벌써 정리하고 있습니다.'], from: HOME, by: 'maple' },
  { id: 'c-river', bot: 'river', agent: 'codex', title: ['Check which server items are finished', '서버 쪽 항목이 끝났는지 확인'], ago: 18, doing: 'command', now: ['Four of six are already live.', '여섯 가운데 넷은 이미 나갔습니다.'], from: TOP, by: 'maple' },
  { id: 'c-wren', bot: 'wren', agent: 'cursor', title: ['Check which page items are finished', '화면 쪽 항목이 끝났는지 확인'], ago: 18, doing: 'read', now: ['Reading the notes on the old icons.', '옛 아이콘에 적어 둔 메모를 읽고 있습니다.'], from: TOP, by: 'maple' },
  { id: 'c-moss', bot: 'moss', agent: 'gemini', title: ['Check which test items are finished', '시험 쪽 항목이 끝났는지 확인'], ago: 17, doing: 'blocked', now: ['One test needs a phone we no longer have. Close it?', '시험 하나는 이제 없는 휴대폰이 필요합니다. 닫을까요?'], from: TOP, by: 'maple' }
]
export const handed = (flow: Flow, now: number, lang: Lang): Flow => {
  const say = ([en, ko]: Said) => (lang === 'ko' ? ko : en), pass = ({ id, bot, title, ago, from, by }: One): Pass => ({ id: `p-${id}`, from: by, to: bot, run: null, kind: 'question', title: say(title), body: null, at: now - ago * MIN, job: null, work: from })
  const [top] = WORKS, root: Root | null = top ? { id: top.id, bot: top.bot, title: say(top.title), by: pass(top) } : null
  const works = WORKS.map((one) => ({ bot: one.bot, work: { id: one.id, kind: 'chat', title: say(one.title), agent: one.agent, where: '', dispatch: null, state: 'working', at: now - one.ago * MIN, doing: { kind: one.doing, since: now - MIN }, now: { text: say(one.now), at: now - MIN }, before: null, asked: null, by: pass(one), root: one.id === TOP ? null : root, got: [] } satisfies Work }))
  return { ...flow, groups: flow.groups.map((group, i) => (i ? group : { ...group, told: [{ id: 't-review', bot: 'maple', chat: HOME, text: say(['Close whatever we no longer need.', '이제 필요 없는 건 다 정리해 줘.']), at: now - 23 * MIN, exact: true }], handoffs: [], outside: [], bots: group.bots.map((bot) => ({ ...bot, asks: [], work: works.filter((one) => one.bot === bot.id).map(({ work }) => work) })) })) }
}
