import { onOtherUser } from '@/lib/auth/user-change'
import {
  addPartAnswer,
  EMPTY_PART_TRAINING,
  parsePartTraining,
} from '@/lib/characters/part-training'
import { writable } from '@/lib/svelte.svelte'
import type { WithAnswers } from '@/lib/training/choices'
import { itemsOf, withItems } from '@/lib/training/items'
import { trainingSync } from './training-sync'

const STORAGE_KEY = 'cipai.parts.v1'

/** The answers for each common part of characters. They are also in the account. */
export const partTraining = writable<WithAnswers>(
  parsePartTraining(localStorage.getItem(STORAGE_KEY)),
)

trainingSync.register({
  trainings: ['parts'],
  items: () => itemsOf('parts', partTraining.value),
  show: (items) => store(withItems(partTraining.value, items)),
})

onOtherUser(() => store(EMPTY_PART_TRAINING))

export function savePartAnswer(part: string, isRight: boolean) {
  const before = itemsOf('parts', partTraining.value)
  store(addPartAnswer(partTraining.value, part, isRight))
  trainingSync.changed(before, itemsOf('parts', partTraining.value))
}

function store(training: WithAnswers) {
  partTraining.value = training
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(training))
  } catch (error) {
    console.warn('The answer could not be saved', error)
  }
}
