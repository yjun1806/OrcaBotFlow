import { hide } from './secrets.ts'

type Text = string | null | undefined
const MOST = 20_000 // 화면에는 앞부분만 나가므로 아주 긴 글은 여기까지만 본다
const cut = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).replace(/[\uD800-\uDBFF]$/, '').trimEnd()}…` : text) // 두 칸짜리 글자를 반으로 자르지 않는다

export const mask = (text: Text, max = 90): string => cut(hide((text ?? '').slice(0, MOST)).trim(), max)

/** 꾸밈 표시를 지운다. 비밀값을 묶은 따옴표가 사라지기 전에 먼저 한 번 가린다. */
const unmark = (text: string) => hide(text.slice(0, MOST)).replace(/```[\s\S]*?(```|$)/g, ' ').replace(/\[([^\]\n]+)\]\([^)\s]*\)?/g, '$1').replace(/^[ \t]*(#+|[-*])[ \t]+/gm, '').replace(/\*\*|`/g, '')

/** 봇이 한 말의 첫 문단만 한 줄로 만든다. */
export const spoken = (text: Text, max = 170): string => mask((unmark(text ?? '').trim().split(/\n\s*\n/)[0] ?? '').replace(/\s+/g, ' '), max)
export const bodyOf = (text: Text): string => mask(unmark(text ?? '').replace(/\n{3,}/g, '\n\n'), 1_500)

/** 파일 이름, 코드, 주소. 한국어 문장에도 흔히 섞여 있어 어느 언어인지 가릴 때는 뺀다. */
const CODE = /`[^`]*`|[\w$@./-]*[\w$][._/$-][\w$][\w$@./-]*|\b[a-z]+[A-Z]\w*/g
/** 글자 가운데 한글이 셋 중 하나를 넘으면 한국어로 본다. */
export const korean = (text: Text): boolean => {
  const words = (text ?? '').replace(CODE, ' '), hangul = (words.match(/[가-힣]/g) ?? []).length, latin = (words.match(/[A-Za-z]/g) ?? []).length
  return hangul > 1 && hangul / (hangul + latin) > 0.33
}
export const subject = (text: Text): string => mask((text ?? '').replace(/^(\s*Re:\s*)+/i, ''))
