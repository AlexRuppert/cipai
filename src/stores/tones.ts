import { onOtherUser } from '@/lib/auth/user-change'
import { hasRecognition } from '@/lib/speech/speech-recognition'
import { writable } from '@/lib/svelte.svelte'
import {
  DEFAULT_SETTINGS,
  parseSettings,
  type Method,
  type Skill,
  type ToneSettings,
} from '@/lib/tones/settings'
import {
  addAnswer,
  EMPTY_TRAINING,
  parseTraining,
  type Sound,
  type Training,
} from '@/lib/tones/training'
import {
  toggleLeftOut,
  toggleSoon,
  type TrainingGroup,
} from '@/lib/training/choices'
import { itemsOf, withItems } from '@/lib/training/items'
import { trainingSync } from './training-sync'

const SETTINGS_KEY = 'cipai.tones.settings.v1'

/** The answers and choices for each sound are also in the account, the rest is only here. */
function createProgress(key: string, skill: Skill) {
  const training = writable<Training>(parseTraining(localStorage.getItem(key)))
  const show = (changed: Training) => {
    training.value = changed
    store(key, changed)
  }
  const save = (changed: Training) => {
    const before = itemsOf(skill, training.value)
    show(changed)
    trainingSync.changed(before, itemsOf(skill, changed))
  }
  trainingSync.register({
    trainings: [skill],
    items: () => itemsOf(skill, training.value),
    show: (items) => show(withItems(training.value, items)),
  })
  onOtherUser(() => show(EMPTY_TRAINING))
  return {
    get training() {
      return training.value
    },
    saveAnswer: (answer: Parameters<typeof addAnswer>[1]) =>
      save(addAnswer(training.value, answer)),
    saveGroup: (group: TrainingGroup) => save({ ...training.value, group }),
    /** Whether the next round asks the sound. */
    switchSoon: (sound: Sound) => save(toggleSoon(training.value, sound)),
    /** Whether no round asks the sound. */
    switchLeftOut: (sound: Sound) => save(toggleLeftOut(training.value, sound)),
  }
}

/** Hearing and speaking are trained apart: who hears a tone well may not speak it well. */
export type ToneProgress = ReturnType<typeof createProgress>
export const toneProgress: Record<Skill, ToneProgress> = {
  hear: createProgress('cipai.tones.v1', 'hear'),
  speak: createProgress('cipai.tones.speak.v1', 'speak'),
}

export const toneSettings = writable<ToneSettings>(
  parseSettings(localStorage.getItem(SETTINGS_KEY)),
)

export function saveToneSettings(changed: Partial<ToneSettings>) {
  toneSettings.value = { ...toneSettings.value, ...changed }
  store(SETTINGS_KEY, toneSettings.value)
}
onOtherUser(() => saveToneSettings(DEFAULT_SETTINGS))

/** False as soon as the browser refuses, which it only tells when it is used. */
export const canRecognize = writable<boolean>(hasRecognition())

export const toneMethod = (): Method =>
  canRecognize.value ? toneSettings.value.method : 'pitch'

function store(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch (error) {
    console.warn('The tone training could not be saved', error)
  }
}
