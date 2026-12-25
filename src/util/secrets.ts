// 화면에 내보내기 전에 링크, 연락처, 비밀값을 지운다. 놓치는 것보다 조금 더 지우는 쪽이 낫지만, 평범한 문장은 남긴다.
export const LINK = '\uE000' // 화면이 보는 사람의 언어로 바꿔 적는다

const PASS = '비밀번호|비번|암호|패스워드|password|passwd|passphrase|passcode|pwd|pw|パスワード|密码|密碼|contraseña|senha|passwort|kennwort|mot de passe|пароль'
const CODE = '인증 ?번호|인증 ?코드|복구 ?코드|2fa(?: ?(?:code|코드))?|otp|(?:verification|security|login|recovery|backup) code|認証コード|验证码|驗證碼'
const KEY = '(?:access|auth|refresh|api|bot)?[ _-]?token|토큰|(?:client[ _-]?)?secret|credentials?|(?:api|access|account|private|secret|encryption)[ _-]?key'
const TAIL = '(?:s|[_-]?\\d{1,3}|[_-]\\w{1,20})?' // password2, TOKEN_PROD. tokenizer 같은 다른 낱말은 아니다
const EAST = '가-힣ぁ-ヶ一-龥', STOP = '(?=[\\s,;:)}|\\]]|\\.(?:\\s|$)|$)'
const WORDS = 'stored|set|missing|required|optional|hidden|none|null|undefined|true|false|invalid|expired|expires|string|text|varchar|number|integer|boolean|bytes|uuid|unknown|any|(?:aes|rsa|sha|ed)-?\\d{1,5}(?:-\\w{2,8})?' // 값이 아니라 값의 상태나 종류를 적은 말
const FOLDER = '~?(?:/[a-z._-]{1,60}){2,12}/?(?=[\\s,;)]|$)|(?<=\\bpwd["\'`*\\s:=：]{1,8})~?/[\\w.-]+(?:/|\\s|$)' // pwd는 폴더 이름이 오는 때가 많다
const QUOTED = '"[^"\\n]*"|\'[^\'\\n]*\'|`[^`\\n]*`', BARE = `(?![^\\s\\d]{0,60}[${EAST}]|[!-~]{0,3}[${EAST}]|${FOLDER}|(?:${WORDS})${STOP}|(?<=tokens["'\`*\\s:=：]{1,8})[\\d,.]+[km]?${STOP})[^\\s}]+` // 한글이나 한자가 이어지거나 폴더 이름이거나 흔한 말이거나 쓴 토큰의 수이면 값이 아니라 설명이다
const FILE = '(?:[\\w.-]{1,60}/){0,8}[\\w-]{1,60}\\.(?:md|txt|json|ya?ml|toml|env|[cm]?[jt]sx?|py|go|rs|rb|java|kt|swift|sh|sql|html|css|csv|pdf|docx?|xlsx?|png)(?=[\\s,)]|$)'
const IS = '["\'`*]{0,3}\\s{0,3}[:=：]\\*{0,2}\\s{0,3}' // 「**비밀번호:** …」처럼 꾸밈이 끼어 있어도 본다
const BE = '(?:(?:は|が|是|为|為)\\s{0,3}|(?: ?값)?(?:는|은|가|이|를)?(?: (?:is|es|ist|est))?\\s{1,3})' // 「…는」, 「… is」처럼 값 앞에 오는 말
const flag = (source: string, flags = 'gi') => new RegExp(source, flags)

const named = (text: string) => { const words = text.split(/(?=[A-Z])/); return !/\d/.test(text) && words.length > 2 && text.length / words.length >= 4 } // 낱말마다 대문자로 시작하는 긴 함수 이름
const long = (text: string) => (named(text) ? text : /[A-Za-z0-9]{30,}/.test(text) || (/\d/.test(text) && /[A-Za-z0-9]{16,}/.test(text)) ? '…' : text) // 낱말을 이은 가지 이름은 남긴다
type Rule = readonly [RegExp, string | ((found: string) => string)]
// 되풀이 수를 정해 두지 않으면 아주 긴 한 덩어리 글에서 몇 초씩 걸린다.
const RULES: readonly Rule[] = [
  [/-----BEGIN [A-Z ]{0,30}PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]{0,30}-----|$)/g, '…'],
  [flag(`((?:authorization|x-api-key)["']?\\s{0,3}[:=：]\\s{0,3}["']?(?:(?:basic|bearer|token)\\s+)?)[!-~]+`), '$1…'],
  [flag(`((?:${PASS}|${CODE}|${KEY})${TAIL}${IS})(?:${QUOTED}|${BARE})`), '$1…'], // DB_PW=…, "password": "…"
  [flag(`((?:${PASS}|${CODE}|${KEY})\\s{0,3}\\|\\s{0,3})${BARE}`), '$1…'], // 표의 칸
  [flag(`((?:seed|recovery|mnemonic|secret) phrase${IS})[^\\n]+`), '$1…'],
  [flag(`((?:set-)?cookie["']?\\s{0,3}[:=]\\s{0,3})(?=[^\\n]{0,80}=)[^\\n"']+`), '$1…'],
  [flag(`((?:\\w{1,20}[_-]pass|패스)${IS})(?:${QUOTED}|(?!\\d{1,4}(?:\\D|$))${BARE})`), '$1…'], // DB_PASS=…. 「test_pass: 48」은 시험 결과다
  [flag(`(--?(?:${PASS}|${KEY})[ =])(?:${QUOTED}|[^\\s]+)`), '$1…'], // --token …
  [flag(`((?:${PASS}|${CODE})${BE})(?=[!-~]{0,60}\\d)[!-~]{4,}`), '$1…'], // 비밀번호는 …, password is …
  [flag(`((?:${PASS})(?:는|은|이)?\\s{1,3})(?!${FILE})[!-~]{10,}(?=\\s{0,2}(?:입니다|이에요|예요|이야|야|이고|으로|로)(?:[\\s.,]|$))`), '$1…'], // 비밀번호는 (숫자 없는 말) 입니다
  [flag(`((?:${CODE})(?:는|은|이)?)\\d{4,}`), '$1…'], [/(\bPIN(?: ?번호)?(?:는|은|이)?(?: is)?[ :=]{1,4})\d{4,8}\b(?![.\-년월일자건개명회원%])/gi, '$1…'],
  [flag(`((?:${KEY}|bearer)${BE})(?=[!-~]{0,200}\\d)(?=[!-~]{0,200}[a-z])[!-~]{6,}`), '$1…'],
  [/((?:^|\s)(?:-u|--user)\s+[^\s:]{1,80}:)\S+/g, '$1…'], // curl -u 이름:…
  [/(\bmysql\w{0,10}\b[^\n]{0,200}?\s-p)\S+/g, '$1…'], [/(\b(?:docker|podman|nerdctl|buildah|skopeo|oras|registry|az|cf|oc)\s{1,3}login\b[^\n]{0,200}?\s-p[ =]?)\S+/g, '$1…'], // docker login -p …
  [/(?<![\w-])[\w-]{23,28}\.[\w-]{6,7}\.[\w-]{27,}/g, '…'], [/(?<![\w/+.-])(?=[A-Za-z/+]{0,39}\d)(?=[a-z\d/+]{0,39}[A-Z])(?=[A-Z\d/+]{0,39}[a-z])[\w/+]{40}(?![\w/+=.-])/g, '…'], // Discord 봇의 토큰, AWS의 비밀 키
  [/\b(?:sk|rk|pk|xox[abeprs]|glpat|shp[a-z]{2})[-_](?=[\w-]{0,200}\d)[\w-]{8,}|\b(?:gh[oprsu]|github_pat|npm|hf)_(?=\w{0,200}\d)\w{8,}|\b(?:AKIA|ASIA)[A-Z0-9]{12,}|\bAIza[\w-]{20,}|\bGOCSPX-[\w-]{10,}|\bSG\.[\w-]{10,}\.[\w-]{10,}|\bxapp-[\w-]{8,}|\beyJ[\w-]{5,600}\.[\w-]+(?:\.[\w-]*)?/g, '…'], // 앞머리로 알아볼 수 있는 키
  [/\b[a-z][a-z0-9+.-]{0,20}:\/\/[^\s)\]>"'`]+|\bwww\.[^\s)\]>"'`]+/gi, LINK],
  [/[\w.+-]{1,64}@[\w-]+\.[\w.-]+/g, '…'],
  [/[A-Za-z0-9_-]{30,}/g, long],
  [/\b\d{6}-[1-4]\d{6}\b/g, '…'], // 주민등록번호
  [/\b\d{3}-\d{2}-\d{4}\b|\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,7}(?: ?[A-Z0-9]{1,3})?\b/g, '…'], // 미국 사회보장번호, 국제 계좌번호
  [/\+\d(?:[- .()]{0,2}\d){8,14}\b/g, '…'], // 나라 번호가 붙은 전화번호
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
