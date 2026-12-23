// 화면에 내보내기 전에 링크, 이메일, 전화번호, 긴 키 모양, 비밀값 표기를 지운다.
export const LINK = '\uE000' // 화면이 보는 사람의 언어로 바꿔 적는다
type Text = string | null | undefined
const HIDDEN: readonly (readonly [RegExp, string])[] = [
  [/((?:비밀번호|암호|password|passwd|token|토큰|secret|api[ _-]?key)["'`]?\s*[:=]\s*)\S+/gi, '$1…'],
  [/https?:\/\/[^\s)\]>]+/g, LINK],
  [/[\w.+-]+@[\w-]+\.[\w.-]+|[A-Za-z0-9_-]{30,}|0\d{1,2}[- ]?\d{3,4}[- ]?\d{4}/g, '…']
]
const cut = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text)

export const mask = (text: Text, max = 90): string => cut(HIDDEN.reduce((out, [find, put]) => out.replace(find, put), text ?? '').trim(), max)

const unmark = (text: string) => text.replace(/```[\s\S]*?(```|$)/g, ' ').replace(/\[([^\]\n]+)\]\([^)\s]*\)?/g, '$1').replace(/^[ \t]*(#+|[-*]|\d+\.)[ \t]+/gm, '').replace(/\*\*|`/g, '')

/** 봇이 한 말의 첫 문단만 한 줄로 만든다. */
export const spoken = (text: Text, max = 170): string => mask((unmark(text ?? '').trim().split(/\n\s*\n/)[0] ?? '').replace(/\s+/g, ' '), max)
export const bodyOf = (text: Text): string => mask(unmark(text ?? '').replace(/\n{3,}/g, '\n\n'), 1_500)

/** 글자 가운데 한글이 셋 중 하나를 넘으면 한국어로 본다. */
export const korean = (text: Text): boolean => {
  const hangul = (text?.match(/[가-힣]/g) ?? []).length, latin = (text?.match(/[A-Za-z]/g) ?? []).length
  return hangul > 3 && hangul / (hangul + latin) > 0.33
}
export const subject = (text: Text): string => mask((text ?? '').replace(/^(\s*Re:\s*)+/i, ''))
