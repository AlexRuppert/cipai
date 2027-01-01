import type { WalkingDto } from '@/server/api/walking/walking.schema'
import type { WordKind } from '@/lib/walking/words'
import { onOtherUser } from '@/lib/auth/user-change'
import { offerUndo } from '@/lib/offer-undo'
import { writableRaw } from '@/lib/svelte.svelte'
import { createProgress } from '@/lib/training/progress'
import {
  markHard,
  NO_WALK,
  parseHardWords,
  parseWalk,
  unmarkHard,
  withPlace,
  type SavedWalk,
} from '@/lib/walking/saved'

const STORAGE_KEY = 'cipai.walk.v1'

/** What the user chose, only on this device. */
export const walk = writableRaw<SavedWalk>(
  parseWalk(localStorage.getItem(STORAGE_KEY)),
)

export function saveWalk(changed: Partial<SavedWalk>) {
  walk.value = { ...walk.value, ...changed }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(walk.value))
  } catch (error) {
    console.warn('The round could not be saved', error)
  }
}
export const savePlace = (textId: number, start: number | null) =>
  saveWalk(withPlace(walk.value, textId, start))

/** Chosen for the next round of this kind, so that returning to the screen keeps them and their sounds. */
export const nextWords = writableRaw<{
  kind: WordKind
  words: WalkingDto.Word[]
} | null>(null)

/** What a round has. */
export type WalkContent =
  | { words: WalkingDto.Word[] }
  | { textId: number; text: WalkingDto.Text; first: number }

/** To hear it again after leaving its summary, until the app is closed. Its sounds are kept with those of the reader. */
export const lastRound = writableRaw<WalkContent | null>(null)

/** Call it with all texts that the server has. */
export function forgetDeletedText(texts: { id: number }[]) {
  const { textId } = walk.value
  if (textId !== null && !texts.some(({ id }) => id === textId))
    saveWalk({ textId: null })
}

onOtherUser(() => {
  saveWalk(NO_WALK)
  nextWords.value = null
  lastRound.value = null
})

const hard = createProgress('cipai.walking.v1', 'walking', parseHardWords)

/** The keys of the marked words, the latest first. They are also in the account. */
export const hardWords = () => hard.training.soon.toReversed()

export const isHardWord = (key: string) => hard.training.soon.includes(key)

export function markWord(word: Parameters<typeof markHard>[1]) {
  const marked = markHard(hard.training, word)
  if (marked !== hard.training) hard.save(marked)
}

/** With a way to get it back. */
export function unmarkWord(key: string) {
  const before = hard.training.soon
  hard.save(unmarkHard(hard.training, key))
  offerUndo('Mark removed', () => {
    const now = hard.training.soon
    if (now.includes(key)) return
    // at its old place
    const soon = now.toSpliced(before.indexOf(key), 0, key)
    hard.save({ ...hard.training, soon })
  })
}
