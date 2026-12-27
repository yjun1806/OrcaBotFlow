import type { Pass, Work } from '../types.ts'

/** 이 일을 처음 시작하게 한 메시지. 갈라져 나온 대화를 알면 그 대화가 일을 받은 메시지이고, 모르면 이 일이 받은 것이다. */
export const startOf = ({ by, root }: Pick<Work, 'by' | 'root'>): Pass | null => (root ? root.by : by)
/** 그 대화에서 나온 일이면 넘긴 때, 아니면 null이다. 어느 대화에서 나왔는지 적혀 있지 않으면 undefined라, 때를 보고 짐작해야 한다. */
export const leftAt = ({ by, root, at }: Pick<Work, 'by' | 'root' | 'at'>, chat: string): number | null | undefined => {
  if (!root && !by?.work) return undefined
  if (root?.id === chat) return by?.at ?? at
  return [root?.by, by].find((pass) => pass?.work === chat)?.at ?? null
}
