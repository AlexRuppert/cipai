import { count } from '@/lib/statistics/texts'

export const nextStroke = (done: number, total: number) =>
  `Draw stroke ${done + 1} of ${total}`

/** After a stroke that did not fit; `isShown` if the right one is shown now. */
export function wrongStroke(isBackwards: boolean, isShown: boolean) {
  if (isShown) return 'It goes like this'
  return isBackwards ? 'Right line, other direction' : 'Not quite, try again'
}

export const tracingDone = (mistakes: number, total: number) =>
  mistakes === 0
    ? `All ${count(total, 'stroke')} right`
    : `Done, all ${count(total, 'stroke')}`
