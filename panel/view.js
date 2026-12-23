import { agentIcon } from './agents.js'
import { blocked, moving } from './layout.js'
import { avatar, hostIcon, hostName, nameOf, tone, whereOf } from './bots.js'
import { clock, duration, elapsed, esc, icon } from './util.js'
import { t } from './words.js'

const wordsOf = (doing) => (doing ? t.doing[doing.kind] ?? t.doing.tool : t.doing.unknown)
const titleOf = (work) => work.title || (work.home ? t.homeChat : t.untitled)
const kindOf = (item) => t.kinds[item.kind] ?? t.kinds.news

export const summary = (groups) => {
  const bots = groups.flatMap((group) => group.bots), work = bots.flatMap((bot) => bot.work), run = work.filter(moving).length
  return { bots: bots.filter((bot) => bot.work.some(moving)).length, run, still: work.length - run, needs: bots.flatMap((bot) => bot.asks ?? []).length }
}

const body = (item) => `<p class="body" data-key="body">${esc(item.body) || t.noBody}</p>`
const who = (id) => `<span class="who">${avatar(id, { size: 'tiny' })}<b>${esc(nameOf(id))}</b></span>`
const timer = (doing, now) => (doing?.since ? `<span data-since="${doing.since}">${elapsed(now - doing.since)}</span>` : '')
const step = (item, label, bot, open) => `<li data-key="step-${esc(item.id)}"><button class="row" data-open="${esc(item.id)}" aria-expanded="${open}"><time>${clock(item.at)}</time><span>${item.from === bot ? '' : `${who(item.from)} `}<i class="tag">${label}</i> <span class="subject">${esc(item.title)}</span></span></button>${open ? body(item) : ''}</li>`

/** 마지막 말 뒤에 새 맥락을 받았으면 그 말은 지금이 아니라 지나온 일이다. */
const saying = ({ now: said, note, got }) => {
  const last = note && !(said?.at > note.at) ? note : said // 봇이 남긴 진행 메모가 더 새것이면 그것을 보여 준다
  return last && !(last.at && got.at(-1)?.at > last.at) ? last : null
}

/** 펼친 작업: 지금 하는 말이 먼저 나오고, 누가 시켰고 그 뒤 무엇을 받았는지가 시간순으로 이어진다. */
const story = (work, bot, state) => {
  const { by, got, before, now: last, note, asked, at } = work, on = (item) => state.open === item.id, said = saying(work)
  const words = [before, said === last ? null : last, note && said !== note ? { ...note, tag: t.note } : null].filter(Boolean).map((item, i) => ({ at: item.at ?? 0, html: `<li data-key="words-${i}"><p class="row"><time>${item.at ? clock(item.at) : ''}</time><span>${item.tag ? `<i class="tag">${item.tag}</i> ` : ''}${esc(item.text)}</span></p></li>` }))
  const start = asked ? [{ at: at ?? 0, html: `<li data-key="asked"><p class="row"><time>${at ? clock(at) : ''}</time><span><i class="tag">${t.asked[asked.kind]}</i> <span class="subject">${esc(asked.text)}</span></span></p></li>` }] : []
  const past = [...start, ...(by ? [{ at: by.at, html: step(by, t.given, bot, on(by)) }] : []), ...got.map((item) => ({ at: item.at, html: step(item, kindOf(item), bot, on(item)) })), ...words].sort((a, b) => a.at - b.at)
  return `<div class="story fade" data-key="story">${said ? `<p class="saying" data-key="saying">${esc(said.text)}</p>` : ''}${past.length ? `<ol data-key="past">${past.map((item) => item.html).join('')}</ol>` : ''}${work.kind === 'chat' && !work.home ? `<button class="chip" data-key="talk" ${talkTo(state, bot, work.id)}>${icon('chat')}${t.openThis}</button>` : ''}</div>`
}
/** 펼치면 짧은 상태 아래에 무엇을 얼마나 하고 있는지 다 적는다. */
const doingNow = (work, now) => `<span class="act full" data-key="full"><b class="state">${wordsOf(work.doing)[1]}</b>${work.doing?.note ? ` <span>${esc(work.doing.note)}</span>` : ''}${work.at ? ` <span class="for" data-for="${work.at}">${t.running(duration(now - work.at))}</span>` : ''}</span>`

/** 언제 무엇 때문에 시작했는지. 작업은 시작한 때만, 대화는 예약인지 직접 시킨 일인지도 적는다. */
const origin = ({ at, asked }) => (asked ? [at && clock(at), asked.kind === 'report' ? t.reported : t.asked[asked.kind]].filter(Boolean).join(' ') : at ? t.since(clock(at)) : '')
/** 제목 줄. 왼쪽에 무엇을, 오른쪽 끝에 지금 어떻게를 둔다. 줄마다 상태가 같은 자리에 놓여 훑어보기 쉽다. */
const status = (work, now) => `<b class="state" title="${wordsOf(work.doing)[1]}">${wordsOf(work.doing)[0]} ${timer(work.doing, now)}</b>`
const heading = (work, bot, now) => `<span class="name">${bot ? avatar(bot, { size: 'tiny', named: true }) : ''}${agentIcon(work.agent)}<span class="title" title="${esc(titleOf(work))}">${esc(titleOf(work))}</span>${status(work, now)}</span>`

const passed = (pass) => `<p class="route">${who(pass.from)}<i>→</i>${who(pass.to)}<i>${kindOf(pass)}</i></p><p><b>${esc(pass.title)}</b></p><p class="text">${esc(pass.body)}</p>`
/** 내가 봇에게 한 말. 말풍선의 꼬리가 그 말을 받은 봇의 줄을 가리킨다. 누르면 전문이 나온다. */
const toldRow = ({ id, bot, text }, time, layout, state) => `<article class="told fade" data-key="told-${esc(id)}" style="--to:${layout.lane(bot).x}px"><time>${time}</time><button data-open="${esc(id)}" aria-expanded="${state.open === id}" title="${esc(`${t.told(nameOf(bot))}: ${text}`)}">${icon('person')}<span class="subject">${esc(text)}</span></button></article>`
/** 앞줄과 같은 시각은 비운다. 언제 한 말인지 모르면 시각 없이 순서만 지킨다. */
const timesOf = (rows) => rows.reduce(({ times, last }, { at, type, events }) => {
  const time = type === 'told' && !events[0].exact ? '' : clock(at)
  return { times: [...times, time === last ? '' : time], last: time || last }
}, { times: [], last: '' }).times
/** 지난 일 한 줄. 언제 누구에게서 갈라졌는지만 그림으로 보이고, 내용은 누르거나 손을 대면 나온다. 같은 분에 같은 봇이 보낸 것은 한 줄에 모인다. */
const eventRow = ({ type, id, at, events }, time, state) => {
  const start = type === 'start', open = events.some((event) => (start ? state.job : state.open) === event.id), passes = events.flatMap((event) => (event.pass ? [event.pass] : []))
  const label = events.map(({ bot, pass }) => (start ? (pass ? t.startedBy(nameOf(pass.from), nameOf(bot)) : t.started(nameOf(bot))) : `${nameOf(pass.from)} → ${nameOf(bot)}: ${pass.title}`)).join(', ')
  const dots = start ? new Set(events.map((event) => event.bot)).size : 0, gives = new Set(events.filter((event) => event.pass).map((event) => event.bot)).size
  return `<article class="event fade" data-key="${type}-${esc(id)}" data-row="${esc(id)}" data-dots="${dots}" data-gives="${gives}" ${passes.length ? `data-pass="${esc(passes.map((pass) => pass.id).join(' '))}"` : ''}><button ${start ? 'data-job' : 'data-open'}="${esc(id)}" aria-expanded="${open}" aria-label="${esc(`${clock(at)} ${label}`)}" title="${esc(label)}"><time>${time}</time></button>
    ${!start && open ? `<div class="passed fade" data-key="passed">${passes.map(passed).join('')}</div>` : ''}</article>`
}

/** 제목이 이미 받은 말이거나 예약의 지시문이면 접힌 줄에 되풀이하지 않는다. */
const newAsk = ({ asked, title }) => asked && asked.kind !== 'schedule' && !asked.text.startsWith(title.replace(/…$/, ''))
/** 지금 하는 일. 봇마다 카드 하나에 모인다. 위에서 갈라진 줄이 이 제목 앞까지 이어진다. */
/** 그래프에 시작점이나 내 말이 나온 작업은 언제 누가 시켰는지를 되풀이하지 않는다. */
const jobNow = (work, bot, state, now, drawn) => {
  const open = state.job === work.id, last = work.got.at(-1), when = drawn ? '' : origin(work), mine = work.asked?.kind === 'direct'
  const words = saying(work), said = words ? { key: words.text, text: words.text } : last ? { key: last.id, text: `${kindOf(last)}: ${last.title}` } : newAsk(work) ? { key: work.asked.text, text: work.asked.text } : null
  return `<article class="job fade ${open ? 'open' : ''}" data-key="job-${esc(work.id)}" data-tip="${esc(work.id)}" ${work.by ? `data-pass="${esc(work.by.id)}"` : ''}><i class="dot" aria-hidden="true"><i></i></i>
    <button data-job="${esc(work.id)}" aria-expanded="${open}">${heading(work, '', now)}${open ? doingNow(work, now) : when || said ? `<span class="act" data-key="act">${when ? `<time ${mine ? 'class="by-me"' : ''}>${mine ? icon('person') : ''}${when}</time>` : ''}${said ? `<span class="said" data-key="said-${esc(said.key)}">${esc(said.text)}</span>` : ''}</span>` : ''}</button>
    ${open ? story(work, bot, state) : ''}</article>`
}
const botNow = (lane, state, now, drawn, color) => `<section class="bot fade" data-key="bot-${esc(lane.id)}" data-lane="${esc(lane.id)}" style="--tone:${color}"><h3>${avatar(lane.id)}<span>${esc(nameOf(lane.id))}</span>${whereOf(lane.id) == null ? '' : hostIcon(whereOf(lane.id))}<button class="icon-button talk" ${talkTo(state, lane.id)} aria-label="${esc(t.openChat(nameOf(lane.id)))}" title="${esc(t.openChat(nameOf(lane.id)))}">${icon('chat')}</button></h3>${lane.jobs.map((work) => jobNow(work, lane.id, state, now, drawn(work))).join('')}</section>`

const stillRow = ({ bot, work }, state, now) => {
  const open = state.job === work.id
  return `<article class="rest fade ${blocked(work) ? 'blocked' : ''}" data-key="rest-${esc(work.id)}"><button data-job="${esc(work.id)}" aria-expanded="${open}">${heading(work, bot, now)}</button>${open ? story(work, bot, state) : ''}</article>`
}

/** 누르면 그 봇의 대화가 열리는 자리. 여는 동안은 그 자리만 흐려진다. */
const talkTo = (state, bot, chat) => `data-talk="${esc(bot)}"${chat ? ` data-chat="${esc(chat)}"` : ''} aria-busy="${state.opening === `${bot} ${chat ?? ''}`}"`
const ASKS = 3 // 먼저 보이는 수. 나머지는 눌러서 펼친다
/** 사람의 답을 기다리는 일. 누르면 그 질문이 나온 대화가 열린다. */
const asksOf = (group, state, now) => {
  const all = group.bots.flatMap((bot) => (bot.asks ?? []).map((ask) => ({ bot: bot.id, ask }))).sort((a, b) => (a.ask.at ?? 0) - (b.ask.at ?? 0)), open = state.asks.includes(group.id)
  const row = ({ bot, ask }) => `<button class="ask fade" data-key="ask-${esc(ask.id)}" ${talkTo(state, bot, ask.chat)} title="${esc(t.openChat(nameOf(bot)))}"><span class="name">${avatar(bot, { size: 'tiny', named: true })}<span class="title">${esc(ask.title || t.untitled)}</span>${ask.at ? `<time data-ago="${ask.at}">${t.ago(duration(now - ask.at))}</time>` : ''}${icon('chat')}</span>${ask.text ? `<span class="act"><span class="said">${esc(ask.text)}</span></span>` : ''}</button>`
  return all.length ? `<section class="asks fade" data-key="asks"><h3>${t.asks(all.length)}</h3>${all.slice(0, ASKS).map(row).join('')}${open && all.length > ASKS ? `<div class="extra fade" data-key="asks-extra">${all.slice(ASKS).map(row).join('')}</div>` : ''}${all.length > ASKS ? `<button class="more" data-key="asks-more" data-asks="${esc(group.id)}" aria-expanded="${open}">${open ? t.less : t.more(all.length - ASKS)}${icon('chevron', 'chev')}</button>` : ''}</section>` : ''
}

const DAY = 86_400_000
/** 그룹 하나의 타임라인. 위는 언제 누구에게서 갈라졌는지, 「지금」 아래는 실행 중인 봇과 지금 하는 일이다. */
const timeline = (group, layout, state, now) => {
  // 줄이 서로 엇갈리지 않도록 오른쪽 줄의 봇부터 놓는다.
  const { rows, lanes, alone, named } = layout, busy = lanes.filter((lane) => lane.jobs.length).reverse(), free = group.bots.filter((bot) => !bot.work.length)
  const times = timesOf(rows), heard = (bot, { asked }) => asked?.kind === 'direct' && rows.some(({ type, events }) => type === 'told' && events[0].bot === bot && events[0].text === asked.text)
  // 자기 일은 없어도 맡긴 일이 진행 중인 봇은 쉬는 봇과 나눠 보여 준다.
  const given = (id) => group.bots.flatMap((bot) => bot.work).filter((work) => moving(work) && work.by?.from === id).length
  const soon = (bot) => bot.next && bot.next.at > now && bot.next.at - now < DAY
  // 쉬는 봇 가운데 맡긴 일이 도는 봇을 앞에 두고, 얼굴 옆에 그 수를 적는다.
  const idle = [...free.filter((bot) => given(bot.id)), ...free.filter((bot) => !given(bot.id))], note = (bot) => (given(bot.id) ? t.gave(given(bot.id)) : soon(bot) ? t.planAt(clock(bot.next.at)) : '')
  const rest = group.bots.flatMap((bot) => bot.work.filter((work) => !moving(work)).map((work) => ({ bot: bot.id, work }))), stuck = rest.filter(({ work }) => blocked(work)), waiting = rest.filter(({ work }) => !blocked(work))
  const faces = [...new Set(waiting.map(({ bot }) => bot))], open = state.waiting.includes(group.id), last = (bot) => `${nameOf(bot.id)}${whereOf(bot.id) == null ? '' : `, ${hostName(whereOf(bot.id))}`}${bot.seen ? `, ${t.lastSeen(duration(now - bot.seen))}` : ''}${bot.next ? `, ${t.nextPlan(bot.next.title)}` : ''}`
  return `${lanes.length ? `<div class="heads named-${named}" data-key="heads">${lanes.map((lane) => `<span data-key="head-${esc(lane.id)}" style="left:${lane.x}px;width:${layout.col}px" title="${esc(nameOf(lane.id))}"${named ? '' : ` role="img" aria-label="${esc(nameOf(lane.id))}"`}>${avatar(lane.id, { size: layout.col < 22 ? 'tiny' : '' })}${named ? `<b>${esc(nameOf(lane.id))}</b>` : ''}</span>`).join('')}</div>` : ''}
    <svg class="under" aria-hidden="true" data-key="under" data-keep></svg><div class="flows" aria-hidden="true" data-key="flows" data-keep></div><svg class="wires" aria-hidden="true" data-key="wires" data-keep></svg>
    ${rows.map((row, i) => (row.type === 'told' ? toldRow(row.events[0], times[i], layout, state) : eventRow(row, times[i], state))).join('')}
    ${lanes.length ? `<p class="now-line" data-key="now-line" style="margin-bottom:${layout.turn}px"><b>${t.now}</b></p>` : ''}
    ${busy.map((lane) => botNow(lane, state, now, (work) => heard(lane.id, work) || (!work.asked && layout.rowOf.has(work.id)), tone(lane.id))).join('')}
    ${alone.map((lane) => botNow(lane, state, now, () => false, 'var(--pass)')).join('')}
    ${stuck.length || waiting.length || free.length ? `<footer data-key="still">${stuck.map((item) => stillRow(item, state, now)).join('')}
    ${waiting.length ? `<button class="fold" data-key="fold" data-waiting="${esc(group.id)}" aria-expanded="${open}"><span class="label">${t.waiting(waiting.length)}</span><span class="faces">${faces.map((id) => avatar(id, { size: 'tiny', named: true })).join('')}${icon('chevron', 'chev')}</span></button>${open ? `<div class="rows fade" data-key="waiting">${waiting.map((item) => stillRow(item, state, now)).join('')}</div>` : ''}` : ''}
    ${idle.length ? `<p class="idle" data-key="idle"><span class="label">${t.idle}</span><span class="faces">${idle.map((bot) => `<button class="face" data-key="idle-${esc(bot.id)}" ${talkTo(state, bot.id)} aria-label="${esc(t.openChat(nameOf(bot.id)))}" title="${esc(last(bot))}">${avatar(bot.id, { size: 'tiny' })}${note(bot) ? `<span>${esc(nameOf(bot.id))}, ${note(bot)}</span>` : ''}</button>`).join('')}</span></p>` : ''}</footer>` : ''}`
}

const headingOf = (group, title, folded) => {
  const { bots, run, needs } = summary([group])
  return `<h2 data-key="title"><button data-fold="${esc(group.id)}" aria-expanded="${!folded}"><span class="group-name">${esc(title)}</span><span class="group-now">${run ? t.groupNow(bots, run) : t.allIdle}${folded && needs ? `<b>${t.needs(needs)}</b>` : ''}</span>${icon('chevron', 'chev')}</button></h2>`
}
/** 그룹마다 타임라인 하나씩 위아래로 놓는다. 그룹이 하나뿐이면 제목이 없다. */
export const flowView = (groups, state, now) => groups.map(({ group, title, layout }) => {
  const folded = groups.length > 1 && state.folded.includes(group.id)
  return `<section class="group" data-key="group-${esc(group.id)}">${groups.length > 1 ? headingOf(group, title, folded) : ''}${folded ? '' : `<div class="inside fade" data-key="inside">${asksOf(group, state, now)}<div class="timeline" data-key="flow" data-flow="${esc(group.id)}" style="--text:${layout.text}px">${timeline(group, layout, state, now)}</div></div>`}</section>`
}).join('')
