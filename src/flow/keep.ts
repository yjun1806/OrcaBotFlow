import { savedGroups, withRoster } from '../bots/groups.ts'
import { reach } from '../orca/reach.ts'
import { get, READS } from '../orca/reads.ts'
import type { Orca } from '../plugin.ts'
import { messageOf, pool } from '../util/run.ts'
import { keepHeard } from './told.ts'

const EVERY_MS = 600_000, SOON_MS = 5_000 // 사람이 한 말은 이보다 드물게 읽으면 바쁜 봇의 대화에서 밀려난다
/** 함께 일하는 봇들이 들은 말을, 화면을 열지 않은 동안에도 가끔 읽어 기억한다. */
export const keepTeams = (orca: Orca): void => {
  let timer: NodeJS.Timeout | undefined
  const failed = (error: unknown) => console.error('봇이 들은 말을 읽지 못했습니다:', messageOf(error))
  const look = async () => {
    const teams = (await savedGroups(orca)).filter((bots) => bots.length > 1)
    await pool(await withRoster(teams.flat()), 2, (bot) => reach(bot.host, () => keepHeard(bot), () => get(READS.working(), bot.host)).catch(failed))
  }
  const plan = (ms: number) => { clearTimeout(timer); timer = setTimeout(() => { void look().catch(failed).finally(() => plan(EVERY_MS)) }, ms) }
  orca.storage.onDidChange(({ key }) => { if (key === 'groups') plan(SOON_MS) })
  plan(SOON_MS)
}
