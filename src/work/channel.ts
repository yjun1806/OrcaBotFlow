// Slack이나 Telegram 같은 외부 채널에서 온 말을 가른다. Orca는 첫 줄에 어디서 누가 썼는지를 적고, 그 아래에 글마다 표지를 달아 <<<와 >>>로 감싼다. 감싼 글은 남이 쓴 것이라 믿지 않는다.
const HEAD = /^\[Orca: [^\n]* · /
const THEIRS = '[Orca: their message]' // 부른 사람이 쓴 글. 스레드의 앞 글이나 답장한 글은 다른 표지로 이보다 먼저 온다
const OWNER = /\(your owner\)(?=\]| · )/, PROXY = 'written for them by' // 주인의 다른 봇이 대신 쓴 글은 주인이 시킨 일이 아니다

type Quote = { label: string; text: string }
/** 감싼 글과 그 표지. 글 안에 >가 이어져 있으면 감싸는 표시가 그보다 길다. 앞부분만 받아 닫는 표시가 없으면 끝까지다. */
const quotesIn = (text: string): Quote[] => {
  const open = /\]\s+(<{3,})(?=\s)/.exec(text), mark = open?.[1]
  if (!open || !mark) return []
  const rest = text.slice(open.index + open[0].length), close = new RegExp(`\\s>{${mark.length}}(?!\\S)`).exec(rest)
  return [{ label: text.slice(text.lastIndexOf('[Orca: ', open.index), open.index + 1), text: rest.slice(0, close?.index).trim() }, ...(close ? quotesIn(rest.slice(close.index + close[0].length)) : [])]
}
/** 외부 채널에서 온 말이면 부른 사람이 쓴 글과, 그 사람이 주인인지. 한꺼번에 온 글은 빈 줄로 잇는다. */
export const channelOf = (text: string): { mine: boolean; text: string } | null => {
  if (!HEAD.test(text)) return null
  const next = text.indexOf('[Orca: ', 1), head = text.slice(0, next < 0 ? undefined : next).split('\n')[0]?.split(/\s+<{3,}/)[0]?.trim() ?? ''
  const quotes = quotesIn(text), theirs = quotes.filter(({ label }) => label === THEIRS), said = theirs.length ? theirs : quotes.filter(({ label }) => label === head)
  return { mine: OWNER.test(head) && !head.includes(PROXY), text: said.map((quote) => quote.text).join('\n\n') }
}
