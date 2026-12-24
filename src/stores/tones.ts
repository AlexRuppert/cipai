import { writable } from '@/lib/svelte.svelte'
import { addAnswer, parseTraining, type Training } from '@/lib/tones/training'

const STORAGE_KEY = 'cipai.tones.v1'

/** Kept on this device only. */
export const toneTraining = writable<Training>(
  parseTraining(localStorage.getItem(STORAGE_KEY)),
)

export function saveToneAnswer(answer: Parameters<typeof addAnswer>[1]) {
  toneTraining.value = addAnswer(toneTraining.value, answer)
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(toneTraining.value))
  } catch (error) {
    console.warn('The answer could not be saved', error)
  }
}
