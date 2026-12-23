import * as z from 'zod/mini'
import { openChat } from '../bots/open.ts'
import { readRoster } from '../bots/roster.ts'
import { keepHeard } from '../flow/told.ts'
import { reach } from '../orca/reach.ts'
import { get, isMissing, READS } from '../orca/reads.ts'
import type { Orca } from '../plugin.ts'
import type { Ask, Bot, Flow } from '../types.ts'
import { failing, messageOf, once, pool } from '../util/run.ts'
import { asksOf } from '../work/asks.ts'
import { recent } from '../work/lists.ts'
import { type BotAsk, fromFlow, inOrder, itemOf, type Known, knownAfter, type Look, noticeOf, withBot } from './alert.ts'
import { langOf } from './words.ts'

// 패널을 닫아 두어도 고른 봇이 사람의 답을 기다리면 알린다. 이것만 드물게 읽으므로 거의 쉬고 있다.
const EVERY_MS = 60_000, FRESH_MS = 25_000, SOON_MS = 1_500
const HEARD_MS = 600_000 // 사람이 한 말은 이보다 드물게 읽으면 바쁜 봇의 대화에서 밀려난다
const GROUPS = z.catch(z.array(z.catch(z.object({ bots: z.array(z.string()) }), { bots: [] })), [])
const HIDDEN = itemOf([], 'en')
const WATCHED = new Set(['groups', 'notify', 'lang'])

/** 화면이 방금 읽어 둔 것이 있으면 그것을 쓴다. 할 일 목록이 없는 Orca에는 묻는 일도 없다. */
const readAsks = async ({ id, name, host }: Bot): Promise<Ask[]> => {
  const old = recent(id, FRESH_MS)
  if (old?.asksRead) return old.asks
  return reach(host, () => get(READS.asks({ id, name }), host), () => get(READS.working(), host)).then(({ items }) => asksOf(items, Date.now()), (error: unknown) => { if (isMissing(error)) return []; throw error })
}

export type Watch = { seen(flow: Flow, picked: readonly string[]): void }
export const watchAsks = (orca: Orca): Watch => {
  let heardAt = 0, known: Known = new Map(), waiting: readonly BotAsk[] = [], shown = JSON.stringify(HIDDEN), timer: NodeJS.Timeout | undefined

  const tell = async (look: Look) => {
    const { asks } = look
    const [notify, saved] = await Promise.all([orca.storage.get('notify'), orca.storage.get('lang')]), lang = langOf(saved), notice = notify === true ? noticeOf(asks, known, lang) : null, item = itemOf(asks, lang)
    waiting = asks
    known = knownAfter(known, look)
    if (JSON.stringify(item) !== shown) await orca.host.call('statusBar.update', item)
    shown = JSON.stringify(item)
    if (notice) await orca.host.call('notifications.show', notice)
  }
  const look = async () => {
    const groups = GROUPS.parse(await orca.storage.get('groups')), picked = new Set(groups.flatMap((group) => group.bots)), team = new Set(groups.filter((group) => group.bots.length > 1).flatMap((group) => group.bots))
    const bots = picked.size ? (await once('bots', readRoster)).bots.filter((bot) => picked.has(bot.id)) : []
    const found = await pool(bots, 4, async (bot) => readAsks(bot).then((asks) => ({ bot: bot.id, ok: true, asks: withBot(bot, asks) }), () => ({ bot: bot.id, ok: false, asks: waiting.filter((ask) => ask.bot === bot.id) })))
    await tell({ asks: inOrder(found.flatMap((item) => item.asks)), read: new Set(found.filter((item) => item.ok).map((item) => item.bot)) })
    if (Date.now() - heardAt < HEARD_MS) return
    heardAt = Date.now()
    await pool(bots.filter((bot) => team.has(bot.id)), 2, (bot) => reach(bot.host, () => keepHeard(bot), () => get(READS.working(), bot.host)).catch((error: unknown) => console.error('봇이 들은 말을 읽지 못했습니다:', messageOf(error))))
  }
  const safely = (run: () => Promise<void>) => once('asks', run).catch((error: unknown) => console.error('답이 필요한 일을 확인하지 못했습니다:', messageOf(error)))
  const plan = (ms: number) => { clearTimeout(timer); timer = setTimeout(() => { void safely(look).finally(() => plan(EVERY_MS)) }, ms) }

  orca.commands.register('asks.open', async () => {
    // 가장 오래 기다린 것부터. 꺼진 컴퓨터의 봇처럼 열 수 없으면 그다음 것을 연다.
    const { bots } = await once('bots', readRoster).catch(failing('봇 목록 조회 실패'))
    for (const ask of waiting) {
      const bot = bots.find((item) => item.id === ask.bot)
      if (bot && await openChat(orca.host, bot, ask.chat).then(({ opened }) => opened, (error: unknown) => { console.error('대화를 열지 못해 다음 것을 엽니다:', messageOf(error)); return false })) return
    }
  })
  orca.storage.onDidChange(({ key }) => { if (WATCHED.has(key)) plan(SOON_MS) })
  void safely(async () => { await orca.host.call('statusBar.update', HIDDEN) }) // 명단을 읽지 못해도 빈 자리가 보이지 않게 먼저 감춘다
  plan(SOON_MS)
  // 화면이 열려 있으면 화면이 읽은 것으로 바로 맞추고, 따로 읽는 것은 미룬다.
  return { seen: (flow, picked) => { void safely(() => tell(fromFlow(flow, picked, waiting))); plan(EVERY_MS) } }
}
