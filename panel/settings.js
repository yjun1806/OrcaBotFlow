import { avatar, hostIcon, hostName } from './bots.js'
import { openTo, titleOf } from './groups.js'
import { esc, icon } from './util.js'

const pill = (group, bot) => {
  const on = group.bots.includes(bot.id)
  return `<button class="pill" data-key="pill-${esc(bot.id)}" data-pick="${esc(bot.id)}" data-of="${esc(group.id)}" aria-pressed="${on}" title="${esc(bot.about ? `${bot.name}: ${bot.about}` : bot.name)}">${avatar(bot.id, { size: 'small' })}<span>${esc(bot.name)}</span>${on ? icon('check') : ''}</button>`
}
const host = (group, name, bots) => {
  const all = bots.every((bot) => group.bots.includes(bot.id))
  return `<div class="host" data-key="host-${esc(name)}"><p><span class="host-name">${hostIcon(name)}${esc(hostName(name))}</span><button class="text-button" data-all="${esc(name)}" data-of="${esc(group.id)}">${all ? '모두 빼기' : '모두 고르기'}</button></p><div class="pills">${bots.map((bot) => pill(group, bot)).join('')}</div></div>`
}
const card = (groups, group, i, bots) => {
  const open = openTo(groups, group.id, bots), hosts = [...new Set(open.map((bot) => bot.host))]
  return `<section class="pick" data-key="pick-${esc(group.id)}"><div class="pick-head"><input data-name="${esc(group.id)}" value="${esc(group.name)}" placeholder="${esc(titleOf({ name: '' }, i))}" aria-label="그룹 이름" maxlength="40" spellcheck="false" />
    ${groups.length > 1 ? `<button class="icon-button" data-remove="${esc(group.id)}" aria-label="${esc(titleOf(group, i))} 지우기" title="그룹 지우기">${icon('trash')}</button>` : ''}</div>
    ${hosts.map((name) => host(group, name, open.filter((bot) => bot.host === name))).join('') || '<p class="none">모든 봇이 다른 그룹에 있습니다.</p>'}</section>`
}

/** 그룹을 만들고 볼 봇을 고른다. */
export const settingsView = (groups, bots) => `${groups.map((group, i) => card(groups, group, i, bots)).join('')}
  <button class="add" data-key="add" data-add>${icon('plus')}그룹 추가</button>`
