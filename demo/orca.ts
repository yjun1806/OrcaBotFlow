import type { Lang } from '../src/types.ts'
import { crowd, crowdOf } from './crowd.ts'
import { limited } from './limits.ts'
import { FACES, faceOf, sample } from './sample.ts'

// Orca 없이 화면을 띄우는 모의 기능. 주소에 ?lang=ko&theme=dark&first 를 붙여 바꿔 본다. &crowd는 봇 여덟이, &crowd=20은 스물이 한꺼번에 일하는 화면이고, &limit은 일부가 사용 한도에 걸린 화면, &limit=open은 계정을 바꾸어 그 일부가 풀린 화면이다.
const query = new URLSearchParams(location.search), lang: Lang = query.get('lang') === 'ko' ? 'ko' : 'en', theme = query.get('theme') === 'dark' ? 'dark' : 'light'
const COLORS = {
  light: { background: '#fff', foreground: '#0a0a0a', muted: '#f5f5f5', 'muted-foreground': '#696969', border: '#e5e5e5' },
  dark: { background: '#0a0a0a', foreground: '#f0f0f0', muted: '#262626', 'muted-foreground': '#acacac', border: '#ffffff12' }
}
for (const [name, value] of Object.entries(COLORS[theme])) document.documentElement.style.setProperty(`--orca-${name}`, value)
document.documentElement.classList.add(theme)
document.documentElement.style.colorScheme = theme

const many = query.has('crowd') ? Number(query.get('crowd')) || 8 : 0
const { roster, groups, flow } = many ? crowd(Date.now(), many, lang) : sample(lang, Date.now()), faces = many ? Object.fromEntries(crowdOf(many).map(([id, , color], i) => [id, faceOf(color, i)])) : FACES, kept = new Map<string, unknown>(query.has('first') ? [] : [['groups', groups]])
type Input = { id: string; groups: typeof groups }
const answers: Record<string, (input: Input) => unknown> = {
  'bots.list': () => roster, 'bots.face': ({ id }) => faces[id] ?? { image: null, emoji: null }, 'flow.last': () => null, 'flow.read': (input) => (query.has('limit') ? limited(flow(input.groups), Date.now(), query.get('limit') === 'open') : flow(input.groups)), 'chat.open': () => ({ opened: true })
}
Object.assign(window, {
  orca: {
    locale: lang, storage: { get: async (key: string) => kept.get(key) ?? null, set: async (key: string, value: unknown) => { kept.set(key, value) } },
    plugin: { request: async (name: string, input: Input) => { const answer = answers[name]; if (!answer) throw new Error(`모르는 요청: ${name}`); return structuredClone(answer(input)) } }
  }
})
