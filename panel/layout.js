/** 작업의 상태. 기다리거나 막힌 것은 지금 선까지 이어지는 막대로 그리지 않는다. */
const STILL = new Set(['wait', 'blocked'])
export const moving = (work) => !!work.doing && !STILL.has(work.doing.kind)
export const blocked = (work) => work.doing?.kind === 'blocked'

const PASSES = 3 // 지난 일은 짧게, 마지막에 넘긴 것만
// 시각 자리, 카드 안에서 봇 얼굴과 작업 점이 놓이는 줄, 글이 시작하는 자리. 작업이 늘어도 변하지 않는다.
// 줄은 글에서 14px 왼쪽이다. 20px 얼굴의 가운데가 줄에 놓이고 얼굴과 글 사이가 4px이 된다. panel.css의 --text, --gutter와 맞물린다.
const AXIS = 40, RAIL = 54, TEXT = 68
const CABLE = 28 // 「지금」 아래에서 봇 줄이 모이는 묶음의 가장 넓은 폭
// 대화는 시작 시각이 남지 않아 맨 뒤에 둔다.
const byStart = (a, b) => (a.at ?? Infinity) - (b.at ?? Infinity) || 0

/** 「지금」 선 위에 놓일 지난 일. 작업이 갈라져 나온 때와 봇끼리 맥락을 넘긴 때다. 그룹 밖에서 온 일은 화살표 없이 시작점만 둔다. */
const eventsOf = (group) => {
  const known = new Set(group.bots.map((bot) => bot.id)), from = (item) => (item && known.has(item.from) ? item : null)
  const starts = group.bots.flatMap((bot) => bot.work.filter((work) => moving(work) && work.at).map((work) => ({ type: 'start', id: work.id, bot: bot.id, at: work.at, pass: from(work.by) })))
  return [...starts, ...group.handoffs.filter(from).slice(-PASSES).map((item) => ({ type: 'pass', id: item.id, bot: item.to, at: item.at, pass: item }))].sort(byStart)
}

const widthOf = (word) => [...word].reduce((sum, char) => sum + (/[ᄀ-ᇿ⺀-힯豈-﫿＀-￯]/.test(char) ? 11.5 : 7), 0)
/** 이름이 칸 안에 몇 줄로 들어가는지. 두 줄에도 안 들어가면 0이고, 그때는 얼굴만 보인다. */
const linesOf = (name, room) => {
  const lines = name.split(' ').reduce((out, word) => {
    const joined = out.length ? `${out.at(-1)} ${word}` : word
    return out.length && widthOf(joined) <= room ? [...out.slice(0, -1), joined] : [...out, word]
  }, [])
  return lines.length <= 2 && lines.every((line) => widthOf(line) <= room) ? lines.length : 0
}

/** 그룹 안에서 일이나 맥락을 주고받은 봇. 나머지는 혼자 일하는 봇이라 그래프에 줄을 두지 않는다. */
const linkedIn = (group) => {
  const known = new Set(group.bots.map((bot) => bot.id)), given = group.bots.flatMap((bot) => bot.work.filter((work) => moving(work) && known.has(work.by?.from)).flatMap((work) => [bot.id, work.by.from]))
  return new Set([...given, ...group.handoffs.filter((item) => known.has(item.from)).flatMap((item) => [item.from, item.to])])
}

/** 봇마다 줄은 하나다. 위에서는 전체 폭을 고르게 나눠 갖고, 「지금」 아래에서는 왼쪽 묶음으로 모인다. 순서는 사용자가 고른 순서다. */
export const layoutOf = (group, width, nameOf) => {
  const linked = linkedIn(group), events = eventsOf(group).filter((event) => linked.has(event.bot)), jobs = new Map(group.bots.map((bot) => [bot.id, bot.work.filter(moving).sort(byStart)]))
  const seen = new Set(events.flatMap((event) => [event.bot, event.pass?.from]))
  const ids = group.bots.map((bot) => bot.id).filter((id) => linked.has(id) && (seen.has(id) || jobs.get(id).length))
  const busy = ids.filter((id) => jobs.get(id).length), col = (width - AXIS) / Math.max(1, ids.length), pitch = Math.min(6, CABLE / Math.max(1, busy.length - 1))
  const lanes = ids.map((id, i) => ({ id, x: AXIS + col * (i + 0.5), jobs: jobs.get(id), cable: 2 + busy.indexOf(id) * pitch, level: 10 + busy.indexOf(id) * pitch }))
  const alone = group.bots.filter((bot) => !linked.has(bot.id) && jobs.get(bot.id).length).map(({ id }) => ({ id, jobs: jobs.get(id) })), text = ids.length ? TEXT : TEXT - AXIS + 4
  const lines = ids.map((id) => linesOf(nameOf(id), col - 6))
  return { events, lanes, alone, col, text, rail: text - TEXT + RAIL, named: lines.every(Boolean) ? Math.max(0, ...lines) : 0, turn: busy.length ? 8 + (busy.length - 1) * pitch : 0, lane: (id) => lanes.find((lane) => lane.id === id) }
}
