import type { AskedKind, DoingKind, Lang, LetterKind } from '../src/types.ts'
import { subjectMark } from './josa.ts'
import type { Cause } from './orca.ts'

type Pair = readonly [short: string, long: string]
// 화면의 말. Orca의 언어가 한국어면 한국어로, 아니면 영어로 나온다.
const KO = {
  lang: 'ko' as Lang, link: '(링크)', me: '나', someBot: '이름 모를 봇', here: '이 컴퓨터', local: { darwin: '로컬 Mac', win32: '로컬 Windows', linux: '로컬 Linux' } as Record<string, string>,
  told: (bot: string) => `나 → ${bot}`, untitled: '제목 없음', homeChat: '홈 대화', list: (items: readonly string[]) => items.join(', '),
  underMinute: '1분 미만', minutes: (m: number) => `${m}분`, hours: (h: number, m: number) => (m ? `${h}시간 ${m}분` : `${h}시간`), days: (d: number, h: number) => (h ? `${d}일 ${h}시간` : `${d}일`), seconds: (s: number) => `${s}초`, minSec: (m: number, s: number) => `${m}분 ${s}초`,
  // 짧은 이름은 접힌 줄에, 긴 이름은 펼친 줄과 도움말에 쓴다.
  doing: {
    command: ['실행', '명령 실행 중'], edit: ['수정', '파일 고치는 중'], read: ['읽기', '파일 읽는 중'], delegate: ['하위 작업', '맡긴 하위 작업을 기다리는 중'], web: ['검색', '웹에서 찾는 중'], tool: ['도구', '도구 쓰는 중'],
    think: ['생각', '생각하는 중'], busy: ['작업 중', '일하는 중. 무엇을 하는지는 읽지 못함'], background: ['결과 대기', '뒤에서 돌린 명령을 기다리는 중'], wait: ['대기', '다음 지시를 기다리는 중'], gone: ['꺼짐', '세션이 꺼져 있음'], blocked: ['답 필요', '사람의 답이나 승인을 기다리는 중'], asks: ['봇 답 대기', '일을 맡긴 봇의 답을 기다리는 중'], limit: ['사용 한도', '사용 한도에 걸려 멈춤'], unknown: ['상태 모름', '상태를 읽지 못함']
  } satisfies Record<DoingKind | 'unknown', Pair>,
  kinds: { question: '질문', handoff: '맥락', trouble: '문제 알림', done: '완료 보고', answer: '답', news: '소식' } satisfies Record<LetterKind, string>,
  asked: { schedule: '예약', direct: '내가 시킴', report: '맡긴 작업의 보고', message: '메시지' } satisfies Record<AskedKind, string>, reported: '보고 받음',
  from: (who: string, what: string) => (who ? `${who}에게 받은 ${what}` : `받은 ${what}`), given: '일', begun: '시작', noBody: '본문이 없습니다.', note: '진행 메모', since: (time: string) => `${time}부터`,
  started: (bot: string) => `${bot} 작업 시작`, startedBy: (from: string, bot: string) => `${from} → ${bot}, 작업 시작`,
  now: '지금', waiting: (n: number) => `멈춘 작업 ${n}건`, stopped: (n: number) => `멈춘 봇 ${n}개`, held: (time: string) => `${time}째`, justNow: '방금', wakes: (time: string) => `${time}에 다시 확인`, resumes: (time: string) => `${time}에 이어서 함`, resets: (time: string) => `${time}에 초기화`, lifted: '한도 풀림', ready: '지금 이어서 할 수 있음', booked: (time: string) => `그대로 두면 ${time}에 이어서 함`, limited: (n: number) => `사용 한도 ${n}건`, jobs: (n: number) => `작업 ${n}건`, onDay: (month: number, day: number, time: string) => `${month + 1}월 ${day}일 ${time}`, day: (month: number, day: number) => `${month + 1}/${day}`, idleJobs: (n: number) => `작업 ${n}건이 다음 지시를 기다림`, goneJobs: (n: number) => `작업 ${n}건의 세션이 꺼져 있음`, moreBots: (n: number) => `${n}개 더 보기`, moreHeld: (n: number) => `기다리는 일 ${n}건 더 있음`, fresh: '방금 시작', crew: (n: number) => [`하위 ${n}`, `하위 에이전트 ${n}개 실행 중`] as Pair, crewMore: (n: number) => `외 ${n}개`, only: (bot: string) => `${bot}의 일만 보기`, gave: (n: number) => `맡긴 일 ${n}건`, outside: '그룹 밖에 맡긴 일', idle: '쉬는 봇', unread: '읽지 못한 봇', bots: (n: number) => `${n}개`,
  lastSeen: (time: string) => `마지막 활동 ${time} 전`, nextPlan: (title: string) => `다음 예약: ${title}`, planAt: (time: string) => `${time} 예약`, pausedBot: '일시정지됨',
  asks: (n: number) => `내 답을 기다리는 일 ${n}건`, more: (n: number) => `${n}건 더 보기`, less: '접기', ago: (time: string) => `${time} 전`, openChat: (bot: string) => `${bot}의 대화 열기`, openThis: '이 대화 열기', answer: '이 질문에 답하기', pictures: (n: number) => `그림 ${n}장`,
  notOpened: (bot: string) => `${bot}의 대화를 열지 못했습니다.`,
  groupNow: (bots: number, run: number) => `봇 ${bots}개, 작업 ${run}건`, allIdle: '모두 쉬는 중', allUnread: '상태를 읽지 못함', someUnread: (n: number) => `봇 ${n}개를 읽지 못함`, needs: (n: number) => `내 답 필요 ${n}건`,
  choose: '볼 봇 고르기', chooseHint: '보고 싶은 봇을 누르세요. 그룹마다 타임라인이 하나씩 생깁니다.', failed: '봇 상태를 읽지 못했습니다', loading: '봇 상태를 읽는 중', working: (n: number) => `봇 ${n}개가 작업 중`, quiet: '작업 중인 봇이 없습니다', unsure: '읽지 못한 봇이 있습니다',
  pausedAt: (time: string) => `${time}에 멈춤`, staleAt: (time: string) => `${time} 뒤로 갱신 안 됨`, recalledAt: (time: string) => `${time} 상태, 새로 읽는 중`,
  listFailed: '봇 목록을 읽지 못했습니다', savedFailed: '저장한 그룹을 읽지 못했습니다', savedSafe: '저장한 그룹은 바꾸지 않았습니다. 잠시 뒤 다시 읽습니다.', unsaved: '바꾼 설정을 저장하지 못했습니다.', resave: '다시 저장',
  causes: { late: 'Orca의 응답이 늦습니다. 다시 읽고 있습니다.', down: 'Bot Flow의 백그라운드 프로그램이 멈췄습니다. Orca의 설정 › 플러그인에서 Bot Flow를 껐다 켜세요.', draw: '받은 내용을 화면에 그리지 못했습니다. 플러그인을 막 갱신했다면 패널을 닫았다 다시 여세요.', other: '계속되면 터미널에서 「orca plugin logs yjun1806.bot-flow」를 실행해 원인을 확인하세요.' } satisfies Record<Cause, string>,
  botsOff: (names: string) => `${names}에서 봇 기능이 꺼져 있습니다. Orca의 설정 › 봇에서 「봇 활성화」를 켜세요.`, quietHint: '봇에게 일을 시키면 지금 하는 일이 여기에 나옵니다. 얼굴을 누르면 대화가 열립니다.',
  offline: (names: string) => `${names}에 연결하지 못했습니다.`, partial: (names: string) => `${names}의 목록을 읽지 못했습니다.`, others: '나머지 봇만 표시합니다.', truncated: '실행 중인 세션이 많아 일부만 받았습니다.',
  views: { bot: '봇별', work: '업무별' }, viewing: '보기 전환', order: (from: string, to: string) => `${from ? `${from}${subjectMark(from)}` : '내가'} ${to}에게 시킴`, booked1: '예약으로 시작', progress: (all: number, done: number) => [`${all}개 중 `, `${done}개`, ' 끝'] as readonly [string, string, string], quoted: (text: string) => `“${text}”`,
  modes: { run: '하는 중', held: '결과 대기', limit: '사용 한도', open: '진행 중', wait: '대기', plan: '예정', done: '끝남' }, goal: '완료 기준', soFar: '지금까지', loose: '따로 하는 일', moreWorks: (n: number) => `업무 ${n}개 더 보기`, quietItems: (n: number) => `움직임 없는 할 일 ${n}개`, nothing: '지금 움직이는 일이 없습니다.', parentHint: ['여러 봇의 할 일을 한 업무로 묶으려면, 할 일(Orca의 「항목」) 설명의 첫 줄에 ', 'Parent: #번호', '를 적으라고 봇에게 말해 두세요.'] as readonly [string, string, string],
  endedToday: (n: number) => ['오늘 ', `${n}개`, ' 끝'] as readonly [string, string, string], endedAt: (hour: number, n: number) => `${hour}시, ${n}개`, endedBy: (bot: string, n: number) => `${bot} ${n}개`, atHour: (hour: number) => `${hour}시`, otherBots: (n: number) => `봇 ${n}개 더`, moreEnded: (n: number) => `${n}개 더 보기`, endedBefore: (n: number) => `그 전에 끝난 일 ${n}개`,
  resume: '다시 시작', pause: '일시정지', done: '완료', retry: '다시 읽기',
  group: (n: number) => `그룹 ${n}`, groupName: '그룹 이름', addGroup: '그룹 추가', removeGroup: '그룹 지우기', removeNamed: (name: string) => `${name} 지우기`, all: '모두 고르기', none: '모두 빼기', noneLeft: '모든 봇이 다른 그룹에 있습니다.', notify: '내 답이 필요하면 알림 받기', notifyHint: '이 화면을 닫아 두어도 알려 줍니다.', noBots: '아직 봇이 없습니다. Orca에서 봇을 만들면 여기에 나옵니다.'
}
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
export type Words = typeof KO
const EN: Words = {
  lang: 'en', link: '(link)', me: 'you', someBot: 'Unknown bot', here: 'This computer', local: { darwin: 'Local Mac', win32: 'Local Windows', linux: 'Local Linux' } as Record<string, string>,
  told: (bot: string) => `You → ${bot}`, untitled: 'Untitled', homeChat: 'Home chat', list: (items: readonly string[]) => items.join(', '),
  underMinute: 'under 1m', minutes: (m: number) => `${m}m`, hours: (h: number, m: number) => (m ? `${h}h ${m}m` : `${h}h`), days: (d: number, h: number) => (h ? `${d}d ${h}h` : `${d}d`), seconds: (s: number) => `${s}s`, minSec: (m: number, s: number) => `${m}m ${s}s`,
  doing: {
    command: ['Running', 'Running a command'], edit: ['Editing', 'Editing files'], read: ['Reading', 'Reading files'], delegate: ['Subtask', 'Waiting on a delegated subtask'], web: ['Searching', 'Searching the web'], tool: ['Tool', 'Using a tool'],
    think: ['Thinking', 'Thinking'], busy: ['Working', 'Working. Could not read what it is doing'], background: ['Awaiting result', 'Waiting on a background command'], wait: ['Waiting', 'Waiting for the next instruction'], gone: ['Exited', 'Its session has exited'], blocked: ['Needs you', 'Waiting for a person to answer or approve'], asks: ['Asking bot', 'Waiting for an answer from the bot that delegated it'], limit: ['Usage limit', 'Stopped by a usage limit'], unknown: ['Unknown', 'Could not read its state']
  } satisfies Record<DoingKind | 'unknown', Pair>,
  kinds: { question: 'Question', handoff: 'Handoff', trouble: 'Problem', done: 'Done', answer: 'Answer', news: 'Update' } satisfies Record<LetterKind, string>,
  asked: { schedule: 'Scheduled', direct: 'Asked by you', report: 'Report on delegated work', message: 'Message' } satisfies Record<AskedKind, string>, reported: 'Report received',
  from: (who: string, what: string) => (who ? `${what} from ${who}` : what), given: 'Job', begun: 'Started', noBody: 'No message text.', note: 'Progress note', since: (time: string) => `since ${time}`,
  started: (bot: string) => `${bot} started`, startedBy: (from: string, bot: string) => `${from} → ${bot}, started`,
  now: 'Now', waiting: (n: number) => count(n, 'stopped job'), stopped: (n: number) => count(n, 'stopped bot'), held: (time: string) => `for ${time}`, justNow: 'just now', wakes: (time: string) => `checks again at ${time}`, resumes: (time: string) => `continues at ${time}`, resets: (time: string) => `resets at ${time}`, lifted: 'Limit lifted', ready: 'can continue now', booked: (time: string) => `otherwise continues at ${time}`, limited: (n: number) => `${n} at usage limit`, jobs: (n: number) => count(n, 'job'), onDay: (month: number, day: number, time: string) => `${time} on ${MONTHS[month] ?? ''} ${day}`, day: (month: number, day: number) => `${MONTHS[month] ?? ''} ${day}`, idleJobs: (n: number) => `${count(n, 'job')} waiting for the next instruction`, goneJobs: (n: number) => (n === 1 ? 'The session of 1 job has exited' : `The sessions of ${n} jobs have exited`), moreBots: (n: number) => `Show ${n} more`, moreHeld: (n: number) => `${n} more waiting`, fresh: 'Just started', crew: (n: number) => [count(n, 'agent'), `${count(n, 'subagent')} running`], crewMore: (n: number) => `and ${n} more`, only: (bot: string) => `Show only ${bot}’s work`, gave: (n: number) => `${n} delegated`, outside: 'Delegated outside the group', idle: 'Idle', unread: 'Not read', bots: (n: number) => count(n, 'bot'),
  lastSeen: (time: string) => `last active ${time} ago`, nextPlan: (title: string) => `next: ${title}`, planAt: (time: string) => `scheduled ${time}`, pausedBot: 'Paused',
  asks: (n: number) => `${n} waiting for your answer`, more: (n: number) => `Show ${n} more`, less: 'Show less', ago: (time: string) => `${time} ago`, openChat: (bot: string) => `Open ${bot}’s chat`, openThis: 'Open this chat', answer: 'Answer this question', pictures: (n: number) => `${n} ${n === 1 ? 'picture' : 'pictures'}`,
  notOpened: (bot: string) => `Could not open ${bot}’s chat.`,
  groupNow: (bots: number, run: number) => `${count(bots, 'bot')}, ${count(run, 'job')}`, allIdle: 'All idle', allUnread: 'Could not read', someUnread: (n: number) => `${count(n, 'bot')} not read`, needs: (n: number) => `${n} ${n === 1 ? 'needs' : 'need'} you`,
  choose: 'Choose bots', chooseHint: 'Pick the bots to watch. Each group gets its own timeline.', failed: 'Could not read your bots', loading: 'Reading your bots', working: (n: number) => `${count(n, 'bot')} working`, quiet: 'No bots working', unsure: 'Some bots could not be read',
  pausedAt: (time: string) => `Paused at ${time}`, staleAt: (time: string) => `Not updated since ${time}`, recalledAt: (time: string) => `As of ${time}, updating`,
  listFailed: 'Could not read the bot list', savedFailed: 'Could not read your saved groups', savedSafe: 'Your saved groups were not changed. Trying again shortly.', unsaved: 'Could not save your changes.', resave: 'Save again',
  causes: { late: 'Orca is slow to answer. Still trying.', down: 'The Bot Flow background process has stopped. Turn Bot Flow off and on in Orca under Settings › Plugins.', draw: 'The panel could not display what it received. If you just updated the plugin, close and reopen the panel.', other: 'If this continues, run “orca plugin logs yjun1806.bot-flow” in a terminal to see why.' } satisfies Record<Cause, string>,
  botsOff: (names: string) => `Bots are turned off on ${names}. Turn on Enable bots in Orca under Settings › Bots.`, quietHint: 'Give a bot a job and it shows up here. Click a face to open its chat.',
  offline: (names: string) => `Could not reach ${names}.`, partial: (names: string) => `Could not read the lists of ${names}.`, others: 'Showing the other bots.', truncated: 'Many sessions are running, so only some are shown.',
  views: { bot: 'By bot', work: 'By work' }, viewing: 'View', order: (from: string, to: string) => `${from || 'You'} asked ${to}`, booked1: 'Started by a schedule', progress: (all: number, done: number) => ['', `${done} of ${all}`, ' done'] as readonly [string, string, string], quoted: (text: string) => `“${text}”`,
  modes: { run: 'Working', held: 'Awaiting result', limit: 'Usage limit', open: 'In progress', wait: 'Waiting', plan: 'Planned', done: 'Done' }, goal: 'Done when', soFar: 'So far', loose: 'Other work', moreWorks: (n: number) => `Show ${n} more`, quietItems: (n: number) => `${count(n, 'item')} with no activity`, nothing: 'Nothing is moving right now.', parentHint: ['To group the items of several bots into one piece of work, tell your bots to start an item’s description with ', 'Parent: #number', '.'] as readonly [string, string, string],
  endedToday: (n: number) => ['', `${n}`, ' done today'] as readonly [string, string, string], endedAt: (hour: number, n: number) => `${n} at ${String(hour).padStart(2, '0')}:00`, endedBy: (bot: string, n: number) => `${bot} ${n}`, atHour: (hour: number) => `${String(hour).padStart(2, '0')}:00`, otherBots: (n: number) => `${n} more ${n === 1 ? 'bot' : 'bots'}`, moreEnded: (n: number) => `Show ${n} more`, endedBefore: (n: number) => `${n} finished earlier`,
  resume: 'Resume', pause: 'Pause', done: 'Done', retry: 'Try again',
  group: (n: number) => `Group ${n}`, groupName: 'Group name', addGroup: 'Add group', removeGroup: 'Delete group', removeNamed: (name: string) => `Delete ${name}`, all: 'Select all', none: 'Clear all', noneLeft: 'Every bot is in another group.', notify: 'Notify me when a bot needs my answer', notifyHint: 'Works while this panel is closed.', noBots: 'No bots yet. Bots you create in Orca appear here.'
}

export let t: Words = KO
export const speak = (locale: string | undefined): void => { t = /^ko(?![a-z])/i.test(locale ?? '') ? KO : EN }
export const LANGUAGES: readonly [Words, Words] = [KO, EN]
