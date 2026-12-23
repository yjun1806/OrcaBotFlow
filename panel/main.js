import { assignTones, hostName, know, knowHosts, loadFaces, nameOf, setTones } from './bots.js'
import { chosen, newGroup, remove, rename, restore, titleOf, toggle, toggleAll, openTo } from './groups.js'
import { layoutOf } from './layout.js'
import { settingsView } from './settings.js'
import { clock, duration, elapsed, icon, patch } from './util.js'
import { flowView, summary } from './view.js'
import { drawWires, point, send } from './wires.js'
import { speak, t } from './words.js'

const POLL_MS = 3_000, TYPING_MS = 400, FLASH_MS = 6_000
const $ = (id) => document.getElementById(id)

let state = { groups: null, folded: [], tones: {}, bots: null, editing: false, data: null, error: '', open: '', job: '', waiting: [], asks: [], opening: '', flash: '', paused: false }
let routes = new Map()
let reading = false
let shown = [] // 마지막에 그린 그룹과 자리
let last = '' // 마지막에 받은 내용. 같으면 다시 그리지 않는다
let minute = 0
let news = false // 방금 읽어 온 내용으로 그리는 중인지. 그때 새로 나온 문장만 강조한다
let fresh = false // 흐름이 방금 화면에 나왔는지. 그때는 카드가 하나씩 펼쳐지지 않고 바로 나온다

const saved = { groups: (value) => orca.storage.set('groups', value), folded: (value) => orca.storage.set('folded', value), tones: (value) => orca.storage.set('tones', value) }
const keep = (key, value) => Promise.resolve(saved[key](value)).catch((error) => console.error('설정을 저장하지 못했습니다:', error))
const flip = (list, id) => (list.includes(id) ? list.filter((item) => item !== id) : [...list, id])
const face = (id) => orca.plugin.request('bots.face', { id }, { timeoutMs: 20_000 })

const headline = ({ data, error, editing }) => {
  if (editing) return t.choose
  if (!data) return error ? t.failed : t.loading
  const { bots } = summary(data.groups)
  return bots ? t.working(bots) : t.quiet
}
const subline = ({ data, error, paused, editing }) => {
  if (editing) return t.chooseHint
  if (!data) return ''
  const { run, still, needs } = summary(data.groups)
  // 그룹이 하나면 내 답을 기다리는 일이 바로 아래에 나온다. 여러 그룹이면 화면 밖에 있을 수 있어 여기서 모두 합쳐 알린다.
  const counts = t.list([data.groups.length > 1 && needs && t.needs(needs), run && t.runCount(run), still && t.stillCount(still)].filter(Boolean))
  const fresh = paused ? t.pausedAt(clock(data.at)) : error ? t.staleAt(clock(data.at)) : t.live
  return counts ? `${fresh} · ${counts}` : fresh // 갱신 상태와 건수는 다른 종류라 가운뎃점으로 나눈다
}
/** 읽지 못한 까닭. 아직 아무것도 못 읽었으면 머리글이 이미 말했으므로 할 일만 적는다. */
const trouble = ({ data, error, editing }) => (!error ? '' : !data && !editing ? t.checkOrca : `${error === 'list' ? t.listFailed : t.failed}. ${t.checkOrca}`)
const notice = ({ data, error, editing, flash }) => [
  flash, trouble({ data, error, editing }),
  !editing && data?.offline.length && t.offline(t.list(data.offline.map((name) => name || hostName('')))),
  !editing && data?.partial.length && t.partial(t.list(data.partial.map(nameOf))),
  !editing && (data?.offline.length || data?.partial.length) && t.others,
  !editing && data?.truncated && t.truncated
].filter(Boolean).join(' ')

const boxes = () => [...document.querySelectorAll('.timeline')]
let hovered = ''
const routeIn = (box, id) => (routes.get(id)?.group === box.dataset.flow ? routes.get(id) : null)
// 펼친 줄에 맥락이 여럿 모여 있으면 그 줄의 길을 모두 보여 준다.
const unfolded = () => (state.open ? boxes().map((box) => box.querySelector(`.event > [data-open="${CSS.escape(state.open)}"]`)?.parentElement.dataset.pass).find(Boolean) ?? state.open : '')
const mark = () => { const id = hovered || unfolded(); for (const box of boxes()) point(box, routeIn(box, id)) }

/** 그룹마다 제목과 자리를 정한다. 줄이 생긴 봇에게만 색을 준다. */
const layouts = () => {
  const width = $('flow').clientWidth, picked = chosen(state.groups)
  const views = state.data.groups.flatMap((group) => {
    const i = state.groups.findIndex((item) => item.id === group.id)
    return picked.some((item) => item.id === group.id) ? [{ group, title: titleOf(state.groups[i], i), layout: layoutOf(group, width, nameOf) }] : []
  })
  const tones = Object.assign({}, state.tones, Object.fromEntries(views.map(({ group, layout }) => [group.id, assignTones(state.tones[group.id] ?? {}, layout.lanes.map((lane) => lane.id))])))
  if (JSON.stringify(tones) !== JSON.stringify(state.tones)) { state = { ...state, tones }; keep('tones', tones) }
  setTones(Object.assign({}, ...views.map(({ group }) => tones[group.id])))
  return views
}
/** 줄 높이를 다시 재서 선을 그린다. */
const wire = () => {
  routes = new Map(shown.flatMap(({ group, layout }) => {
    const box = boxes().find((item) => item.dataset.flow === group.id)
    return box ? [...drawWires(box, layout)].map(([id, route]) => [id, { ...route, group: group.id }]) : []
  }))
  mark()
}
// 높이가 변하는 동안에만 프레임마다 선을 다시 재서, 선이 글과 함께 움직인다. 전환이 끝나면 멈춘다.
let following = 0
const resizing = () => document.getAnimations().some((motion) => motion.transitionProperty === 'height' || motion.id === 'grow')
const follow = () => {
  if (following || !resizing()) return
  const step = () => { wire(); following = resizing() ? requestAnimationFrame(step) : 0 }
  following = requestAnimationFrame(step)
}
// 작업을 펼치면 제목과 상태 글의 줄 수가 한 번에 바뀐다. 그 글줄의 높이를 앞뒤로 재서 이어 준다. 시간과 곡선은 panel.css의 것을 쓴다.
// 늘 때는 높이를 키우며 넘치는 글을 자르고, 줄 때는 아래 여백을 줄인다. 버튼은 남는 높이의 가운데에 글을 놓아, 높이를 줄이면 글이 내려갔다 올라온다.
const calm = matchMedia('(prefers-reduced-motion: reduce)')
const heights = () => new Map([...$('flow').querySelectorAll(':is(.job, .rest) > button')].map((node) => [node, node.offsetHeight + parseFloat(getComputedStyle(node).marginBottom)]))
const grow = (before) => {
  const style = getComputedStyle(document.documentElement), timing = { duration: parseFloat(style.getPropertyValue('--t2')), easing: style.getPropertyValue('--ease').trim(), id: 'grow' }
  for (const [node, from] of before) {
    // 도중에 다시 누르면 하던 것을 그만두고, 보이던 높이에서 새로 잇는다.
    for (const motion of node.getAnimations()) if (motion.id === 'grow') motion.cancel()
    const to = node.isConnected ? node.offsetHeight : from
    if (to > from) node.animate({ height: [`${from}px`, `${to}px`], overflowY: ['clip', 'clip'] }, timing)
    if (to < from) node.animate({ marginBottom: [`${from - to}px`, '0px'] }, timing)
  }
}
/** 접었다 펴거나 폭이 바뀌어 다시 그려진 문장은 새 소식이 아니다. 읽어 온 내용이 바뀐 때에만 강조가 돈다. */
const arriving = () => $('flow').getAnimations({ subtree: true }).filter((motion) => motion.animationName === 'arrive')
// 화면 밖으로 나간 그룹은 흐르는 줄무늬와 실행 중 점의 움직임을 멈춘다.
// 다시 그리면 표시가 지워지므로 그룹의 그림마다 화면 밖인지 적어 두었다가 되찾는다.
const away = new WeakSet()
let watched = []
const watcher = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    if (isIntersecting) away.delete(target)
    else away.add(target)
    target.classList.toggle('away', !isIntersecting)
  }
})
const watch = () => {
  for (const box of watched) if (!box.isConnected) watcher.unobserve(box)
  watched = boxes()
  for (const box of watched) { box.classList.toggle('away', away.has(box)); watcher.observe(box) }
}
const paint = () => {
  const flow = $('flow')
  if (state.editing) return
  if (!state.data) return void patch(flow, '') // 고른 봇이 바뀌면 옛 그림을 남기지 않는다
  const { data, error, paused } = state
  document.body.classList.toggle('still', fresh || !flow.firstElementChild) // 처음 채울 때와 고르기 화면에서 돌아올 때는 전환 없이 바로 나온다
  fresh = false
  shown = layouts()
  const before = flow.firstElementChild && !calm.matches ? heights() : new Map(), known = new Set(news ? [] : arriving())
  const changed = patch(flow, flowView(shown, state, paused || error ? data.at : Date.now()))
  if (changed) grow(before)
  if (changed && !news) for (const motion of arriving()) if (!known.has(motion)) motion.finish()
  watch()
  wire()
  if (document.body.classList.contains('still')) { void flow.offsetHeight; document.body.classList.remove('still') }
  if (changed) follow()
}

const button = (id, name, label) => { patch($(id), icon(name)); $(id).setAttribute('aria-label', label); $(id).title = label }
// 같은 말을 다시 넣으면 화면 낭독기가 3초마다 되풀이해 읽는다.
const say = (id, text) => { if ($(id).textContent !== text) $(id).textContent = text }
const render = () => {
  const { data, error, paused, editing, bots, groups, flash } = state
  speak(orca.locale)
  document.documentElement.lang = t.lang
  document.body.classList.toggle('paused', paused || !!error)
  document.body.classList.toggle('editing', editing) // 고르는 동안은 머리가 위에 붙어 완료 버튼이 늘 보인다
  say('headline', headline(state))
  say('subline', subline(state))
  $('live').hidden = !data || paused || !!error || editing
  $('live').classList.toggle('busy', !!data && summary(data.groups).run > 0) // 주황 점은 실행 중인 일이 있을 때만
  $('notice').hidden = !notice(state)
  if (notice(state)) say('notice-text', notice(state)) // 사라지는 동안에는 적혀 있던 말을 그대로 둔다
  patch($('notice-icon'), icon('alert'))
  button('pause', paused ? 'play' : 'pause', paused ? t.resume : t.pause)
  button('gear', 'sliders', t.choose)
  $('done').textContent = t.done
  $('retry').textContent = t.retry
  $('retry').hidden = !!flash && !error
  $('pause').hidden = editing || !data
  $('gear').hidden = editing || !groups
  $('done').hidden = !editing || !bots
  $('done').disabled = !groups || !chosen(groups).length
  $('settings').hidden = !editing
  if ($('flow').hidden !== editing) fresh = true
  $('flow').hidden = editing
  $('loading').hidden = !!error || (editing ? !!bots : !!data)
  if (editing && bots) patch($('settings'), settingsView(groups, bots))
  paint()
}
const set = (change) => { state = { ...state, ...change }; render() }

const idsOf = (data) => data.groups.flatMap((group) => [...group.handoffs, ...group.bots.flatMap((bot) => bot.work.flatMap((work) => (work.by ? [work.by] : [])))]).map((item) => item.id)
const asking = () => chosen(state.groups).map(({ id, bots }) => ({ id, bots }))

const read = async () => {
  if (reading || !state.groups || state.editing) return
  const groups = asking()
  reading = true
  try {
    const data = await orca.plugin.request('flow.read', { groups, lang: t.lang }, { timeoutMs: 40_000 })
    if (state.editing || JSON.stringify(groups) !== JSON.stringify(asking())) return // 읽는 동안 고른 봇이 바뀌었다
    const seen = state.data && new Set(idsOf(state.data)), text = JSON.stringify({ ...data, at: 0 })
    know(data.people)
    knowHosts(data.hosts)
    // 받은 내용이 그대로면 다시 그리지 않는다. 읽은 시각만 새로 둔다.
    if (state.data && !state.error && text === last) state = { ...state, data }
    else { news = !!seen; set({ data, error: '' }); news = false }
    last = text
    loadFaces(data.people.filter((bot) => groups.some((group) => group.bots.includes(bot.id)) || idsFrom(data).has(bot.id)), face)
    if (seen) for (const box of boxes()) send(box, idsOf(data).filter((id) => !seen.has(id)).flatMap((id) => routeIn(box, id) ?? []))
    document.body.classList.add('ready')
    if (!seen) for (const motion of document.getAnimations()) if (motion.animationName === 'arrive') motion.finish() // 처음 읽은 문장은 새 소식이 아니다
  } catch (error) {
    console.error('봇 상태를 읽지 못했습니다:', error)
    set({ error: 'read' })
  } finally {
    reading = false
  }
}
/** 고르지 않았지만 일을 시킨 봇도 이름과 얼굴이 나온다. */
const idsFrom = (data) => new Set(data.groups.flatMap((group) => group.bots.flatMap((bot) => bot.work.flatMap((work) => [work.by, ...work.got].flatMap((item) => (item ? [item.from] : []))))))

const edit = async () => {
  set({ editing: true, error: '', groups: state.groups.length ? state.groups : [newGroup()] })
  try {
    const { bots, hosts } = await orca.plugin.request('bots.list', {}, { timeoutMs: 20_000 })
    know(bots)
    knowHosts(hosts)
    set({ bots })
    loadFaces(bots, face)
  } catch (error) {
    console.error('봇 목록을 읽지 못했습니다:', error)
    set({ error: 'list' })
  }
}
/** 봇의 대화를 Orca 창에 연다. 다른 컴퓨터의 봇은 몇 초 걸려, 그동안 누른 자리를 흐리게 한다. */
const talk = async (bot, chat) => {
  if (state.opening) return
  set({ opening: `${bot} ${chat ?? ''}` })
  const { opened } = await orca.plugin.request('chat.open', { bot, chat: chat || null }, { timeoutMs: 30_000 }).catch((error) => { console.error('대화를 열지 못했습니다:', error); return { opened: false } })
  set({ opening: '', flash: opened ? '' : t.notOpened(nameOf(bot)) })
  if (!opened) setTimeout(() => set({ flash: '' }), FLASH_MS)
}
const arrange = (groups) => { set({ groups }); keep('groups', groups) }
let typing = 0

document.addEventListener('click', (event) => {
  const at = (name) => event.target.closest(`[data-${name}]`)?.dataset
  const to = at('talk')
  if (to) return void talk(to.talk, to.chat)
  const id = at('open')?.open
  if (id) set({ open: state.open === id ? '' : id })
  const job = at('job')?.job
  if (job) set({ job: state.job === job ? '' : job, open: '' }) // 접은 작업의 원문이 강조로 남지 않게 한다
  const waiting = at('waiting')?.waiting
  if (waiting) set({ waiting: flip(state.waiting, waiting) })
  const asks = at('asks')?.asks
  if (asks) set({ asks: flip(state.asks, asks) })
  const fold = at('fold')?.fold
  if (fold) { set({ folded: flip(state.folded, fold) }); keep('folded', state.folded) }
  const pick = at('pick')
  if (pick) arrange(toggle(state.groups, pick.of, pick.pick))
  const all = at('all')
  if (all) arrange(toggleAll(state.groups, all.of, openTo(state.groups, all.of, state.bots).filter((bot) => bot.host === all.all).map((bot) => bot.id)))
  const gone = at('remove')?.remove
  if (gone) arrange(remove(state.groups, gone))
  if (event.target.closest('[data-add]')) {
    const group = newGroup()
    arrange([...state.groups, group])
    document.querySelector(`[data-name="${group.id}"]`)?.focus()
  }
})
$('settings').addEventListener('input', ({ target }) => {
  if (!target.dataset.name) return
  set({ groups: rename(state.groups, target.dataset.name, target.value) })
  clearTimeout(typing)
  typing = setTimeout(() => keep('groups', state.groups), TYPING_MS)
})
// 넘긴 맥락에 손을 대면 그 한 줄이 받는 봇까지 이어진 길을 보여 준다.
const hover = (event) => {
  const id = event.target.closest?.('[data-pass]')?.dataset.pass ?? ''
  if (id !== hovered) { hovered = id; mark() }
}
$('flow').addEventListener('pointerover', hover)
$('flow').addEventListener('pointerleave', () => { hovered = ''; mark() })
$('pause').onclick = () => { set({ paused: !state.paused }); if (!state.paused) read() }
$('gear').onclick = edit
$('done').onclick = () => {
  const groups = chosen(state.groups), known = state.data?.groups.filter((group) => groups.some((item) => item.id === group.id && item.bots.join() === group.bots.map((bot) => bot.id).join()))
  clearTimeout(typing)
  keep('groups', groups)
  if (known?.length !== groups.length) last = ''
  set({ editing: false, groups, paused: false, data: known?.length === groups.length ? state.data : null })
  read()
}
$('retry').onclick = () => (state.editing ? edit() : read())

// 화면에 적힌 흐른 시간. 실행 시간은 초마다, 나머지는 분이 넘어갈 때 글자가 바뀐다.
const passing = { since: elapsed, ago: (ms) => t.ago(duration(ms)), for: (ms) => t.running(duration(ms)) }
const tick = () => {
  if (state.paused || state.error || document.hidden) return
  const now = Date.now()
  // 흐른 시간을 적은 글은 글자가 달라진 것만 고친다. 분 단위로 적힌 것은 대부분의 초에 그대로다.
  for (const [name, words] of Object.entries(passing)) for (const node of document.querySelectorAll(`[data-${name}]`)) { const text = words(now - Number(node.dataset[name])); if (node.textContent !== text) node.textContent = text }
  // 그 밖에 때에 따라 달라지는 것(하루 안의 예약, 풍선말의 시간)은 받은 내용이 그대로여도 1분마다 다시 적는다.
  if (Math.floor(now / 60_000) !== minute) { minute = Math.floor(now / 60_000); paint() }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && !state.paused) read() })
setInterval(() => { if (!document.hidden && !state.paused) read() }, POLL_MS)
setInterval(tick, 1_000)
let width = 0
new ResizeObserver(([{ contentRect }]) => { if (contentRect.width && contentRect.width !== width) { width = contentRect.width; requestAnimationFrame(paint) } }).observe($('flow'))

const start = async () => {
  render()
  requestAnimationFrame(() => document.body.classList.add('settled')) // 첫 화면이 나온 뒤부터 화면을 오갈 때 전환을 쓴다
  const [groups, folded, tones] = await Promise.all(['groups', 'folded', 'tones'].map((key) => Promise.resolve(orca.storage.get(key)).catch(() => null)))
  set({ groups: restore(groups), folded: Array.isArray(folded) ? folded : [], tones: tones && typeof tones === 'object' ? tones : {} })
  if (chosen(state.groups).length) read()
  else edit() // 처음에는 아무 봇도 고르지 않은 상태라 고르는 화면부터 연다
}
start()
