import { todayOf } from '../src/flow/today.ts'
import type { Finished, Item, Lang, Today, Work } from '../src/types.ts'
import { liveWith } from '../src/work/items.ts'

// 지어낸 팀이 오늘 끝낸 일. 시간마다 몇 개가 끝났는지를 정해 두고 차례로 나눠 준다.
type Done = readonly [bot: string, en: string, ko: string, noteEn?: string, noteKo?: string]
const SHOP_HOURS = [0, 0, 0, 0, 0, 0, 0, 1, 2, 4, 3, 5, 1, 3, 4, 2, 5, 3, 1, 0, 2, 3, 1, 1], HOME_HOURS = [0, 0, 0, 0, 0, 0, 0, 1, 0, 2, 0, 0, 1]
const SHOP: readonly Done[] = [
  ['river', 'Move saved cards to the new checkout', '저장한 카드를 새 결제 화면으로 옮기기', 'Cards saved before today show up without signing in again.', '전에 저장한 카드가 다시 로그인하지 않아도 나옵니다.'], ['wren', 'Match the button sizes on checkout', '결제 화면의 버튼 크기 맞추기'], ['moss', 'Test merging carts at sign-in', '로그인하면 장바구니가 합쳐지는지 시험', 'All 14 cases passed. Items added on both devices are kept once.', '14가지를 모두 통과했습니다. 두 기기에서 담은 상품은 한 번만 남습니다.'],
  ['river', 'Fix addresses that were not saved', '배송지가 저장되지 않던 오류 고치기', 'The form dropped addresses with a unit number.', '동과 호수를 적은 주소가 저장에서 빠지고 있었습니다.'], ['wren', 'Draw the empty cart page', '빈 장바구니 화면 그리기'], ['river', 'Find why order lookups are slow', '주문 조회가 느린 원인 찾기', 'An index was missing. Lookups went from 2.1 to 0.2 seconds.', '색인이 빠져 있었습니다. 조회가 2.1초에서 0.2초로 줄었습니다.'], ['moss', 'Test using a coupon twice', '쿠폰을 두 번 쓰는 경우 시험'],
  ['river', 'Send order emails only once', '주문 메일을 한 번만 보내기'], ['wren', 'Keep the total visible while scrolling', '스크롤해도 합계가 보이게 하기'], ['maple', 'Review the checkout design', '결제 화면 디자인 검토', 'Approved with two spacing changes.', '간격 두 곳만 고치기로 하고 승인했습니다.'], ['river', 'Retry failed payments once', '실패한 결제를 한 번 더 시도하기'],
  ['wren', 'Fix the photo crop on phones', '휴대폰에서 잘리는 상품 사진 고치기', 'Checked on six phones.', '휴대폰 여섯 대에서 확인했습니다.'], ['moss', 'Test checkout on a slow connection', '느린 회선에서 결제 시험', 'Checkout finishes in 9 seconds on 3G.', '3G에서도 9초 안에 결제가 끝납니다.'], ['river', 'Remove the unused cart table', '쓰지 않는 장바구니 표 지우기']
]
const HOME: readonly Done[] = [['otto', 'File the phone bill', '휴대폰 요금 정리'], ['juno', 'Check train times for Friday', '금요일 기차 시간 확인'], ['juno', 'Summarize overnight mail', '밤새 온 메일 요약'], ['juno', 'Find a time for the dentist', '치과 갈 시간 찾기']]

const HOUR = 3_600_000
/** 지금까지 끝난 것만, 봇마다. 새것부터 목록의 앞에서 차례로 가져온다. */
export const endedIn = (list: readonly Done[], hours: readonly number[], now: number, lang: Lang): ReadonlyMap<string, readonly Finished[]> => {
  const start = new Date(now).setHours(0, 0, 0, 0), times = hours.flatMap((count, hour) => Array.from({ length: count }, (_, i) => start + (hour + (i + 1) / (count + 1)) * HOUR)).filter((at) => at < now).toReversed()
  return Map.groupBy(times.flatMap((at, i): Finished[] => { const done = list[i % list.length]; return done ? [{ id: `done-${done[0]}-${i}`, bot: done[0], title: lang === 'ko' ? done[2] : done[1], at, note: (lang === 'ko' ? done[4] : done[3]) ?? null }] : [] }), (item) => item.bot)
}
export const sampleEnded = (now: number, lang: Lang): ReadonlyMap<string, readonly Finished[]> => new Map([...endedIn(SHOP, SHOP_HOURS, now, lang), ...endedIn(HOME, HOME_HOURS, now, lang)])
/** 봇이 여럿일 때. 앞의 봇일수록 많이 끝낸다. */
export const crowdEnded = (bots: readonly string[], titles: readonly string[], now: number, lang: Lang): ReadonlyMap<string, readonly Finished[]> => {
  const turns = bots.flatMap((bot, i) => Array.from({ length: Math.max(1, 9 - i) }, () => bot))
  return endedIn(turns.map((_, i): Done => { const title = titles[i % titles.length] ?? ''; return [turns[i * 13 % turns.length] ?? '', title, title] }), SHOP_HOURS.map((count) => Math.round(count * bots.length / 6)), now, lang)
}
/** 끝난 일과 남은 할 일을 화면이 받는 모양으로 센다. 실제로 읽을 때와 같은 코드를 쓴다. */
export const dayWith = (bots: readonly string[], ended: ReadonlyMap<string, readonly Finished[]>, items: readonly Item[], works: readonly Work[], now: number): Today | null =>
  todayOf(bots, ended, Map.groupBy(items.map((item) => ({ ...item, under: null })), (item) => item.bot), liveWith(works), now)
