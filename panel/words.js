// 화면의 말. Orca의 언어가 한국어면 한국어로, 아니면 영어로 나온다.
const KO = {
  lang: 'ko', link: '(링크)', someBot: '이름 모를 봇', here: '이 컴퓨터', local: { darwin: '로컬 Mac', win32: '로컬 Windows', linux: '로컬 Linux' },
  untitled: '제목 없음', homeChat: '홈 대화', list: (items) => items.join(', '),
  underMinute: '1분 미만', minutes: (m) => `${m}분`, hours: (h, m) => (m ? `${h}시간 ${m}분` : `${h}시간`), days: (d, h) => (h ? `${d}일 ${h}시간` : `${d}일`), seconds: (s) => `${s}초`, minSec: (m, s) => `${m}분 ${s}초`,
  // 짧은 이름은 접힌 줄에, 긴 이름은 펼친 줄과 도움말에 쓴다.
  doing: {
    command: ['실행', '명령 실행 중'], edit: ['수정', '파일 고치는 중'], read: ['읽기', '파일 읽는 중'], delegate: ['하위 작업', '맡긴 하위 작업을 기다리는 중'], web: ['검색', '웹에서 찾는 중'], tool: ['도구', '도구 쓰는 중'],
    think: ['생각', '생각하는 중'], background: ['결과 대기', '뒤에서 돌린 명령을 기다리는 중'], wait: ['대기', '다음 지시를 기다리는 중'], blocked: ['막힘', '막혀 있음'], unknown: ['상태 모름', '상태를 읽지 못함']
  },
  kinds: { question: '질문', handoff: '맥락', trouble: '문제', done: '완료', answer: '답', news: '소식' },
  asked: { schedule: '예약', direct: '직접 시킴', report: '맡긴 작업의 보고', message: '메시지' }, reported: '보고 받음',
  given: '시킴', noBody: '본문이 없습니다.', note: '진행 메모', since: (time) => `${time}부터`, running: (time) => `시작한 지 ${time}`,
  started: (bot) => `${bot} 작업 시작`, startedBy: (from, bot) => `${from} → ${bot}, 작업 시작`,
  now: '지금', nobody: '지금 일하는 봇이 없습니다.', waiting: (n) => `기다리는 작업 ${n}건`, givers: '일을 맡겨 둔 봇', givenCount: (n) => `${n}건 진행 중`, idle: '쉬는 봇',
  lastSeen: (time) => `마지막 활동 ${time} 전`, nextPlan: (title) => `다음 예약: ${title}`, planAt: (time) => `${time} 예약`,
  asks: (n) => `내 답을 기다리는 일 ${n}건`, more: (n) => `${n}건 더 보기`, less: '접기', ago: (time) => `${time} 전`, openChat: (bot) => `${bot}의 대화 열기`, openThis: '이 대화 열기',
  notOpened: (bot) => `${bot}의 대화를 열지 못했습니다.`,
  groupNow: (bots, run) => `봇 ${bots}개, 작업 ${run}건`, allIdle: '모두 쉬는 중', needs: (n) => `내 답 필요 ${n}건`,
  choose: '볼 봇 고르기', chooseHint: '고른 봇만 보입니다. 그룹마다 타임라인이 하나씩 생깁니다.', failed: '봇 상태를 읽지 못했습니다', loading: '봇 상태를 읽는 중', working: (n) => `봇 ${n}개가 작업 중`, quiet: '작업 중인 봇이 없습니다',
  runCount: (n) => `${n}건 실행 중`, stillCount: (n) => `${n}건 기다리는 중`, pausedAt: (time) => `${time}에 멈춤`, staleAt: (time) => `${time} 뒤로 갱신 안 됨`, live: '실시간',
  failedNote: '봇 상태를 읽지 못했습니다. Orca가 켜져 있는지 확인하세요.', listFailed: '봇 목록을 읽지 못했습니다. Orca가 켜져 있는지 확인하세요.',
  offline: (names) => `${names}에 연결하지 못했습니다. 나머지 봇만 표시합니다.`, partial: (names) => `${names}의 목록을 읽지 못했습니다. 나머지 봇만 표시합니다.`, truncated: '실행 중인 세션이 많아 일부만 받았습니다.',
  resume: '다시 시작', pause: '일시정지', done: '완료', retry: '다시 읽기',
  group: (n) => `그룹 ${n}`, groupName: '그룹 이름', addGroup: '그룹 추가', removeGroup: '그룹 지우기', removeNamed: (name) => `${name} 지우기`, all: '모두 고르기', none: '모두 빼기', noneLeft: '모든 봇이 다른 그룹에 있습니다.'
}
const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const EN = {
  lang: 'en', link: '(link)', someBot: 'Unknown bot', here: 'This computer', local: { darwin: 'Local Mac', win32: 'Local Windows', linux: 'Local Linux' },
  untitled: 'Untitled', homeChat: 'Home chat', list: (items) => items.join(', '),
  underMinute: 'under 1m', minutes: (m) => `${m}m`, hours: (h, m) => (m ? `${h}h ${m}m` : `${h}h`), days: (d, h) => (h ? `${d}d ${h}h` : `${d}d`), seconds: (s) => `${s}s`, minSec: (m, s) => `${m}m ${s}s`,
  doing: {
    command: ['Running', 'Running a command'], edit: ['Editing', 'Editing files'], read: ['Reading', 'Reading files'], delegate: ['Subtask', 'Waiting on a subtask it handed out'], web: ['Searching', 'Searching the web'], tool: ['Tool', 'Using a tool'],
    think: ['Thinking', 'Thinking'], background: ['Awaiting result', 'Waiting on a background command'], wait: ['Waiting', 'Waiting for the next instruction'], blocked: ['Blocked', 'Blocked'], unknown: ['Unknown', 'Could not read its state']
  },
  kinds: { question: 'Question', handoff: 'Handoff', trouble: 'Problem', done: 'Done', answer: 'Answer', news: 'Update' },
  asked: { schedule: 'Scheduled', direct: 'Asked by you', report: 'Report on handed-out work', message: 'Message' }, reported: 'Report received',
  given: 'Asked', noBody: 'No message text.', note: 'Progress note', since: (time) => `since ${time}`, running: (time) => `started ${time} ago`,
  started: (bot) => `${bot} started`, startedBy: (from, bot) => `${from} → ${bot}, started`,
  now: 'Now', nobody: 'No bot is working right now.', waiting: (n) => `${count(n, 'waiting job')}`, givers: 'Handed work out', givenCount: (n) => `${n} in progress`, idle: 'Idle',
  lastSeen: (time) => `last active ${time} ago`, nextPlan: (title) => `next: ${title}`, planAt: (time) => `scheduled ${time}`,
  asks: (n) => `${n} waiting for your answer`, more: (n) => `Show ${n} more`, less: 'Show less', ago: (time) => `${time} ago`, openChat: (bot) => `Open ${bot}’s chat`, openThis: 'Open this chat',
  notOpened: (bot) => `Could not open ${bot}’s chat.`,
  groupNow: (bots, run) => `${count(bots, 'bot')}, ${count(run, 'job')}`, allIdle: 'All idle', needs: (n) => `${n} for you`,
  choose: 'Choose bots', chooseHint: 'Only the bots you pick are shown. Each group gets its own timeline.', failed: 'Could not read your bots', loading: 'Reading your bots', working: (n) => `${count(n, 'bot')} working`, quiet: 'No bots working',
  runCount: (n) => `${n} running`, stillCount: (n) => `${n} waiting`, pausedAt: (time) => `Paused at ${time}`, staleAt: (time) => `Not updated since ${time}`, live: 'Live',
  failedNote: 'Could not read your bots. Check that Orca is running.', listFailed: 'Could not read the bot list. Check that Orca is running.',
  offline: (names) => `Could not reach ${names}. Showing the other bots.`, partial: (names) => `Could not read the lists of ${names}. Showing the other bots.`, truncated: 'Many sessions are running, so only some are shown.',
  resume: 'Resume', pause: 'Pause', done: 'Done', retry: 'Try again',
  group: (n) => `Group ${n}`, groupName: 'Group name', addGroup: 'Add group', removeGroup: 'Delete group', removeNamed: (name) => `Delete ${name}`, all: 'Select all', none: 'Clear all', noneLeft: 'Every bot is in another group.'
}

export let t = KO
export const speak = (locale) => { t = /^ko\b/i.test(locale ?? '') ? KO : EN }
export const LANGUAGES = [KO, EN]
