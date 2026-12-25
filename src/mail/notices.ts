import { subject } from '../util/text.ts'

// 작업이 사용 한도에 걸리면 Orca가 맡긴 봇에게 정해진 영어 문장으로 알린다. 화면에는 한도 표시가 따로 나오므로, 여기서는 어느 작업인지만 뽑는다.
const LIMIT = new Set(['Worker hit its usage limit', 'Worker is still on its usage limit']) // 걸렸을 때와, 한참 지나도 그대로일 때
const TASK = /\b(?:while running|on) task "(.+?)(?:" \(task_|$)/m // Orca가 앞부분만 주는 때가 있어 제목이 잘려 있을 수 있다. 다른 컴퓨터에 맡긴 작업은 제목 없이 번호만 적힌다

/** 한도에 걸렸다는 Orca의 안내면 그 작업의 제목을, 아니면 null을 돌려준다. */
export const limitNotice = (title: string | null | undefined, body: string | null | undefined): string | null => (LIMIT.has(title?.trim() ?? '') ? subject(TASK.exec(body ?? '')?.[1] ?? '') : null)
