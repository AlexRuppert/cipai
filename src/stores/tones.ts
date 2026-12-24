import { onOtherUser } from '@/lib/auth/user-change'
import { writable } from '@/lib/svelte.svelte'
import {
  addAnswer,
  EMPTY_TRAINING,
  parseTraining,
  type Training,
} from '@/lib/tones/training'

const STORAGE_KEY = 'cipai.tones.v1'

/** Kept on this device only. */
export const toneTraining = writable<Training>(
  parseTraining(localStorage.getItem(STORAGE_KEY)),
)

onOtherUser(() => save(EMPTY_TRAINING))

export const saveToneAnswer = (answer: Parameters<typeof addAnswer>[1]) =>
  save(addAnswer(toneTraining.value, answer))

function save(training: Training) {
  toneTraining.value = training
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(toneTraining.value))
  } catch (error) {
    console.warn('The answer could not be saved', error)
  }
}
