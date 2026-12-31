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
import { addAnswer, parseTraining } from '@/lib/tones/training'
import { createProgress } from '@/lib/training/progress'

const SETTINGS_KEY = 'cipai.tones.settings.v1'

function createToneProgress(key: string, skill: Skill) {
  const progress = createProgress(key, skill, parseTraining)
  return Object.assign(progress, {
    saveAnswer: (answer: Parameters<typeof addAnswer>[1]) =>
      progress.save(addAnswer(progress.training, answer)),
  })
}

/** Hearing and speaking are trained apart: who hears a tone well may not speak it well. */
export type ToneProgress = ReturnType<typeof createToneProgress>
export const toneProgress: Record<Skill, ToneProgress> = {
  hear: createToneProgress('cipai.tones.v1', 'hear'),
  speak: createToneProgress('cipai.tones.speak.v1', 'speak'),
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
