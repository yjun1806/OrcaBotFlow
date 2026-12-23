import * as z from 'zod/mini'
import type { Orca } from '../plugin.ts'
import type { Bot } from '../types.ts'
import { once } from '../util/run.ts'
import { readRoster } from './roster.ts'

const GROUPS = z.catch(z.array(z.catch(z.object({ bots: z.array(z.string()) }), { bots: [] })), [])
/** 화면에서 묶어 저장한 그룹마다 고른 봇. */
export const savedGroups = async (orca: Orca): Promise<string[][]> => GROUPS.parse(await orca.storage.get('groups')).map((group) => group.bots)
/** 봇의 이름과 있는 컴퓨터를 붙인다. 고른 것이 없으면 아무것도 읽지 않는다. */
export const withRoster = async (ids: readonly string[]): Promise<Bot[]> => {
  const wanted = new Set(ids)
  return wanted.size ? (await once('bots', readRoster)).bots.filter((bot) => wanted.has(bot.id)) : []
}
