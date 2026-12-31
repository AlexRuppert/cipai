import { trainingSync } from '@/stores/training-sync'
import { onOtherUser } from '../auth/user-change'
import { writable } from '../svelte.svelte'
import {
  toggleLeftOut,
  toggleSoon,
  type TrainingGroup,
  type WithAnswers,
} from './choices'
import { itemsOf, withItems } from './items'
import type { TrainingName } from './trainings'

export interface TrainingProgress<T extends WithAnswers = WithAnswers> {
  readonly training: T
  /** After an answer. */
  save: (changed: T) => void
  saveGroup: (group: TrainingGroup) => void
  /** Whether the next round asks the item. */
  switchSoon: (item: string) => void
  /** Whether no round asks the item. */
  switchLeftOut: (item: string) => void
}

/** The answers and choices for each item are also in the account, the rest is only on this device. */
export function createProgress<T extends WithAnswers>(
  key: string,
  name: Exclude<TrainingName, 'grammar' | 'mix-ups'>,
  /** Gives an empty training for null. */
  parse: (stored: string | null) => T,
): TrainingProgress<T> {
  const training = writable<T>(parse(localStorage.getItem(key)))
  const show = (changed: T) => {
    training.value = changed
    try {
      localStorage.setItem(key, JSON.stringify(changed))
    } catch (error) {
      console.warn('The training could not be saved', error)
    }
  }
  const save = (changed: T) => {
    const before = itemsOf(name, training.value)
    show(changed)
    trainingSync.changed(before, itemsOf(name, changed))
  }
  trainingSync.register({
    trainings: [name],
    items: () => itemsOf(name, training.value),
    show: (items) => show(withItems(training.value, items)),
  })
  onOtherUser(() => show(parse(null)))
  return {
    get training() {
      return training.value
    },
    save,
    saveGroup: (group) => save({ ...training.value, group }),
    switchSoon: (item) => save(toggleSoon(training.value, item)),
    switchLeftOut: (item) => save(toggleLeftOut(training.value, item)),
  }
}
