// 작업자가 화면에 보내는 것의 모양. 화면도 이 파일을 함께 쓴다.
export type Lang = 'ko' | 'en'

export type Said = { text: string; at: number | null }
/** busy는 일하는 중이지만 Orca가 출력을 읽지 못하는 에이전트라 무엇을 하는지는 모르는 것이다. */
export type DoingKind = 'command' | 'edit' | 'read' | 'delegate' | 'web' | 'tool' | 'wait' | 'gone' | 'blocked' | 'asks' | 'background' | 'think' | 'busy' | 'limit'
/** 사용 한도에 걸려 멈춘 것. at은 한도가 풀리거나 이어서 할 때, auto는 Orca가 알아서 이어서 하는지다. open은 계정을 바꾸어 그때를 기다리지 않고 지금 이어서 할 수 있는 것이다. */
export type Limit = { at: number; auto: boolean; open?: boolean }
/** blocked는 사람이 답하거나 승인해야 이어지는 것, asks는 작업이 자기를 맡긴 봇에게 묻고 기다리는 것이다. limit은 한도에 걸린 일에만 있고, 언제 풀리는지 모르면 없다. */
export type Doing = { kind: DoingKind; since: number | null; note?: string; limit?: Limit }
/** 봇이 부른 하위 에이전트. doing은 지금 쓰는 도구에서 읽은 동작으로, Orca가 알려 주지 않으면 null이다. since는 Orca가 처음 본 때다. */
export type Helper = { id: string; title: string; doing: DoingKind | null; since: number | null }
export type Live = { run: string | null; doing: Doing | null; now: Said | null; before: Said | null }

export type LetterKind = 'question' | 'handoff' | 'trouble' | 'done' | 'answer' | 'news'
/** 메시지 하나. from과 to는 Orca의 주소다. thread는 이 메시지가 답하는 메시지다. limited는 작업이 사용 한도에 걸렸다고 Orca가 보낸 안내다. */
export type Letter = { id: string; from: string; to: string; run: string | null; kind: LetterKind; title: string; body: string | null; at: number; thread?: string | null; limited?: boolean }
/** 봇끼리 넘긴 메시지. from과 to는 봇이고, job은 그것을 받은 작업, work는 그것을 보낸 대화나 작업이다. */
export type Pass = Omit<Letter, 'thread'> & { job: string | null; work?: string | null }
/** 일이 갈라져 나온 대화. 맡긴 대화를 거슬러 올라가 닿은 맨 위의 것이다. 홈 대화는 여러 일을 함께 다루므로 넣지 않는다. 지금 쉬고 있는 대화일 수도 있다. by는 그 대화가 일을 받은 메시지다. */
export type Root = { id: string; bot: string; title: string; by: Pass | null }

export type AskedKind = 'schedule' | 'direct' | 'message' | 'report'
/** sign은 같은 말인지 맞춰 볼 때 쓰는 앞머리다. reply는 앞서 보낸 메시지의 답이라는 뜻이다. long은 직접 한 말치고 길다는 뜻이다. 봇이 스스로 걸어 둔 한 번짜리 예약일 수 있다. */
export type Asked = { kind: AskedKind; title: string; text: string; body?: string | null; pictures?: number; at: number | null; long?: boolean; mine?: boolean; reply?: boolean; sign?: string }

/** 사람의 답을 기다리는 일. */
export type Ask = { id: string; number: number | null; title: string; text: string; at: number | null; chat: string | null }
/** 봇이 무엇을 기다리는지 적어 둔 일. at은 기다리기 시작한 때, wakes는 예약이 다시 깨울 때다. */
export type Wait = { id: string; title: string; text: string; at: number | null; wakes: number | null }
/** 할 일의 상태. working은 하는 중, needs_you는 내 답이 필요한 것이다. */
export type ItemState = 'planned' | 'working' | 'waiting' | 'needs_you' | 'done'
/** 봇의 할 일. parent는 이 일이 나온 윗일이다. Orca에는 그것을 적는 칸이 없어, 설명 첫 줄의 「Parent: #번호」를 읽는다.
 * jobs는 이 일을 하려고 맡긴 작업의 번호(dispatch), goal은 완료 기준, note는 무엇을 기다리는지나 어떻게 끝났는지다. at은 지금 상태가 된 때, made는 만든 때다. */
export type Item = { id: string; bot: string; number: number | null; title: string; state: ItemState; parent: string | null; jobs: string[]; chat: string | null; goal: string | null; note: string | null; at: number | null; made: number | null }
/** 봇이 오늘 끝낸 할 일. at은 끝난 때, note는 끝내며 적은 말이다. */
export type Finished = { id: string; bot: string; title: string; at: number; note: string | null }
/** 오늘 움직인 할 일의 수. 할 일 하나를 지금 상태가 된 시각에 한 번씩 세고, 상태와 맡은 봇마다 나눈다. hour가 -1이면 어제부터 이어서 하는 것이다. */
export type Moved = { hour: number; state: ItemState; bot: string; count: number }
/** 오늘 움직인 할 일 하나. at은 지금 상태가 된 때, note는 끝내며 적은 말이나 기다리는 까닭이다. */
export type Turned = Finished & { state: ItemState }
/** 그룹의 오늘. 수는 moved에 모두 세고, latest에는 새것부터 정해 둔 수만큼만 담는다. */
export type Today = { moved: Moved[]; latest: Turned[] }
/** 다음 예약. */
export type Next = { at: number; title: string }

/** 봇이 지금 하는 일 하나. 맡은 작업이거나 사람과의 대화다. dispatch는 Orca가 작업을 맡긴 번호로, 맡은 에이전트의 대화를 찾을 때 쓴다. */
export type Work = Omit<Live, 'run'> & {
  id: string
  kind: 'job' | 'chat'
  title: string
  note?: Said | null
  agent: string
  where: string
  dispatch?: string | null
  state: string
  at: number | null
  home?: boolean
  asked?: Pick<Asked, 'kind' | 'text' | 'body' | 'pictures' | 'reply'> | null
  by: Pass | null
  /** 이 일이 갈라져 나온 대화. 스스로 맨 위이거나 알 수 없으면 비어 있다. */
  root?: Root | null
  /** 맡긴 메시지의 제목 맨 앞에 번호로 적힌 할 일. */
  about?: string | null
  got: Pass[]
  /** 지금 도는 하위 에이전트. 끝나면 빠진다. */
  helpers?: Helper[]
}

/** paused는 사람이 봇을 일시정지한 것이다. 그동안에는 예약이 실행되지 않는다. */
export type Bot = { id: string; name: string; about: string; host: string; look: string; paused?: boolean }
/** 연결된 컴퓨터는 Orca에 등록된 이름을, 이 컴퓨터는 운영체제의 종류만 담는다. */
export type Machine = { id: string; name?: string; os?: string }
export type Face = { image: string | null; emoji: string | null }
/** 얼굴의 한 부분. 그림이 더 남았으면 next가 다음에 받을 자리다. */
export type FacePart = Face & { next?: number }

/** 사람이 봇에게 직접 한 말. Orca에는 말한 때가 남지 않아, 지켜보던 중에 들은 것만 exact다. 나머지의 at은 앞뒤로 받은 메시지에서 짐작한 자리다. */
export type Told = { id: string; bot: string; chat: string; text: string; body?: string | null; pictures?: number; at: number; exact: boolean }

/** limit은 봇 자신의 대화가 사용 한도에 걸려 멈춘 것이다. since는 멈춘 때다. */
export type BotFlow = { id: string; seen: number | null; asks: Ask[]; waits: Wait[]; held: number; next: Next | null; limit?: (Limit & { since: number | null }) | null; work: Work[] }
/** waits는 기다리는 일 가운데 새것 몇 건이고, held는 전체 수다.
 * items는 업무별 보기에 쓰는 할 일이다. 하위 작업이 있는 업무, 지금 하는 일, 기다리는 일만 담는다.
 * today는 오늘 끝낸 일로, 아직 없으면 null이다.
 * unread는 컴퓨터에 연결하지 못해 무엇을 하는지 모르는 봇이다. outside는 이 그룹의 봇이 맡긴 일을 하는, 어느 그룹에도 없는 봇이다. 맡긴 일만 담는다. */
export type GroupFlow = { id: string; told: Told[]; handoffs: Pass[]; bots: BotFlow[]; unread: string[]; outside: BotFlow[]; items?: Item[]; today?: Today | null }
export type Flow = { at: number; truncated: boolean; partial: string[]; offline: string[]; off: string[]; people: Omit<Bot, 'about'>[]; hosts: Machine[]; groups: GroupFlow[] }
/** off는 Orca 설정에서 봇 기능을 꺼 둔 컴퓨터다. 봇의 이름은 그대로 오지만 맡긴 일과 묻는 일은 읽을 수 없다. */
export type Roster = { bots: Bot[]; offline: string[]; off: string[]; hosts: Machine[] }
export type Opened = { opened: boolean }
