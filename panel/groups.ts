import { t } from './words.ts'

/** 사용자가 묶은 봇. 봇 하나는 그룹 하나에만 들어간다. */
export type Team = { id: string; name: string; bots: string[] }
type Teams = readonly Team[]
export const newGroup = (): Team => ({ id: `g${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name: '', bots: [] })
export const titleOf = (group: Pick<Team, 'name'>, i: number): string => group.name.trim() || t.group(i + 1)
export const chosen = (groups: Teams): Team[] => groups.filter((group) => group.bots.length)

const change = (groups: Teams, id: string, edit: (group: Team) => Partial<Team>): Team[] => groups.map((group) => (group.id === id ? { ...group, ...edit(group) } : group))
export const rename = (groups: Teams, id: string, name: string): Team[] => change(groups, id, () => ({ name }))
export const remove = (groups: Teams, id: string): Team[] => { const left = groups.filter((group) => group.id !== id); return left.length ? left : [newGroup()] }

/** 이 그룹에서 고를 수 있는 봇. 다른 그룹에 든 봇은 뺀다. */
export const openTo = <T extends { id: string }>(groups: Teams, id: string, bots: readonly T[]): T[] => {
  const taken = new Set(groups.filter((group) => group.id !== id).flatMap((group) => group.bots))
  return bots.filter((bot) => !taken.has(bot.id))
}
const without = (groups: Teams, ids: readonly string[]): Team[] => groups.map((group) => ({ ...group, bots: group.bots.filter((bot) => !ids.includes(bot)) }))
export const put = (groups: Teams, id: string, ids: readonly string[]): Team[] => change(without(groups, ids), id, (group) => ({ bots: [...group.bots, ...ids] }))
export const toggle = (groups: Teams, id: string, bot: string): Team[] => (groups.find((group) => group.id === id)?.bots.includes(bot) ? without(groups, [bot]) : put(groups, id, [bot]))
/** 모두 골랐으면 모두 빼고, 아니면 남은 것을 모두 넣는다. */
export const toggleAll = (groups: Teams, id: string, ids: readonly string[]): Team[] => {
  const own = groups.find((group) => group.id === id)?.bots ?? [], left = ids.filter((bot) => !own.includes(bot))
  return left.length ? put(groups, id, left) : without(groups, ids)
}

const isList = (value: unknown): value is unknown[] => Array.isArray(value)
/** 저장된 값이 깨졌으면 버리고 새로 고르게 한다. */
export const restore = (saved: unknown): Team[] => (isList(saved) ? saved : []).flatMap((group) => {
  if (!group || typeof group !== 'object' || !('id' in group) || typeof group.id !== 'string' || !('bots' in group) || !isList(group.bots)) return []
  return [{ id: group.id, name: 'name' in group && typeof group.name === 'string' ? group.name : '', bots: [...new Set(group.bots.filter((bot) => typeof bot === 'string'))] }]
})
