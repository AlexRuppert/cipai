/** Later attempts at a word are only practice. */
const COUNTED = 2

/** Whether further attempts cannot change the result: the best of the first two counts. */
export const isSettled = (attempts: boolean[]) =>
  attempts[0] === true || attempts.length >= COUNTED

/** Null without any attempt that could be judged. */
export const resultOf = (attempts: boolean[]): boolean | null =>
  attempts.length ? attempts.slice(0, COUNTED).includes(true) : null
