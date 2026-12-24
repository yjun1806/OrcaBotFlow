import type { Work } from '../src/types.ts'
import { avatar, nameOf } from './bots.ts'
import { icon } from './icons.ts'
import { esc } from './text.ts'
import { t } from './words.ts'

/** 누구에게 받은 일인지: 「준 봇의 얼굴 → 제목」. 접힌 카드에서도 제목 앞에 놓인다. 스스로 나눈 일과 예약에는 준 봇이 없어 붙지 않는다. */
export const giverMark = (work: Work, bot: string): string => {
  const { by, asked } = work, mine = !by && asked?.kind === 'direct'
  if (!mine && (!by || by.from === bot)) return ''
  const label = esc(t.from(by ? nameOf(by.from) : t.me, t.given))
  return `<span class="from" data-key="from" role="img" aria-label="${label}" title="${label}">${by ? avatar(by.from, { size: 'tiny' }) : `<span class="avatar tiny me" aria-hidden="true">${icon('person')}</span>`}${icon('given')}</span>`
}
