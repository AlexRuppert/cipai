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
  mergeTraining,
  toggleLeftOut,
  toggleSoon,
  type TrainingGroup,
} from '@/lib/training/choices'

const SETTINGS_KEY = 'cipai.tones.settings.v1'

/** Kept on this device only. */
function createProgress(key: string) {
  const training = writable<Training>(parseTraining(localStorage.getItem(key)))
  const save = (changed: Training) => {
    training.value = changed
    store(key, changed)
  }
  onOtherUser(() => save(EMPTY_TRAINING))
  return {
    get training() {
      return training.value
    },
    /** Adds the training of a backup. */
    load: (saved: unknown) =>
      save(
        mergeTraining(
          training.value,
          parseTraining(JSON.stringify(saved ?? null)),
        ),
      ),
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
  hear: createProgress('cipai.tones.v1'),
  speak: createProgress('cipai.tones.speak.v1'),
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
