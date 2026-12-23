import * as z from 'zod/mini'
import { openChat } from '../bots/open.ts'
import { readRoster } from '../bots/roster.ts'
import { reach } from '../orca/reach.ts'
import { get, READS } from '../orca/reads.ts'
import type { Orca } from '../plugin.ts'
import type { Ask, Bot, Flow } from '../types.ts'
import { messageOf, once, pool } from '../util/run.ts'
import { asksOf } from '../work/asks.ts'
import { recent } from '../work/lists.ts'
import { type BotAsk, fromFlow, inOrder, itemOf, keyOf, noticeOf, withBot } from './alert.ts'
import { langOf } from './words.ts'

// 패널을 닫아 두어도 고른 봇이 사람의 답을 기다리면 알린다. 이것만 드물게 읽으므로 거의 쉬고 있다.
const EVERY_MS = 60_000, FRESH_MS = 25_000, SOON_MS = 1_500
const REMEMBER = 500 // 이미 알린 것을 기억하는 수
const GROUPS = z.array(z.object({ bots: z.array(z.string()) }))
const WATCHED = new Set(['groups', 'notify', 'lang'])

const readAsks = async ({ id, name, host }: Bot): Promise<Ask[]> =>
  recent(id, FRESH_MS)?.asks ?? asksOf((await reach(host, () => get(READS.asks({ id, name }), host), () => get(READS.working(), host))).items, Date.now())

export type Watch = { seen(flow: Flow): void }
export const watchAsks = (orca: Orca): Watch => {
  let known: ReadonlySet<string> | null = null, waiting: readonly BotAsk[] = [], shown = '', timer: NodeJS.Timeout | undefined

  const tell = async (asks: readonly BotAsk[]) => {
    const [notify, saved] = await Promise.all([orca.storage.get('notify'), orca.storage.get('lang')]), lang = langOf(saved), notice = notify === true ? noticeOf(asks, known, lang) : null, item = itemOf(asks, lang)
    waiting = asks
    known = new Set([...(known ?? []), ...asks.map(keyOf)].slice(-REMEMBER))
    if (JSON.stringify(item) !== shown) await orca.host.call('statusBar.update', item)
    shown = JSON.stringify(item)
    if (notice) await orca.host.call('notifications.show', notice)
  }
  const look = async () => {
    const picked = new Set((GROUPS.safeParse(await orca.storage.get('groups')).data ?? []).flatMap((group) => group.bots))
    const bots = picked.size ? (await once('bots', readRoster)).bots.filter((bot) => picked.has(bot.id)) : []
    const asks = await pool(bots, 4, async (bot) => readAsks(bot).then((found) => withBot(bot, found), () => waiting.filter((ask) => ask.bot === bot.id)))
    await tell(inOrder(asks.flat()))
  }
  const safely = (run: () => Promise<void>) => once('asks', run).catch((error: unknown) => console.error('답이 필요한 일을 확인하지 못했습니다:', messageOf(error)))
  const plan = (ms: number) => { clearTimeout(timer); timer = setTimeout(() => { void safely(look).finally(() => plan(EVERY_MS)) }, ms) }

  orca.commands.register('asks.open', async () => {
    const [first] = waiting, bot = first && (await once('bots', readRoster)).bots.find((item) => item.id === first.bot)
    if (bot) await openChat(orca.host, bot, first.chat)
  })
  orca.storage.onDidChange(({ key }) => { if (WATCHED.has(key)) plan(SOON_MS) })
  plan(SOON_MS)
  // 화면이 열려 있으면 화면이 읽은 것으로 바로 맞추고, 따로 읽는 것은 미룬다.
  return { seen: (flow) => { void safely(() => tell(fromFlow(flow, waiting))); plan(EVERY_MS) } }
}
