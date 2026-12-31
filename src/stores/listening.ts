import { onOtherUser } from '@/lib/auth/user-change'
import {
  KEPT_ANSWERS,
  SIDES,
  WORDING,
  type Side,
} from '@/lib/listening/wording'
import { writable } from '@/lib/svelte.svelte'
import { createProgress } from '@/lib/training/progress'
import { addAnswer, parseItems } from '@/lib/training/rounds'

const SIDE_KEY = 'cipai.listening.side'

function createListeningProgress(side: Side) {
  const items = new Set(WORDING[side].items)
  const progress = createProgress(
    `cipai.listening.${side}.v1`,
    side,
    (stored) => parseItems(stored, items),
  )
  return Object.assign(progress, {
    saveAnswer: (item: string, isRight: boolean) =>
      progress.save(addAnswer(progress.training, item, isRight, KEPT_ANSWERS)),
  })
}

export const listeningProgress = {
  sounds: createListeningProgress('sounds'),
  numbers: createListeningProgress('numbers'),
}

/** What was trained last. */
export const listeningSide = writable<Side>(
  SIDES.find((side) => side === localStorage.getItem(SIDE_KEY)) ?? 'sounds',
)

export function chooseSide(side: Side) {
  listeningSide.value = side
  try {
    localStorage.setItem(SIDE_KEY, side)
  } catch (error) {
    console.warn('The choice could not be saved', error)
  }
}
onOtherUser(() => chooseSide('sounds'))
