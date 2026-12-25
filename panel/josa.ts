// 이름 뒤에 붙는 「이」와 「가」. 봇의 이름은 사용자가 짓는 것이라 한글, 영어, 숫자가 모두 온다.
const HANGUL = 0xac00, LAST = 0xd7a3, ENDS = 28
/** 한글은 받침으로, 숫자는 읽는 소리로, 영어는 끝소리로 가린다. 영어는 L, M, N, NG로 끝날 때만 받침이 생긴다. */
export const subjectMark = (name: string): '이' | '가' => {
  const text = name.trim(), code = text.codePointAt(text.length - 1) ?? 0
  if (code >= HANGUL && code <= LAST) return (code - HANGUL) % ENDS ? '이' : '가'
  return /[013678]$|(?:[lmn]e?|ng)$/i.test(text) ? '이' : '가'
}
