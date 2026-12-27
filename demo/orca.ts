import type { Lang } from '../src/types.ts'
import { crowd, crowdOf } from './crowd.ts'
import { handed } from './handed.ts'
import { limited } from './limits.ts'
import { FACES, faceOf, sample } from './sample.ts'
import { failureOf, sceneOf } from './states.ts'

// Orca 없이 화면을 띄우는 모의 기능. 주소에 ?lang=ko&theme=dark&first 를 붙여 바꿔 본다. &view=work는 업무별 보기다. &crowd는 봇 여덟이, &crowd=20은 스물이 한꺼번에 일하는 화면이고, &limit은 일부가 사용 한도에 걸린 화면, &limit=open은 계정을 바꾸어 그 일부가 풀린 화면이다. &handed는 대화에서 대화로 넘긴 일이 묶인 화면이다(handed.ts). &state=idle처럼 붙이면 처음 쓰거나 무언가 잘못된 화면이 나온다(states.ts).
const query = new URLSearchParams(location.search), lang: Lang = query.get('lang') === 'ko' ? 'ko' : 'en', theme = query.get('theme') === 'dark' ? 'dark' : 'light'
const COLORS = {
  light: { background: '#fff', foreground: '#0a0a0a', muted: '#f5f5f5', 'muted-foreground': '#696969', border: '#e5e5e5' },
  dark: { background: '#0a0a0a', foreground: '#f0f0f0', muted: '#262626', 'muted-foreground': '#acacac', border: '#ffffff12' }
}
for (const [name, value] of Object.entries(COLORS[theme])) document.documentElement.style.setProperty(`--orca-${name}`, value)
document.documentElement.classList.add(theme)
document.documentElement.style.colorScheme = theme

const many = query.has('crowd') ? Number(query.get('crowd')) || 8 : 0
const { roster, groups, flow } = many ? crowd(Date.now(), many, lang) : sample(lang, Date.now()), faces = many ? Object.fromEntries(crowdOf(many).map(([id, , color], i) => [id, faceOf(color, i)])) : FACES, scene = query.get('state'), kept = new Map<string, unknown>(query.has('first') || scene === 'zero' ? [] : [['groups', groups], ['view', query.get('view')]])
const may = (name: string) => { const error = failureOf(scene, name); if (error) throw error }
type Input = { id: string; groups: typeof groups }
const answers: Record<string, (input: Input) => unknown> = {
  'bots.list': () => (scene === 'zero' ? { ...roster, bots: [] } : roster), 'bots.face': ({ id }) => faces[id] ?? { image: null, emoji: null }, 'flow.last': () => null, 'flow.read': (input) => (query.has('handed') ? handed(flow(input.groups), Date.now(), lang) : query.has('limit') ? limited(flow(input.groups), Date.now(), query.get('limit') === 'open') : sceneOf(flow(input.groups), scene)), 'chat.open': () => ({ opened: true })
}
Object.assign(window, {
  orca: {
    locale: lang, storage: { get: async (key: string) => { may('get'); return kept.get(key) ?? null }, set: async (key: string, value: unknown) => { may('set'); kept.set(key, value) } },
    plugin: { request: async (name: string, input: Input) => { may(name); const answer = answers[name]; if (!answer) throw new Error(`모르는 요청: ${name}`); return structuredClone(answer(input)) } }
  }
})
