// 화면에 내보내기 전에 링크, 이메일, 전화번호, 긴 키 모양, 비밀값 표기를 지운다.
export const LINK = '\uE000' // 화면이 보는 사람의 언어로 바꿔 적는다
type Text = string | null | undefined
const NAMES = '비밀번호|비번|암호|패스워드|인증번호|password|passwd|passphrase|pwd|\\w{1,20}[_-]pass|token|토큰|secret|credentials?|(?:api|access|private|secret|encryption)[ _-]?key'
const VALUE = '(?:"[^"\\n]*"|\'[^\'\\n]*\'|`[^`\\n]*`|[^\\s,}]+)' // 따옴표로 묶였으면 여러 낱말이어도 전체
// 되풀이 수를 정해 두지 않으면 아주 긴 한 덩어리 글에서 몇 초씩 걸린다.
const HIDDEN: readonly (readonly [RegExp, string])[] = [
  [new RegExp(`((?:${NAMES})\\w*["'\`]?\\s*[:=]\\s*)${VALUE}`, 'gi'), '$1…'], // DB_PASS=…, "password": "…"
  [new RegExp(`(--?(?:${NAMES})[ =])${VALUE}`, 'gi'), '$1…'], // --token …
  [/((?:비밀번호|비번|암호|패스워드|인증번호)(?:는|은|가|이|를)?\s+)[!-~]{4,}/g, '$1…'], // 비밀번호는 …
  [/\b(bearer\s+)[\w.~+/=-]{6,}/gi, '$1…'],
  [/\b(?:sk|rk|pk|xox[abeprs]|glpat|shp[a-z]{2})[-_][\w-]{8,}|\b(?:gh[oprsu]|github_pat|npm|hf)_\w{8,}|\b(?:AKIA|ASIA)[A-Z0-9]{12,}|\bAIza[\w-]{20,}/g, '…'], // 앞머리로 알아볼 수 있는 키
  [/\b[a-z][a-z0-9+.-]{0,20}:\/\/[^\s)\]>"'`]+|\bwww\.[^\s)\]>"'`]+/gi, LINK],
  [/[\w.+-]{1,64}@[\w-]+\.[\w.-]+|[A-Za-z0-9_-]{30,}/g, '…'],
  [/\b\d{6}-[1-4]\d{6}\b/g, '…'], // 주민등록번호
  [/(?:\+\d{1,3}[- .]?)?\(?\b0?\d{2,3}\)?[- .]\d{3,4}[- .]\d{4}\b|\b0\d{8,10}\b/g, '…'] // 전화번호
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
