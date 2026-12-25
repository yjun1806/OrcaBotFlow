import type { Bot } from '../src/types.ts'
import { avatar, hostIcon, hostName } from './bots.ts'
import { chosen, openTo, type Team, titleOf } from './groups.ts'
import { icon } from './icons.ts'
import { esc } from './text.ts'
import { t } from './words.ts'

const pill = (group: Team, bot: Bot) => {
  const on = group.bots.includes(bot.id)
  return `<button class="pill" data-key="pill-${esc(bot.id)}" data-pick="${esc(bot.id)}" data-of="${esc(group.id)}" aria-pressed="${on}" title="${esc(bot.about ? `${bot.name}: ${bot.about}` : bot.name)}">${avatar(bot.id)}<span dir="auto">${esc(bot.name)}</span>${icon(on ? 'check' : 'plus')}</button>`
}
const machine = (group: Team, id: string, bots: readonly Bot[]) => {
  const all = bots.every((bot) => group.bots.includes(bot.id))
  return `<div class="host" data-key="host-${esc(id)}"><p><span class="host-name">${hostIcon(id)}${esc(hostName(id))}</span><button class="text-button" data-all="${esc(id)}" data-of="${esc(group.id)}">${all ? t.none : t.all}</button></p><div class="pills">${bots.map((bot) => pill(group, bot)).join('')}</div></div>`
}
const card = (groups: readonly Team[], group: Team, i: number, bots: readonly Bot[]) => {
  const open = openTo(groups, group.id, bots), hosts = [...new Set(open.map((bot) => bot.host))]
  return `<section class="pick" data-key="pick-${esc(group.id)}"><div class="pick-head"><input data-name="${esc(group.id)}" value="${esc(group.name)}" placeholder="${esc(titleOf({ name: '' }, i))}" aria-label="${t.groupName}" maxlength="40" spellcheck="false" dir="auto" />
    ${groups.length > 1 ? `<button class="icon-button" data-remove="${esc(group.id)}" aria-label="${esc(t.removeNamed(titleOf(group, i)))}" title="${t.removeGroup}">${icon('trash')}</button>` : ''}</div>
    ${hosts.map((id) => machine(group, id, open.filter((bot) => bot.host === id))).join('') || `<p class="none">${bots.length ? t.noneLeft : t.noBots}</p>`}</section>`
}
const notifyRow = (on: boolean) => `<button class="notify" data-key="notify" data-notify role="switch" aria-checked="${on}"><span><b>${t.notify}</b><small>${t.notifyHint}</small></span><i class="switch" aria-hidden="true"></i></button>`

/** 그룹을 만들고 볼 봇을 고른다. 알림은 맨 아래에서 켜고 끈다. 봇이 하나도 없으면 고를 것이 없으므로 안내만 둔다. */
export const settingsView = (groups: readonly Team[], bots: readonly Bot[], notify: boolean): string => (!bots.length && !chosen(groups).length ? `<section class="pick" data-key="none"><p class="none">${t.noBots}</p></section>` : `${groups.map((group, i) => card(groups, group, i, bots)).join('')}
  <button class="add" data-key="add" data-add>${icon('plus')}${t.addGroup}</button>${notifyRow(notify)}`)
