// 화면에 내보내기 전에 링크, 연락처, 비밀값을 지운다. 놓치는 것보다 조금 더 지우는 쪽이 낫지만, 평범한 문장은 남긴다.
export const LINK = '\uE000' // 화면이 보는 사람의 언어로 바꿔 적는다

const PASS = '비밀번호|비번|암호|패스워드|password|passwd|passphrase|pwd|pw'
const CODE = '인증 ?번호|인증 ?코드|otp|(?:verification|security|login) code'
const KEY = '(?:access|auth|refresh|api|bot)?[ _-]?token|토큰|(?:client[ _-]?)?secret|credentials?|(?:api|access|private|secret|encryption)[ _-]?key'
const TAIL = '(?:s|[_-]?\\d{1,3}|[_-]\\w{1,20})?' // password2, TOKEN_PROD. tokenizer 같은 다른 낱말은 아니다
const QUOTED = '"[^"\\n]*"|\'[^\'\\n]*\'|`[^`\\n]*`', BARE = '(?!\\S*[가-힣])[^\\s}]+' // 한글이 섞였으면 값이 아니라 설명이다
const IS = '["\'`*]{0,3}\\s{0,3}[:=：]\\*{0,2}\\s{0,3}' // 「**비밀번호:** …」처럼 꾸밈이 끼어 있어도 본다
const flag = (source: string, flags = 'gi') => new RegExp(source, flags)

const long = (text: string) => (/[A-Za-z0-9]{30,}/.test(text) || (/\d/.test(text) && /[A-Za-z0-9]{16,}/.test(text)) ? '…' : text) // 낱말을 이은 가지 이름은 남긴다
type Rule = readonly [RegExp, string | ((found: string) => string)]
// 되풀이 수를 정해 두지 않으면 아주 긴 한 덩어리 글에서 몇 초씩 걸린다.
const RULES: readonly Rule[] = [
  [/-----BEGIN [A-Z ]{0,30}PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]{0,30}-----|$)/g, '…'],
  [flag(`((?:authorization|x-api-key)["']?\\s{0,3}[:=：]\\s{0,3}["']?(?:(?:basic|bearer|token)\\s+)?)[!-~]+`), '$1…'],
  [flag(`((?:${PASS}|${CODE}|${KEY})${TAIL}${IS})(?:${QUOTED}|${BARE})`), '$1…'], // DB_PW=…, "password": "…"
  [flag(`(\\w{1,20}[_-]pass${IS})(?:${QUOTED}|(?!\\d{1,4}(?:\\D|$))${BARE})`), '$1…'], // DB_PASS=…. 「test_pass: 48」은 시험 결과다
  [flag(`(--?(?:${PASS}|${KEY})[ =])(?:${QUOTED}|[^\\s]+)`), '$1…'], // --token …
  [flag(`((?:${PASS}|${CODE})(?:는|은|가|이|를)?(?: is)?\\s{1,3})(?=[!-~]{0,60}\\d)[!-~]{4,}`), '$1…'], // 비밀번호는 …, password is …
  [flag(`((?:${KEY}|bearer)(?:는|은|가|이|를)?(?: is)?\\s{1,3})(?=[!-~]{0,200}\\d)(?=[!-~]{0,200}[a-z])[!-~]{6,}`), '$1…'],
  [/((?:^|\s)(?:-u|--user)\s+[^\s:]{1,80}:)\S+/g, '$1…'], // curl -u 이름:…
  [/(\bmysql\w{0,10}\b[^\n]{0,200}?\s-p)\S+/g, '$1…'],
  [/\b(?:sk|rk|pk|xox[abeprs]|glpat|shp[a-z]{2})[-_](?=[\w-]{0,200}\d)[\w-]{8,}|\b(?:gh[oprsu]|github_pat|npm|hf)_(?=\w{0,200}\d)\w{8,}|\b(?:AKIA|ASIA)[A-Z0-9]{12,}|\bAIza[\w-]{20,}|\beyJ[\w-]{5,}\.[\w-]+(?:\.[\w-]*)?/g, '…'], // 앞머리로 알아볼 수 있는 키
  [/\b[a-z][a-z0-9+.-]{0,20}:\/\/[^\s)\]>"'`]+|\bwww\.[^\s)\]>"'`]+/gi, LINK],
  [/[\w.+-]{1,64}@[\w-]+\.[\w.-]+/g, '…'],
  [/[A-Za-z0-9_-]{30,}/g, long],
  [/\b\d{6}-[1-4]\d{6}\b/g, '…'], // 주민등록번호
  [/\b[3-6]\d{3}([- ]?)\d{4}\1\d{4}\1\d{4}\b|\b3[47]\d{2}[- ]\d{6}[- ]\d{5}\b/g, '…'], // 카드 번호
  [/(?<![\d.])(?:\+\d{1,3}[- .]?\(?\d{1,4}\)?|\(?0\d{1,2}\)?|\(\d{3}\))[- .]?\d{3,4}[- .]?\d{4}\b|\b\d{3}-\d{3,4}-\d{4}\b/g, '…'] // 전화번호
]
const clean = (text: string): string => RULES.reduce((out, [find, put]) => (typeof put === 'string' ? out.replace(find, put) : out.replace(find, put)), text)
const SHORT = 2_000, KEEP = 3_000 // 목록을 읽을 때마다 같은 제목이 다시 온다
const plain = new Set<string>() // 가릴 것이 없던 글. 가린 글의 원문은 기억하지 않는다. 커서 매번 사본을 만들지 않고 그 자리에서 고친다
export const hide = (text: string): string => {
  if (plain.has(text)) return text
  const out = clean(text)
  if (out !== text || text.length > SHORT) return out
  if (plain.size >= KEEP) for (const old of [...plain].slice(0, KEEP / 2)) plain.delete(old)
  plain.add(text)
  return out
}
