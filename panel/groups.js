import { t } from './words.js'

// 그룹은 { id, name, bots } 목록이다. 봇 하나는 그룹 하나에만 들어간다.
export const newGroup = () => ({ id: `g${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name: '', bots: [] })
export const titleOf = (group, i) => group.name.trim() || t.group(i + 1)
export const chosen = (groups) => groups.filter((group) => group.bots.length)

const change = (groups, id, edit) => groups.map((group) => (group.id === id ? { ...group, ...edit(group) } : group))
export const rename = (groups, id, name) => change(groups, id, () => ({ name }))
export const remove = (groups, id) => { const left = groups.filter((group) => group.id !== id); return left.length ? left : [newGroup()] }

/** 이 그룹에서 고를 수 있는 봇. 다른 그룹에 든 봇은 뺀다. */
export const openTo = (groups, id, bots) => {
  const taken = new Set(groups.filter((group) => group.id !== id).flatMap((group) => group.bots))
  return bots.filter((bot) => !taken.has(bot.id))
}
const without = (groups, ids) => groups.map((group) => ({ ...group, bots: group.bots.filter((bot) => !ids.includes(bot)) }))
export const put = (groups, id, ids) => change(without(groups, ids), id, (group) => ({ bots: [...group.bots, ...ids] }))
export const toggle = (groups, id, bot) => (groups.find((group) => group.id === id)?.bots.includes(bot) ? without(groups, [bot]) : put(groups, id, [bot]))
/** 모두 골랐으면 모두 빼고, 아니면 남은 것을 모두 넣는다. */
export const toggleAll = (groups, id, ids) => {
  const own = groups.find((group) => group.id === id)?.bots ?? [], left = ids.filter((bot) => !own.includes(bot))
  return left.length ? put(groups, id, left) : without(groups, ids)
}

/** 저장된 값이 깨졌으면 버리고 새로 고르게 한다. */
export const restore = (saved) => (Array.isArray(saved) ? saved : []).filter((group) => typeof group?.id === 'string' && Array.isArray(group.bots))
  .map((group) => ({ id: group.id, name: typeof group.name === 'string' ? group.name : '', bots: [...new Set(group.bots.filter((bot) => typeof bot === 'string'))] }))
