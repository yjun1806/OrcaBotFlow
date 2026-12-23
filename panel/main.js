import { assignTones, hostName, know, knowHosts, loadFaces, nameOf, setTones } from './bots.js'
import { chosen, newGroup, remove, rename, restore, titleOf, toggle, toggleAll, openTo } from './groups.js'
import { layoutOf } from './layout.js'
import { settingsView } from './settings.js'
import { clock, elapsed, icon, patch } from './util.js'
import { flowView, summary } from './view.js'
import { drawWires, point, send } from './wires.js'
import { speak, t } from './words.js'

const POLL_MS = 3_000, TYPING_MS = 400, FLASH_MS = 6_000
const $ = (id) => document.getElementById(id)

let state = { groups: null, folded: [], tones: {}, bots: null, editing: false, data: null, error: '', open: '', job: '', waiting: [], asks: [], opening: '', flash: '', paused: false }
let routes = new Map()
let reading = false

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
const mark = () => { for (const box of boxes()) point(box, routeIn(box, hovered || state.open)) }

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
const paint = () => {
  if (!state.data || state.editing) return
  const { data, error, paused } = state, views = layouts()
  patch($('flow'), flowView(views, state, paused || error ? data.at : Date.now()))
  routes = new Map(views.flatMap(({ group, layout }) => {
    const box = boxes().find((item) => item.dataset.flow === group.id)
    return box ? [...drawWires(box, layout)].map(([id, route]) => [id, { ...route, group: group.id }]) : []
  }))
  mark()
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
  $('subline').classList.toggle('live', !!data && !paused && !error && !editing)
  $('subline').classList.toggle('busy', !!data && summary(data.groups).run > 0) // 주황 점은 실행 중인 일이 있을 때만
  $('notice').hidden = !notice(state)
  say('notice-text', notice(state))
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
    const seen = state.data && new Set(idsOf(state.data))
    know(data.people)
    knowHosts(data.hosts)
    set({ data, error: '' })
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
  set({ editing: false, groups, paused: false, data: known?.length === groups.length ? state.data : null })
  read()
}
$('retry').onclick = () => (state.editing ? edit() : read())

const tick = () => {
  if (state.paused || state.error || document.hidden) return
  const now = Date.now()
  for (const node of document.querySelectorAll('[data-since]')) node.textContent = elapsed(now - Number(node.dataset.since))
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && !state.paused) read() })
setInterval(() => { if (!document.hidden && !state.paused) read() }, POLL_MS)
setInterval(tick, 1_000)
let width = 0
new ResizeObserver(([{ contentRect }]) => { if (contentRect.width && contentRect.width !== width) { width = contentRect.width; requestAnimationFrame(paint) } }).observe($('flow'))

const start = async () => {
  render()
  const [groups, folded, tones] = await Promise.all(['groups', 'folded', 'tones'].map((key) => Promise.resolve(orca.storage.get(key)).catch(() => null)))
  set({ groups: restore(groups), folded: Array.isArray(folded) ? folded : [], tones: tones && typeof tones === 'object' ? tones : {} })
  if (chosen(state.groups).length) read()
  else edit() // 처음에는 아무 봇도 고르지 않은 상태라 고르는 화면부터 연다
}
start()
