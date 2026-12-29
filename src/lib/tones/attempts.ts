/** Later attempts at a word are only practice. */
const COUNTED = 2

/** Whether further attempts cannot change the result: the best of the first two counts. */
export const isSettled = (attempts: boolean[]) =>
  attempts[0] === true || attempts.length >= COUNTED

/** Null without any attempt that could be judged. */
export const resultOf = (attempts: boolean[]): boolean | null =>
  attempts.length ? attempts.slice(0, COUNTED).includes(true) : null

/** What the user can do now, and whether it still counts. */
export function promptFor(attempts: boolean[], hasTake: boolean): string {
  if (isSettled(attempts)) return 'Try again for practice'
  if (attempts.length) return 'Try again, it still counts'
  return hasTake ? 'Tap to try again' : 'Tap and say it'
}
