import type { Flow } from '../src/types.ts'
import { floatView } from './asks.ts'
import { know, knowHosts, nameOf } from './bots.ts'
import { loadFaces, tint } from './faces.ts'
import { chosen, newGroup, openTo, remove, rename, restore, titleOf, toggle, toggleAll, type Team } from './groups.ts'
import { nextStale, sightsOf } from './fresh.ts'
import { empty, headline, notice, subline } from './head.ts'
import { everyone, layoutOf } from './layout.ts'
import { isBot } from './related.ts'
import { arriving, follow, grow, heights, hush, watchAsks, watchAway } from './motion.ts'
import { askFace, type Cause, causeOf, inTurn, load, request, save, type Wanted } from './orca.ts'
import { patch, refill } from './patch.ts'
import { settingsView } from './settings.ts'
import { flip, type Kept, START, type State } from './state.ts'
import { openingOf, type Spot } from './story.ts'
import { icon, type Icon } from './icons.ts'
import { duration, elapsed, esc, heldFor, measured } from './text.ts'
import { flowView, type Shown, summary } from './view.ts'
import { viewSwitch } from './works.ts'
import { drawWires, point, type Route, send } from './wires.ts'
import { speak, t } from './words.ts'

const BUSY_MS = 3_000, QUIET_MS = 8_000, TYPING_MS = 400, FLASH_MS = 6_000, SLOW_MS = 1_500, INTRO_MS = 1_200, MINUTE = 60_000 // 도는 일이 없으면 덜 자주 읽는다
const $ = (id: string): HTMLElement => { const found = document.getElementById(id); if (!found) throw new Error(`#${id}가 없습니다`); return found }
const flow = $('flow')

let state = START
let routes: ReadonlyMap<string, Route & { group: string }> = new Map()
let shown: readonly Shown[] = [] // 마지막에 그린 그룹과 자리
let last = '' // 마지막에 받은 내용. 같으면 다시 그리지 않는다
let live = false // 이번에 연 뒤로 한 번이라도 읽었는지. 그 전에 나온 문장은 새 소식이 아니다
let news = false // 방금 읽어 온 내용으로 그리는 중인지. 그때 새로 나온 문장만 강조한다
let fresh = false // 흐름이 방금 화면에 나왔는지. 그때는 카드가 하나씩 펼쳐지지 않고 바로 나온다
let hovered = ''
let minute = 0
let width = 0 // 마지막에 그린 폭
let stale = Infinity // 다음에 N을 떼야 할 때
let introducing = 0

const boxes = () => [...document.querySelectorAll<HTMLElement>('.timeline')]
const routeIn = (box: HTMLElement, id: string) => { const route = routes.get(id); return route && route.group === box.dataset.flow ? route : null }
// 펼친 줄에 맥락이 여럿 모여 있으면 그 줄의 길을 모두 보여 준다.
const unfolded = () => (state.open ? boxes().map((box) => box.querySelector(`.event > [data-open="${CSS.escape(state.open)}"]`)?.parentElement?.dataset.pass).find(Boolean) ?? state.open : '')
const mark = () => { const id = hovered || unfolded(); for (const box of boxes()) point(box, routeIn(box, id)) }

/** 그룹마다 제목과 자리, 봇의 색을 정한다. */
const arrangeViews = ({ groups: found }: Flow, teams: readonly Team[]): Shown[] => {
  const width = flow.clientWidth
  tint(teams.map(({ id, bots }) => { const group = found.find((item) => item.id === id); return [...new Set([...bots, ...[...group?.outside ?? []].map((bot) => bot.id), ...[...group?.items ?? []].map((item) => item.bot)])] }))
  return found.flatMap((group): Shown[] => {
    const i = teams.findIndex((team) => team.id === group.id), team = teams[i]
    return team?.bots.length ? [{ group, title: titleOf(team, i), layout: layoutOf(group, width) }] : []
  })
}
/** 패널이 숨어 있으면 폭과 높이가 모두 0이라 그릴 수 없다. 그린 폭을 지워 두면 다시 보일 때 새로 그린다. */
const unseen = () => { const none = !flow.clientWidth; if (none) width = 0; return none }
/** 시간이 흐르지 않는 화면인지. 멈췄거나, 지난번에 본 것이면 읽은 때를 지금으로 본다. */
const halted = () => state.paused || !!state.error || state.recalled
/** 줄 높이를 다시 재서 선을 그린다. */
const wire = () => {
  if (unseen()) return
  routes = new Map(shown.flatMap(({ group, layout }) => {
    const box = boxes().find((item) => item.dataset.flow === group.id)
    return box ? [...drawWires(box, layout, group)].map(([id, route]) => [id, { ...route, group: group.id }] as const) : []
  }))
  mark()
}
const paint = () => {
  const { data, groups, editing } = state, { classList } = document.body
  if (editing) return
  if (!data || !groups) return void patch(flow, '') // 고른 봇이 바뀌면 옛 그림을 남기지 않는다
  if (unseen()) return
  stale = nextStale(data, state.sights, Date.now())
  const still = fresh || !flow.firstElementChild // 처음 채울 때와 고르기 화면에서 돌아올 때는 전환 없이 바로 나온다
  classList.toggle('still', still)
  // 처음 나올 때만 줄이 내려오고 카드가 차례로 올라온다. 그 뒤로는 달라진 것만 움직인다.
  if (still) { classList.add('intro'); clearTimeout(introducing); introducing = window.setTimeout(() => classList.remove('intro'), INTRO_MS) }
  fresh = false
  shown = arrangeViews(data, groups)
  const before = still ? new Map<HTMLElement, number>() : heights(flow), known = new Set(news ? [] : arriving(flow)), changed = patch(flow, flowView(shown, state, halted() ? data.at : Date.now()))
  if (changed) grow(before)
  if (changed && !news) hush(flow, known)
  watchAway([...document.querySelectorAll('.timeline, .works')])
  watchMarks([...flow.querySelectorAll<HTMLElement>('[data-asking]:not([data-leaving])')])
  wire()
  if (still) { void flow.offsetHeight; classList.remove('still') }
  if (changed) follow(wire)
}

const button = (id: string, name: Icon, label: string) => { const node = $(id); patch(node, icon(name)); node.setAttribute('aria-label', label); node.title = label }
// 같은 말을 다시 넣으면 화면 낭독기가 3초마다 되풀이해 읽는다.
const say = (id: string, text: string) => { const node = $(id); if (node.textContent !== text) node.textContent = text }
const render = () => {
  const { data, error, paused, editing, bots, groups, flash, notify } = state, told = notice(state)
  document.documentElement.lang = t.lang
  document.body.classList.toggle('paused', paused || !!error)
  document.body.classList.toggle('editing', editing) // 고르는 동안은 머리가 위에 붙어 완료 버튼이 늘 보인다
  say('headline', headline(state))
  say('subline', subline(state))
  $('notice').hidden = !told
  if (told) say('notice-text', told) // 사라지는 동안에는 적혀 있던 말을 그대로 둔다
  patch($('notice-icon'), icon('alert'))
  patch($('views'), viewSwitch(state.view))
  $('views').setAttribute('aria-label', t.viewing)
  $('views').hidden = editing || !data
  button('pause', paused ? 'play' : 'pause', paused ? t.resume : t.pause)
  button('gear', 'sliders', t.choose)
  say('done', t.done)
  say('retry', error || !state.unsaved.length ? t.retry : t.resave)
  $('retry').hidden = !!flash && !error
  $('pause').hidden = editing || !data
  $('gear').hidden = editing || !groups
  $('done').hidden = !editing || !bots || empty(state)
  $('done').toggleAttribute('disabled', !groups || !chosen(groups).length)
  $('settings').hidden = !editing
  if (flow.hidden !== editing) fresh = true
  flow.hidden = editing
  $('loading').hidden = !!error || (editing ? !!bots : !!data)
  if (editing && bots && groups) patch($('settings'), settingsView(groups, bots, notify))
  paint()
  float()
}
const set = (change: Partial<State>) => { state = { ...state, ...change }; render() }

/** 떠 있는 알약. 질문이 화면에 다시 들어오면 펼친 것도 접는다. */
const float = () => { const { data, groups } = state; patch($('float'), data && groups?.length ? floatView(data.groups, state, halted() ? data.at : Date.now()) : '') }
// 그리는 도중에 불릴 수 있어, 달라진 것은 다음 차례에 반영한다.
const watchMarks = watchAsks($('head'), (unseen) => queueMicrotask(() => { state = { ...state, unseen, floating: state.floating && unseen.length > 0 }; float() }))

const passesOf = (data: Flow) => data.groups.flatMap((group) => [...group.handoffs, ...group.bots.flatMap((bot) => bot.work.flatMap((work) => work.by ?? []))]).map((item) => item.id)
/** 고르지 않았지만 일을 시켰거나 맡은 봇도 이름과 얼굴이 나온다. */
const others = (data: Flow) => new Set(data.groups.flatMap((group) => [...group.outside.map((bot) => bot.id), ...[...group.items ?? []].map((item) => item.bot), ...everyone(group).flatMap((bot) => bot.work.flatMap((work) => [...(work.by ? [work.by] : []), ...work.got].map((item) => item.from)))]))
const wanted = (): Wanted => ({ groups: chosen(state.groups ?? []).map(({ id, bots }) => ({ id, bots })), lang: t.lang })
const same = (asked: Wanted) => !state.editing && JSON.stringify(asked) === JSON.stringify(wanted()) // 읽는 동안 고른 봇이 바뀌지 않았는지

const show = (data: Flow, asked: Wanted) => {
  const seen = live && state.data ? new Set(passesOf(state.data)) : null, text = JSON.stringify({ ...data, at: 0 })
  know(data.people)
  knowHosts(data.hosts)
  const sights = sightsOf(state.sights, data, live && state.data ? state.data.at : null)
  // 받은 내용이 그대로면 다시 그리지 않는다. 읽은 시각만 새로 둔다.
  if (state.data && !state.error && !state.recalled && text === last) state = { ...state, data, sights }
  else {
    const before = state.data
    news = !!seen
    try { set({ data, sights, error: '', recalled: false }) } catch (error) { state = { ...state, data: before }; throw error } finally { news = false } // 그릴 수 없는 내용이면 앞의 것으로 돌아간다
  }
  last = text
  const met = others(data), picked = new Set(asked.groups.flatMap((group) => group.bots))
  void loadFaces(data.people.filter((bot) => picked.has(bot.id) || met.has(bot.id)), askFace)
  if (seen) for (const box of boxes()) send(box, passesOf(data).filter((id) => !seen.has(id)).flatMap((id) => routeIn(box, id) ?? []))
  document.body.classList.add('ready')
  if (!seen) hush(flow)
}
/** 연 채로 Orca의 언어가 바뀌었으면 따라 바꾼다. 상태 표시줄과 알림도 화면과 같은 언어로 나온다. */
const listen = () => {
  const before = t.lang
  speak(orca.locale)
  if (t.lang !== before) { void save('lang', t.lang); last = ''; render() }
}
let reading = '' // 지금 읽고 있는 묶음. 그사이 고른 봇이 바뀌면 앞의 읽기를 기다리지 않고 새로 읽는다
const read = async () => {
  if (!state.groups || state.editing) return
  listen()
  const asked = wanted(), key = JSON.stringify(asked)
  if (key === reading) return
  reading = key
  let cause: Cause | null = null // 답을 받은 뒤에 난 오류는 그리다가 난 것이다
  try {
    const data = await request('flow.read', asked, 40_000)
    cause = 'draw'
    if (same(asked)) { show(data, asked); live = true }
  } catch (error) {
    console.error('봇 상태를 보여 주지 못했습니다:', error)
    if (same(asked)) set({ error: 'read', cause: cause ?? causeOf(error) }) // 그사이 다른 화면으로 넘어갔으면 거기에 띄우지 않는다
  } finally {
    if (key === reading) reading = ''
  }
}
/** 패널을 다시 열면 새로 읽는 동안 조금 전에 본 것을 먼저 보여 준다. 읽기가 늦어지면 언제 것인지 적는다. */
const recall = async () => {
  const asked = wanted(), data = await request('flow.last', asked, 5_000).catch(() => null)
  if (!data || live || state.error || !same(asked)) return
  show(data, asked)
  setTimeout(() => { if (!live && state.data) set({ recalled: true }) }, SLOW_MS)
}
let timer = 0
/** 한 번 읽고 다음 차례를 잡는다. 그리다가 오류가 나도 다음에 다시 읽는다. */
const readNow = () => { if (!state.groups) return void begin(); void read().catch((error: unknown) => console.error('화면을 그리지 못했습니다:', error)).then(plan) }
/** 읽기가 끝난 뒤부터 센다. 늦게 끝난 읽기가 겹치지 않는다. */
const plan = () => {
  clearTimeout(timer)
  timer = window.setTimeout(() => { if (document.hidden || state.paused) plan(); else readNow() }, state.data && !summary(state.data.groups).run ? QUIET_MS : BUSY_MS)
}

const turn = inTurn()
/** 바꾼 것을 저장한다. 앞의 저장이 끝난 뒤에 그때의 값을 저장한다. 저장하지 못하면 화면에 알리고, 「다시 저장」을 누르면 다시 저장한다. */
const keep = (key: Kept) => {
  void turn(key, async () => { const done = await save(key, state[key]); if (done === state.unsaved.includes(key)) set({ unsaved: done ? state.unsaved.filter((item) => item !== key) : [...state.unsaved, key] }) })
}

let looking = 0
/** 고를 수 있는 봇을 읽는다. 고르는 동안에도 다시 읽어, 방금 Orca에서 만든 봇이 나오게 한다. */
const look = async () => {
  clearTimeout(looking)
  try {
    const { bots, hosts, off } = await request('bots.list', {}, 20_000)
    know(bots)
    knowHosts(hosts)
    set({ bots, off, ...(state.editing ? { error: '' } : {}) })
    void loadFaces(bots, askFace)
  } catch (error) {
    console.error('봇 목록을 읽지 못했습니다:', error)
    if (state.editing) set({ error: 'list', cause: causeOf(error) })
  }
  clearTimeout(looking)
  if (state.editing) looking = window.setTimeout(again, QUIET_MS)
}
const again = () => { if (!state.editing) return; if (document.hidden) looking = window.setTimeout(again, QUIET_MS); else void look() }
const edit = () => { set({ editing: true, error: '', groups: state.groups?.length ? state.groups : [newGroup()] }); return look() }
const finish = () => {
  const groups = chosen(state.groups ?? []), known = state.data?.groups.filter((group) => groups.some((item) => item.id === group.id && item.bots.join() === group.bots.map((bot) => bot.id).join())), same = known?.length === groups.length
  clearTimeout(typing)
  if (!same) { last = ''; live = false }
  set({ editing: false, groups, paused: false, error: '', data: same ? state.data : null })
  keep('groups')
  readNow()
}
let flashing = 0
/** 봇의 대화나 맡은 작업의 대화, 답할 질문을 Orca 창에 연다. 다른 컴퓨터의 봇은 몇 초 걸려, 그동안 누른 자리를 흐리게 한다. */
const talk = async (bot: string, spot: Spot) => {
  if (state.opening) return
  set({ opening: openingOf(bot, spot) })
  const { opened } = await request('chat.open', { bot, ...spot }, 30_000).catch((error: unknown) => { console.error('대화를 열지 못했습니다:', error); return { opened: false } })
  set({ opening: '', flash: opened ? '' : t.notOpened(nameOf(bot)), floating: state.floating && !opened })
  clearTimeout(flashing) // 앞의 안내를 지우려던 시계가 새 안내를 일찍 지우지 않게 한다
  if (!opened) flashing = window.setTimeout(() => set({ flash: '' }), FLASH_MS)
}
const arrange = (groups: Team[]) => { set({ groups }); keep('groups') }
let typing = 0

/** 누른 자리에 적힌 이름마다 할 일. 바깥 것까지 모두 찾으므로 한 번 눌러 두 가지가 될 수도 있다. */
const PRESS: Record<string, (value: string, data: DOMStringMap) => void> = {
  // 얼굴을 누르면 그 봇만 남도록, 다른 봇에서 펼친 것은 접는다.
  open: (id) => set({ open: state.open === id ? '' : id, ...(isBot(id) ? { card: '', job: '' } : {}) }),
  job: (id) => set({ job: state.job === id ? '' : id, open: '' }), // 접은 작업의 원문이 강조로 남지 않게 한다
  card: (id) => set({ card: id, open: '', job: '' }), // 카드를 닫으면 그 안에서 펼친 작업도 접는다
  more: (id) => set({ more: flip(state.more, id) }),
  waiting: (id) => set({ waiting: flip(state.waiting, id) }),
  asks: (id) => set({ asks: flip(state.asks, id) }),
  stops: (id) => set({ stops: flip(state.stops, id) }),
  work: (id) => set({ work: state.work === id ? '' : id, open: '', job: '' }),
  // 두 보기는 자리가 모두 달라, 하나하나 옮기지 않고 새로 연다. 펼쳐 둔 작업은 다른 보기에서도 펼쳐져 있다.
  view: (id) => { const view = id === 'work' ? 'work' : 'bot'; if (view === state.view) return; fresh = true; set({ view, open: '', card: '', why: '' }); keep('view') },
  why: (id) => set({ why: state.why === id ? '' : id, open: '' }),
  fold: (id) => { set({ folded: flip(state.folded, id) }); keep('folded') },
  pick: (id, { of = '' }) => arrange(toggle(state.groups ?? [], of, id)),
  all: (host, { of = '' }) => arrange(toggleAll(state.groups ?? [], of, openTo(state.groups ?? [], of, state.bots ?? []).filter((bot) => bot.host === host).map((bot) => bot.id))),
  remove: (id) => arrange(remove(state.groups ?? [], id)),
  add: () => { const group = newGroup(); arrange([...state.groups ?? [], group]); document.querySelector<HTMLElement>(`[data-name="${group.id}"]`)?.focus() },
  float: () => set({ floating: !state.floating }),
  notify: () => { set({ notify: !state.notify }); keep('notify') }
}
const closest = (target: EventTarget | null, name: string) => (target instanceof Element ? target.closest<HTMLElement>(`[data-${name}]`)?.dataset : undefined)
/** 펼친 글 안의 단추로 그 글을 닫으면 초점이 단추와 함께 사라진다. 그때는 펼친 자리로 돌려보낸다. */
const returning = (run: () => void) => {
  const box = document.activeElement?.closest('.story, .passed, .about'), { open, job, card, why, work } = state
  run()
  const [name, id] = open && !state.open ? ['open', open] : job && !state.job ? ['job', job] : card && !state.card ? ['card', card] : why && !state.why ? ['why', why] : work && !state.work ? ['work', work] : []
  if (box && id) [...flow.querySelectorAll<HTMLElement>(`[data-${name}="${CSS.escape(id)}"]`)].find((node) => !box.contains(node))?.focus({ preventScroll: true })
}
/** 펼친 것과 켜 둔 것을 닫는다. 떠 있는 질문을 먼저 닫고, 메시지, 작업의 순서로 접는다. */
const shut = (all: boolean) => {
  if (state.floating) {
    const inside = $('float').contains(document.activeElement)
    set({ floating: false })
    if (inside) $('float').querySelector<HTMLElement>('[data-float]')?.focus({ preventScroll: true })
    if (!all) return
  }
  if (state.editing || (!state.open && !state.job && !state.card && !state.why && !state.work)) return
  returning(() => set(all || !state.open ? { open: '', job: '', card: '', why: '', work: '' } : { open: '' }))
}
document.addEventListener('click', ({ target }) => {
  const to = closest(target, 'talk')
  if (to?.talk) return void talk(to.talk, { chat: to.chat ?? null, item: Number(to.item) || null, dispatch: to.dispatch ?? null })
  const pressed = Object.entries(PRESS).flatMap(([name, press]) => { const data = closest(target, name); return data ? [() => press(data[name] ?? '', data)] : [] })
  returning(() => { for (const press of pressed) press() })
  // 빈 곳을 누르면 닫힌다. 펼친 글은 읽고 긁어 갈 수 있게 눌러도 그대로 둔다.
  if (!pressed.length && target instanceof Element && !target.closest('button, input, .story, .passed, .about, .float') && getSelection()?.isCollapsed !== false) shut(true)
})
document.addEventListener('keydown', ({ key }) => { if (key === 'Escape') shut(false) })
$('settings').addEventListener('input', ({ target }) => {
  if (!(target instanceof HTMLInputElement) || !target.dataset.name) return
  set({ groups: rename(state.groups ?? [], target.dataset.name, target.value) })
  clearTimeout(typing)
  typing = window.setTimeout(() => keep('groups'), TYPING_MS)
})
// 넘긴 맥락에 손을 대면 그 한 줄이 받는 봇까지 이어진 길을 보여 준다.
const hover = (id: string) => { if (id !== hovered) { hovered = id; mark() } }
flow.addEventListener('pointerover', ({ target }) => hover(closest(target, 'pass')?.pass ?? ''))
flow.addEventListener('pointerleave', () => hover(''))
$('pause').onclick = () => { set({ paused: !state.paused }); if (!state.paused) readNow() }
$('gear').onclick = () => { void edit() }
$('done').onclick = finish
$('retry').onclick = () => {
  if (state.unsaved.length && !state.error) return state.unsaved.forEach(keep)
  if (state.editing) void edit(); else readNow()
}

// 화면에 적힌 흐른 시간. 실행 시간은 초마다, 나머지는 분이 넘어갈 때 글자가 바뀐다.
const PASSING: Record<string, (ms: number) => string> = { since: elapsed, ago: (ms) => t.ago(duration(ms)), held: heldFor }
const tick = () => {
  if (halted() || document.hidden) return
  const now = Date.now()
  // 흐른 시간을 적은 글은 글자가 달라진 것만 고친다. 분 단위로 적힌 것은 대부분의 초에 그대로다.
  for (const [name, words] of Object.entries(PASSING)) for (const node of document.querySelectorAll<HTMLElement>(`[data-${name}]`)) { const text = words(now - Number(node.dataset[name])); if (node.textContent !== text) refill(node, name === 'since' ? measured(text) : esc(text)) }
  // 그 밖에 때에 따라 달라지는 것(하루 안의 예약, 풍선말의 시간)은 받은 내용이 그대로여도 1분마다 다시 적는다.
  if (Math.floor(now / MINUTE) !== minute || now >= stale) { minute = Math.floor(now / MINUTE); paint() }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && !state.paused) readNow() })
setInterval(tick, 1_000)
new ResizeObserver(([entry]) => { const next = entry?.contentRect.width; if (next && next !== width) { width = next; requestAnimationFrame(paint) } }).observe(flow)

const listOf = (value: unknown): string[] => (Array.isArray(value) ? value.filter((item) => typeof item === 'string') : [])
let opening = false
/** 화면이 숨어 있는 동안에는 읽지 않고 다음 차례만 잡는다. */
const beginSoon = () => { clearTimeout(timer); timer = window.setTimeout(() => { if (document.hidden) beginSoon(); else void begin() }, QUIET_MS) }
/** 저장해 둔 것을 읽고 화면을 연다. 읽지 못했으면 알리고 다시 읽는다. */
const begin = async () => {
  clearTimeout(timer) // 다시 읽기를 누르면 앞서 잡아 둔 차례는 버린다. 남겨 두면 뒤늦게 옛 값을 읽어 방금 고른 것을 되돌린다
  if (opening) return
  opening = true
  const [groups, folded, notify, lang, view] = await Promise.all([load('groups'), load('folded'), load('notify'), load('lang'), load('view')])
  opening = false
  if (!groups.ok || !folded.ok || !notify.ok) {
    set({ error: 'saved' })
    beginSoon()
    return
  }
  if (lang.value !== t.lang) void save('lang', t.lang) // 상태 표시줄과 알림도 화면과 같은 언어로 나온다
  set({ groups: restore(groups.value), folded: listOf(folded.value), notify: notify.value === true, view: view.value === 'work' ? 'work' : 'bot', error: '' })
  if (!chosen(state.groups ?? []).length) return edit() // 처음에는 아무 봇도 고르지 않은 상태라 고르는 화면부터 연다
  readNow()
  await recall()
}
speak(orca.locale)
render()
requestAnimationFrame(() => document.body.classList.add('settled')) // 첫 화면이 나온 뒤부터 화면을 오갈 때 전환을 쓴다
void begin()
