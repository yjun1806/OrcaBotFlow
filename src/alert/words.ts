import type { Lang } from '../types.ts'

// 화면 밖에서 쓰는 말. 화면을 열기 전에도 필요해 작업자가 따로 가진다.
type Words = { link: string; count: (n: number) => string; title: (bot: string) => string; more: (n: number) => string }
const WORDS: Record<Lang, Words> = {
  ko: { link: '(링크)', count: (n) => `내 답 필요 ${n}건`, title: (bot) => `${bot} · 내 답 필요`, more: (n) => `그 밖에 ${n}건` },
  en: { link: '(link)', count: (n) => `${n} need${n === 1 ? 's' : ''} you`, title: (bot) => `${bot} needs your answer`, more: (n) => `and ${n} more` }
}
export const wordsFor = (lang: Lang): Words => WORDS[lang]
/** 화면이 알려 준 언어가 없으면 이 컴퓨터의 언어를 따른다. */
export const langOf = (saved: unknown, locale = Intl.DateTimeFormat().resolvedOptions().locale): Lang => (saved === 'ko' || saved === 'en' ? saved : locale.startsWith('ko') ? 'ko' : 'en')
