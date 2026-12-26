/** 오늘이 시작된 때. */
export const dayOf = (now: number): number => new Date(now).setHours(0, 0, 0, 0)
