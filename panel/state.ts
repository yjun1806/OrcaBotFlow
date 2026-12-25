import type { Bot, Flow } from '../src/types.ts'
import type { Sights } from './fresh.ts'
import type { Team } from './groups.ts'
import type { Cause } from './orca.ts'

/** 저장해 두고 다시 열 때 쓰는 것. */
export type Kept = 'groups' | 'folded' | 'notify' | 'view'
/** 화면의 상태. 바뀔 때마다 새로 만들고, 그것으로 화면을 다시 그린다. */
export type State = {
  readonly groups: Team[] | null
  readonly folded: readonly string[]
  readonly notify: boolean
  /** 봇마다 볼지 업무마다 볼지. */
  readonly view: 'bot' | 'work'
  readonly bots: Bot[] | null
  readonly editing: boolean
  readonly data: Flow | null
  /** saved는 저장해 둔 그룹을 읽지 못한 것이다. cause는 까닭이다. */
  readonly error: '' | 'saved' | 'read' | 'list'
  readonly cause: Cause
  /** 바꾸었지만 저장하지 못한 것. */
  readonly unsaved: readonly Kept[]
  /** 고르는 화면에서 본, 봇 기능을 꺼 둔 컴퓨터. */
  readonly off: readonly string[]
  /** 새로 읽는 데 오래 걸려, 지난번에 본 것이 아직 화면에 있는지. */
  readonly recalled: boolean
  /** 펼친 메시지, 펼친 작업, 기다리는 작업을 펼친 그룹, 질문을 모두 펼친 그룹. */
  readonly open: string
  readonly job: string
  /** 업무별 보기에서 펼친 업무. */
  readonly work: string
  /** 봇이 많은 그룹에서 펼친 카드와, 나머지 봇까지 펼친 그룹. */
  readonly card: string
  readonly more: readonly string[]
  readonly waiting: readonly string[]
  readonly asks: readonly string[]
  /** 질문이 화면 밖에 있는 그룹과, 떠 있는 알약을 펼쳤는지. */
  readonly unseen: readonly string[]
  readonly floating: boolean
  /** 멈춘 봇을 모두 펼친 그룹과, 이유를 펼친 봇. */
  readonly stops: readonly string[]
  readonly why: string
  /** 작업마다 언제 시작한 것을 보았는지. 방금 시작한 작업에 N을 붙인다. */
  readonly sights: Sights
  /** 여는 중인 대화와, 잠깐 보여 줄 말. */
  readonly opening: string
  readonly flash: string
  readonly paused: boolean
}
export const START: State = { groups: null, folded: [], notify: false, view: 'bot', bots: null, editing: false, data: null, error: '', cause: 'other', unsaved: [], off: [], recalled: false, open: '', job: '', work: '', card: '', more: [], waiting: [], asks: [], unseen: [], floating: false, stops: [], why: '', sights: new Map(), opening: '', flash: '', paused: false }
export const flip = (list: readonly string[], id: string): string[] => (list.includes(id) ? list.filter((item) => item !== id) : [...list, id])
