import type { AskedKind, DoingKind, LetterKind } from '../src/types.ts'
import { esc } from './text.ts'

const ICONS = {
  pause: '<path d="M5.5 3.5v9M10.5 3.5v9"/>',
  play: '<path d="M5 3.2v9.6L12.6 8Z"/>',
  sliders: '<path d="M2.5 5h6M12 5h1.5M2.5 11H4M7.5 11h6"/><circle cx="10.2" cy="5" r="1.7"/><circle cx="5.8" cy="11" r="1.7"/>',
  // 실행 환경: Orca와 같은 Lucide의 monitor와 server
  local: '<g transform="scale(.6667)" stroke-width="2"><rect width="20" height="14" x="2" y="3" rx="2"/><path d="M8 21h8M12 17v4"/></g>',
  server: '<g transform="scale(.6667)" stroke-width="2"><rect width="20" height="8" x="2" y="2" rx="2"/><rect width="20" height="8" x="2" y="14" rx="2"/><path d="M6 6h.01M6 18h.01"/></g>',
  chat: '<path d="M13.5 10a1.5 1.5 0 0 1-1.5 1.5H5.2l-2.7 2.6V3.6a1.5 1.5 0 0 1 1.5-1.5h8a1.5 1.5 0 0 1 1.5 1.5Z"/>',
  plus: '<path d="M8 3.5v9M3.5 8h9"/>',
  check: '<path d="M3.5 8.4 6.6 11.5 12.5 4.8"/>',
  trash: '<path d="M3 4.5h10M6.5 4.5v-1h3v1M4.5 4.5l.5 8h6l.5-8"/>',
  person: '<circle cx="8" cy="5.6" r="2.6"/><path d="M3.2 13.4c.5-2.7 2.4-4.1 4.8-4.1s4.3 1.4 4.8 4.1"/>',
  chevron: '<path d="M4 6l4 4 4-4"/>',
  alert: '<circle cx="8" cy="8" r="5.75"/><path d="M8 5.2v3.3M8 10.8h.01"/>',
  // 아래는 Orca와 같은 Lucide의 모양이다. 지금 하는 일, 받은 것의 종류, 줄의 이름 앞에 쓴다.
  terminal: '<g transform="scale(.6667)" stroke-width="2"><path d="M12 19h8M4 17l6-6-6-6"/></g>',
  pencil: '<g transform="scale(.6667)" stroke-width="2"><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497zM15 5l4 4"/></g>',
  book: '<g transform="scale(.6667)" stroke-width="2"><path d="M12 7v14M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/></g>',
  globe: '<g transform="scale(.6667)" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20M2 12h20"/></g>',
  brain: '<g transform="scale(.6667)" stroke-width="2"><path d="M12 18V5M15 13a4.17 4.17 0 0 1-3-4 4.17 4.17 0 0 1-3 4M17.598 6.5A3 3 0 1 0 12 5a3 3 0 1 0-5.598 1.5M17.997 5.125a4 4 0 0 1 2.526 5.77M18 18a4 4 0 0 0 2-7.464M19.967 17.483A4 4 0 1 1 12 18a4 4 0 1 1-7.967-.517M6 18a4 4 0 0 1-2-7.464M6.003 5.125a4 4 0 0 0-2.526 5.77"/></g>',
  hourglass: '<g transform="scale(.6667)" stroke-width="2"><path d="M5 22h14M5 2h14M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2"/></g>',
  fork: '<g transform="scale(.6667)" stroke-width="2"><circle cx="12" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><circle cx="18" cy="6" r="3"/><path d="M18 9v2c0 .6-.4 1-1 1H7c-.6 0-1-.4-1-1V9M12 12v3"/></g>',
  wrench: '<g transform="scale(.6667)" stroke-width="2"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.106-3.105c.32-.322.863-.22.983.218a6 6 0 0 1-8.259 7.057l-7.91 7.91a1 1 0 0 1-2.999-3l7.91-7.91a6 6 0 0 1 7.057-8.259c.438.12.54.662.219.984z"/></g>',
  clock: '<g transform="scale(.6667)" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></g>',
  stop: '<g transform="scale(.6667)" stroke-width="2"><path d="M12 16h.01M12 8v4M15.312 2a2 2 0 0 1 1.414.586l4.688 4.688A2 2 0 0 1 22 8.688v6.624a2 2 0 0 1-.586 1.414l-4.688 4.688a2 2 0 0 1-1.414.586H8.688a2 2 0 0 1-1.414-.586l-4.688-4.688A2 2 0 0 1 2 15.312V8.688a2 2 0 0 1 .586-1.414l4.688-4.688A2 2 0 0 1 8.688 2z"/></g>',
  unknown: '<g transform="scale(.6667)" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3M12 17h.01"/></g>',
  question: '<g transform="scale(.6667)" stroke-width="2"><path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3M12 17h.01"/></g>',
  swap: '<g transform="scale(.6667)" stroke-width="2"><path d="M16 3l4 4-4 4M20 7H4M8 21l-4-4 4-4M4 17h16"/></g>',
  warn: '<g transform="scale(.6667)" stroke-width="2"><path d="M21.73 18l-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3M12 9v4M12 17h.01"/></g>',
  done: '<g transform="scale(.6667)" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M9 12l2 2 4-4"/></g>',
  reply: '<g transform="scale(.6667)" stroke-width="2"><path d="M20 18v-2a4 4 0 0 0-4-4H4M9 17l-5-5 5-5"/></g>',
  // 그래프의 화살표처럼 준 쪽에서 받은 쪽을 가리킨다
  given: '<path d="M2.5 8h11M9.8 4.3 13.5 8l-3.7 3.7"/>',
  news: '<g transform="scale(.6667)" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></g>',
  plan: '<g transform="scale(.6667)" stroke-width="2"><path d="M16 14v2.2l1.6 1M16 2v4M21 7.5V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3.5M3 10h5M8 2v4"/><circle cx="16" cy="16" r="6"/></g>',
  moon: '<g transform="scale(.6667)" stroke-width="2"><path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/></g>',
  cut: '<g transform="scale(.6667)" stroke-width="2"><path d="M10.94 5.274A7 7 0 0 1 15.71 10h1.79a4.5 4.5 0 0 1 4.222 6.057M18.796 18.81A4.5 4.5 0 0 1 17.5 19H9A7 7 0 0 1 5.79 5.78M2 2l20 20"/></g>',
  begin: '<g transform="scale(.6667)" stroke-width="2"><path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"/></g>',
  mail: '<g transform="scale(.6667)" stroke-width="2"><path d="M22 7l-8.991 5.727a2 2 0 0 1-2.009 0L2 7"/><rect x="2" y="4" width="20" height="16" rx="2"/></g>',
  inbox: '<g transform="scale(.6667)" stroke-width="2"><path d="M22 12h-6l-2 3h-4l-2-3H2M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></g>',
  picture: '<g transform="scale(.6667)" stroke-width="2"><rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></g>',
  note: '<g transform="scale(.6667)" stroke-width="2"><path d="M21 9a2.4 2.4 0 0 0-.706-1.706l-3.588-3.588A2.4 2.4 0 0 0 15 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2zM15 3v5a1 1 0 0 0 1 1h5"/></g>',
  // 꺼진 세션: Lucide의 power-off
  off: '<g transform="scale(.6667)" stroke-width="2"><path d="M18.36 6.64A9 9 0 0 1 20.77 15M6.16 6.16a9 9 0 1 0 12.68 12.68M12 2v4M2 2l20 20"/></g>',
  // 멈춘 봇: Lucide의 circle-pause
  halt: '<g transform="scale(.6667)" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M10 15V9M14 15V9"/></g>',
  // 사용 한도: Orca의 앱이 한도에 걸린 대화에 붙이는 것과 같은 모양이다
  gauge: '<g transform="scale(.6667)" stroke-width="2"><path d="M3.34 19a10 10 0 1 1 17.32 0M12 14l5-5M19 6l1.5-1.5"/></g>',
  close: '<path d="M4 4l8 8M12 4l-8 8"/>'
}
export type Icon = keyof typeof ICONS
export const icon = (name: Icon, more = ''): string => `<svg class="icon${more && ` ${more}`}" viewBox="0 0 16 16" aria-hidden="true">${ICONS[name]}</svg>`
/** 옆에 말이 없어, 손을 대거나 화면 낭독기로 읽을 때 이름이 나와야 하는 아이콘. */
export const sign = (name: Icon, label: string): string => `<span class="sign" role="img" aria-label="${esc(label)}" title="${esc(label)}">${icon(name)}</span>`

export const DOING: Readonly<Record<DoingKind | 'unknown', Icon>> = { command: 'terminal', edit: 'pencil', read: 'book', delegate: 'fork', web: 'globe', tool: 'wrench', think: 'brain', background: 'hourglass', wait: 'clock', gone: 'off', blocked: 'stop', limit: 'gauge', unknown: 'unknown' }
export const LETTER: Readonly<Record<LetterKind, Icon>> = { question: 'question', handoff: 'swap', trouble: 'warn', done: 'done', answer: 'reply', news: 'news' }
export const ASKED: Readonly<Record<AskedKind, Icon>> = { schedule: 'plan', direct: 'person', report: 'inbox', message: 'mail' }
