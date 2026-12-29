import { onOtherUser } from '@/lib/auth/user-change'
import {
  addChoice,
  parseMixUps,
  type Choice,
  type MixUps,
} from '@/lib/mix-ups/mix-ups'
import { writableRaw } from '@/lib/svelte.svelte'
import { itemsOfMixUps, toMixUps } from '@/lib/training/items'
import { offerUndo } from '@/lib/offer-undo'
import { trainingSync } from './training-sync'

const STORAGE_KEY = 'cipai.mix-ups.v1'

/** Wrong choices, and whether the two were told apart since. They are also in the account. */
export const mixUps = writableRaw<MixUps>(read())

trainingSync.register({
  trainings: ['mix-ups'],
  items: () => itemsOfMixUps(mixUps.value),
  show: (items) => store(toMixUps(items)),
})

onOtherUser(() => store({}))

/** On the clock of the user. Without a library, because the app loads this at its start. */
export function today(): string {
  const now = new Date()
  const local = now.getTime() - now.getTimezoneOffset() * 60_000
  return new Date(local).toISOString().slice(0, 10)
}

/**
 * Call it wherever the user chooses between words, characters or tones, but not for the first
 * guess at a new word.
 */
export const rememberChoice = (choice: Omit<Choice, 'day'>) =>
  save(
    addChoice(mixUps.value, {
      ...choice,
      day: today(),
    }),
  )

/** Forgets the pair, with a way to get it back. */
export function removeMixUp(key: string) {
  const { [key]: removed, ...others } = mixUps.value
  if (!removed) return
  save(others)
  offerUndo('Mix-up removed', () => save({ ...mixUps.value, [key]: removed }))
}

function read(): MixUps {
  try {
    return parseMixUps(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null'))
  } catch {
    return {}
  }
}

function save(changed: MixUps) {
  if (changed === mixUps.value) return
  const before = itemsOfMixUps(mixUps.value)
  store(changed)
  trainingSync.changed(before, itemsOfMixUps(changed))
}

function store(changed: MixUps) {
  mixUps.value = changed
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(changed))
  } catch (error) {
    console.warn('The mix-ups could not be saved', error)
  }
}
