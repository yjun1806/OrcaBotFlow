import { agentIcon } from './agents.js'
import { blocked, moving } from './layout.js'
import { avatar, hostIcon, hostName, nameOf, whereOf } from './bots.js'
import { clock, duration, elapsed, esc } from './util.js'

// 짧은 이름은 접힌 줄에, 긴 이름은 펼친 줄과 도움말에 쓴다.
const DOING = {
  command: ['실행', '명령 실행 중'], edit: ['수정', '파일 고치는 중'], read: ['읽기', '파일 읽는 중'], delegate: ['하위 작업', '맡긴 하위 작업을 기다리는 중'], web: ['검색', '웹에서 찾는 중'], tool: ['도구', '도구 쓰는 중'],
  think: ['생각', '생각하는 중'], background: ['결과 대기', '뒤에서 돌린 명령을 기다리는 중'], wait: ['대기', '다음 지시를 기다리는 중'], blocked: ['막힘', '막혀 있음']
}
const wordsOf = (doing) => (doing ? DOING[doing.kind] ?? DOING.tool : ['상태 모름', '상태를 읽지 못함'])

export const summary = (groups) => {
  const bots = groups.flatMap((group) => group.bots), work = bots.flatMap((bot) => bot.work), run = work.filter(moving).length
  return { bots: bots.filter((bot) => bot.work.some(moving)).length, run, still: work.length - run }
}

const body = (item) => `<p class="body" data-key="body">${esc(item.body) || '본문이 없습니다.'}</p>`
const who = (id) => `<span class="who">${avatar(id, { size: 'tiny' })}<b>${esc(nameOf(id))}</b></span>`
const timer = (doing, now) => (doing?.since ? `<span data-since="${doing.since}">${elapsed(now - doing.since)}</span>` : '')
const step = (item, label, bot, open) => `<li data-key="step-${esc(item.id)}"><button class="row" data-open="${esc(item.id)}" aria-expanded="${open}"><time>${clock(item.at)}</time><span>${item.from === bot ? '' : `${who(item.from)} `}<i class="tag">${label}</i> <span class="subject">${esc(item.title)}</span></span></button>${open ? body(item) : ''}</li>`

/** 마지막 말 뒤에 새 맥락을 받았으면 그 말은 지금이 아니라 지나온 일이다. */
const saying = ({ now: said, got }) => (said && !(said.at && got.at(-1)?.at > said.at) ? said : null)

/** 펼친 작업: 지금 하는 말이 먼저 나오고, 누가 시켰고 그 뒤 무엇을 받았는지가 시간순으로 이어진다. */
const story = (work, bot, state) => {
  const { by, got, before, now: last, asked, at } = work, on = (item) => state.open === item.id, said = saying(work)
  const words = [before, said ? null : last].filter(Boolean).map((item, i) => ({ at: item.at ?? 0, html: `<li data-key="words-${i}"><p class="row"><time>${item.at ? clock(item.at) : ''}</time><span>${esc(item.text)}</span></p></li>` }))
  const start = asked ? [{ at: at ?? 0, html: `<li data-key="asked"><p class="row"><time>${at ? clock(at) : ''}</time><span><i class="tag">${ASKED[asked.kind]}</i> <span class="subject">${esc(asked.text)}</span></span></p></li>` }] : []
  const past = [...start, ...(by ? [{ at: by.at, html: step(by, '시킴', bot, on(by)) }] : []), ...got.map((item) => ({ at: item.at, html: step(item, esc(item.kind), bot, on(item)) })), ...words].sort((a, b) => a.at - b.at)
  return `<div class="story" data-key="story">${said ? `<p class="saying" data-key="saying">${esc(said.text)}</p>` : ''}${past.length ? `<ol data-key="past">${past.map((item) => item.html).join('')}</ol>` : ''}</div>`
}
/** 펼치면 짧은 상태 대신 무엇을 얼마나 하고 있는지 다 적는다. */
const doingNow = (work, now) => `<span class="act full" data-key="full"><b class="state">${wordsOf(work.doing)[1]} ${timer(work.doing, now)}</b>${work.doing?.note ? ` <span>${esc(work.doing.note)}</span>` : ''}${work.at ? ` <span class="for">시작한 지 ${duration(now - work.at)}</span>` : ''}</span>`

const ASKED = { schedule: '예약', direct: '직접 시킴', report: '맡긴 작업의 보고', message: '메시지' }
/** 언제 무엇 때문에 시작했는지. 작업은 시작한 때만, 대화는 예약인지 직접 시킨 일인지도 적는다. */
const origin = ({ at, asked }) => (asked ? [at && clock(at), asked.kind === 'report' ? '보고 받음' : ASKED[asked.kind]].filter(Boolean).join(' ') : at ? `${clock(at)}부터` : '')
const heading = (work, bot) => `<span class="name">${bot ? avatar(bot, { size: 'tiny' }) : ''}${agentIcon(work.agent)}<span class="title" title="${esc(work.title)}">${esc(work.title)}</span>${bot || !origin(work) ? '' : `<time>${origin(work)}</time>`}</span>`

/** 지난 일 한 줄. 언제 누구에게서 갈라졌는지만 그림으로 보이고, 내용은 누르거나 손을 대면 나온다. */
const eventRow = ({ type, id, bot, at, pass }, before, state) => {
  const start = type === 'start', open = start ? state.job === id : state.open === id
  const label = start ? (pass ? `${nameOf(pass.from)} → ${nameOf(bot)}, 작업 시작` : `${nameOf(bot)} 작업 시작`) : `${nameOf(pass.from)} → ${nameOf(bot)}: ${pass.title}`
  return `<article class="event" data-key="${type}-${esc(id)}" data-row="${esc(id)}" ${pass ? `data-pass="${esc(pass.id)}"` : ''}><button ${start ? 'data-job' : 'data-open'}="${esc(id)}" aria-expanded="${open}" aria-label="${esc(`${clock(at)} ${label}`)}" title="${esc(label)}"><time>${before && clock(before.at) === clock(at) ? '' : clock(at)}</time></button>
    ${!start && open ? `<div class="passed" data-key="passed"><p class="route">${who(pass.from)}<i>→</i>${who(pass.to)}<i>${esc(pass.kind)}</i></p><p><b>${esc(pass.title)}</b></p><p class="text">${esc(pass.body)}</p></div>` : ''}</article>`
}

/** 제목이 이미 받은 말이거나 예약의 지시문이면 접힌 줄에 되풀이하지 않는다. */
const newAsk = ({ asked, title }) => asked && asked.kind !== 'schedule' && !asked.text.startsWith(title.replace(/…$/, ''))
/** 지금 하는 일. 봇마다 카드 하나에 모인다. 위에서 갈라진 줄이 이 제목 앞까지 이어진다. */
const jobNow = (work, bot, state, now) => {
  const open = state.job === work.id, [short, long] = wordsOf(work.doing), last = work.got.at(-1)
  const words = saying(work), said = words ? { key: words.text, text: words.text } : last ? { key: last.id, text: `${last.kind}: ${last.title}` } : newAsk(work) ? { key: work.asked.text, text: work.asked.text } : null
  return `<article class="job ${open ? 'open' : ''}" data-key="job-${esc(work.id)}" data-tip="${esc(work.id)}" ${work.by ? `data-pass="${esc(work.by.id)}"` : ''}>
    <button data-job="${esc(work.id)}" aria-expanded="${open}">${heading(work)}${open ? doingNow(work, now) : `<span class="act" data-key="act"><b class="state" title="${long}">${short} ${timer(work.doing, now)}</b>${said ? ` <span class="said" data-key="said-${esc(said.key)}">${esc(said.text)}</span>` : ''}</span>`}</button>
    ${open ? story(work, bot, state) : ''}</article>`
}
const botNow = (lane, state, now) => `<section class="bot" data-key="bot-${esc(lane.id)}" data-lane="${esc(lane.id)}"><h3>${avatar(lane.id, { size: 'small' })}<span>${esc(nameOf(lane.id))}</span>${whereOf(lane.id) == null ? '' : hostIcon(whereOf(lane.id))}</h3>${lane.jobs.map((work) => jobNow(work, lane.id, state, now)).join('')}</section>`

const stillRow = ({ bot, work }, state, now) => {
  const open = state.job === work.id
  return `<article class="rest ${blocked(work) ? 'blocked' : ''}" data-key="rest-${esc(work.id)}"><button data-job="${esc(work.id)}" aria-expanded="${open}">${heading(work, bot)}<span class="state" title="${wordsOf(work.doing)[1]}">${wordsOf(work.doing)[0]} ${timer(work.doing, now)}</span></button>${open ? story(work, bot, state) : ''}</article>`
}

const DAY = 86_400_000
/** 그룹 하나의 타임라인. 위는 언제 누구에게서 갈라졌는지, 「지금」 아래는 실행 중인 봇과 지금 하는 일이다. */
const timeline = (group, layout, state, now, titled) => {
  // 줄이 서로 엇갈리지 않도록 오른쪽 줄의 봇부터 놓는다.
  const { events, lanes, alone, named } = layout, busy = lanes.filter((lane) => lane.jobs.length).reverse(), free = group.bots.filter((bot) => !bot.work.length)
  // 자기 일은 없어도 맡긴 일이 진행 중인 봇은 쉬는 봇과 나눠 보여 준다.
  const given = (id) => group.bots.flatMap((bot) => bot.work).filter((work) => moving(work) && work.by?.from === id).length
  const soon = (bot) => bot.next && bot.next.at > now && bot.next.at - now < DAY
  const asked = free.filter((bot) => given(bot.id)), idle = free.filter((bot) => !given(bot.id))
  const rest = group.bots.flatMap((bot) => bot.work.filter((work) => !moving(work)).map((work) => ({ bot: bot.id, work }))), stuck = rest.filter(({ work }) => blocked(work)), waiting = rest.filter(({ work }) => !blocked(work))
  const faces = [...new Set(waiting.map(({ bot }) => bot))], open = state.waiting.includes(group.id), last = (bot) => `${nameOf(bot.id)}${whereOf(bot.id) == null ? '' : `, ${hostName(whereOf(bot.id))}`}${bot.seen ? `, 마지막 활동 ${duration(now - bot.seen)} 전` : ''}${bot.next ? `, 다음 예약: ${bot.next.title}` : ''}`
  return `${lanes.length ? `<div class="heads named-${named}" data-key="heads">${lanes.map((lane) => `<span data-key="head-${esc(lane.id)}" style="left:${lane.x}px;width:${layout.col}px" title="${esc(nameOf(lane.id))}">${avatar(lane.id, { size: layout.col < 22 ? 'tiny' : 'head' })}${named ? `<b>${esc(nameOf(lane.id))}</b>` : ''}</span>`).join('')}</div>` : ''}
    <svg class="wires" aria-hidden="true" data-key="wires" data-keep></svg>
    ${events.map((event, i) => eventRow(event, events[i - 1], state)).join('')}
    ${lanes.length ? `<p class="now-line" data-key="now-line" style="margin-bottom:${layout.turn}px"><b>지금</b></p>` : ''}
    ${busy.length || alone.length ? [...busy, ...alone].map((lane) => botNow(lane, state, now)).join('') : titled ? '' : '<p class="blank" data-key="blank">지금 일하는 봇이 없습니다.</p>'}
    ${stuck.length || waiting.length || free.length ? `<footer data-key="still">${stuck.map((item) => stillRow(item, state, now)).join('')}
    ${waiting.length ? `<button class="fold" data-key="fold" data-waiting="${esc(group.id)}" aria-expanded="${open}"><span>기다리는 작업 ${waiting.length}건</span>${faces.map((id) => avatar(id, { size: 'tiny' })).join('')}</button>${open ? waiting.map((item) => stillRow(item, state, now)).join('') : ''}` : ''}
    ${asked.length ? `<p class="idle" data-key="asked"><span>일을 맡겨 둔 봇</span>${asked.map((bot) => `<i class="given" data-key="asked-${esc(bot.id)}">${avatar(bot.id, { size: 'tiny' })}${esc(nameOf(bot.id))}, ${given(bot.id)}건 진행 중</i>`).join('')}</p>` : ''}
    ${idle.length ? `<p class="idle" data-key="idle"><span>쉬는 봇</span>${idle.map((bot) => `<i ${soon(bot) ? 'class="given"' : ''} data-key="idle-${esc(bot.id)}" title="${esc(last(bot))}">${avatar(bot.id, { size: 'tiny' })}${soon(bot) ? `${esc(nameOf(bot.id))}, ${clock(bot.next.at)} 예약` : ''}</i>`).join('')}</p>` : ''}</footer>` : ''}`
}

const headingOf = (group, title, folded) => {
  const { bots, run } = summary([group])
  return `<h2 data-key="title"><button data-fold="${esc(group.id)}" aria-expanded="${!folded}"><span class="group-name">${esc(title)}</span><span class="group-now">${run ? `봇 ${bots}개, 작업 ${run}건` : '모두 쉬는 중'}</span></button></h2>`
}
/** 그룹마다 타임라인 하나씩 위아래로 놓는다. 그룹이 하나뿐이면 제목이 없다. */
export const flowView = (groups, state, now) => groups.map(({ group, title, layout }) => {
  const folded = groups.length > 1 && state.folded.includes(group.id)
  return `<section class="group" data-key="group-${esc(group.id)}">${groups.length > 1 ? headingOf(group, title, folded) : ''}${folded ? '' : `<div class="timeline" data-key="flow" data-flow="${esc(group.id)}" style="--text:${layout.text}px">${timeline(group, layout, state, now, groups.length > 1)}</div>`}</section>`
}).join('')
