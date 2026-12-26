import { onOtherUser } from '@/lib/auth/user-change'
import {
  addAnswer,
  EMPTY_TRAINING,
  parseTraining,
  type CharacterTraining,
} from '@/lib/characters/training'
import {
  mergeTraining,
  toggleLeftOut,
  toggleSoon,
  type TrainingGroup,
} from '@/lib/training/choices'
import { writable, writableRaw } from '@/lib/svelte.svelte'
import type { CharactersDto } from '@/server/api/characters/characters.schema'

const STORAGE_KEY = 'cipai.characters.v1'

/** Kept on this device only. */
export const characterTraining = writable<CharacterTraining>(
  parseTraining(localStorage.getItem(STORAGE_KEY)),
)

/**
 * What the overview showed last. It is shown again while the current one loads, and tells
 * the training what it can ask about. Null until then.
 */
export const characterOverview = writableRaw<CharactersDto.Overview | null>(
  null,
)

onOtherUser(() => {
  save(EMPTY_TRAINING)
  characterOverview.value = null
})

export const saveCharacterAnswer = (char: string, isRight: boolean) =>
  save(addAnswer(characterTraining.value, char, isRight))

export const saveTrainingGroup = (group: TrainingGroup) =>
  save({ ...characterTraining.value, group })

/** Whether the next round asks the character. */
export const switchSoon = (char: string) =>
  save(toggleSoon(characterTraining.value, char))

/** Whether no round asks the character. */
export const switchLeftOut = (char: string) =>
  save(toggleLeftOut(characterTraining.value, char))

/** Adds the training of a backup. */
export const loadCharacterTraining = (saved: unknown) =>
  save(
    mergeTraining(
      characterTraining.value,
      parseTraining(JSON.stringify(saved ?? null)),
    ),
  )

function save(training: CharacterTraining) {
  characterTraining.value = training
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(training))
  } catch (error) {
    console.warn('The answer could not be saved', error)
  }
}
