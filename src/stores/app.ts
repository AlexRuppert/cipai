import { writable } from '@/lib/svelte.svelte'

import type { CharacterDisplayOptions } from '@/lib/dictionary/character'

const APP_SETTINGS_STORAGE_KEY = 'cipai.settings.v1'

const defaultCharacterDisplayOptions: CharacterDisplayOptions = {
  showPinyin: true,
  showToneMarks: true,
  colorizeCharacters: true,
  colorTonesClasses: {
    1: 'text-pink-500',
    2: 'text-orange-500',
    3: 'text-emerald-300',
    4: 'text-indigo-400',
    5: '',
  },
}

export interface AppSettingsSnapshot {
  characterDisplayOptions: CharacterDisplayOptions
  llmApiKey: string
}

export let characterDisplayOptions = writable<CharacterDisplayOptions>(
  defaultCharacterDisplayOptions,
)

export let llmApiKey = writable<string>('')

/** True while a screen has its own buttons at the bottom, near the thumb. */
export const isFooterHidden = writable<boolean>(false)

function isBrowser(): boolean {
  return typeof window !== 'undefined'
}

function isCharacterDisplayOptions(
  value: unknown,
): value is CharacterDisplayOptions {
  if (!value || typeof value !== 'object') {
    return false
  }

  const options = value as Partial<CharacterDisplayOptions>
  const classes = options.colorTonesClasses

  return (
    typeof options.showPinyin === 'boolean' &&
    typeof options.showToneMarks === 'boolean' &&
    typeof options.colorizeCharacters === 'boolean' &&
    !!classes &&
    typeof classes['1'] === 'string' &&
    typeof classes['2'] === 'string' &&
    typeof classes['3'] === 'string' &&
    typeof classes['4'] === 'string' &&
    typeof classes['5'] === 'string'
  )
}

export function getAppSettingsSnapshot(): AppSettingsSnapshot {
  return {
    characterDisplayOptions: characterDisplayOptions.value,
    llmApiKey: llmApiKey.value,
  }
}

/** Whether it worked. */
export function persistAppSettings(): boolean {
  if (!isBrowser()) {
    return false
  }

  try {
    const snapshot = getAppSettingsSnapshot()
    window.localStorage.setItem(
      APP_SETTINGS_STORAGE_KEY,
      JSON.stringify(snapshot),
    )
  } catch (error) {
    console.error('Failed to persist app settings', error)
    return false
  }
  return true
}

/** Asks the browser not to delete what is stored when the device runs out of space. */
export async function keepStorage() {
  try {
    if (!(await navigator.storage.persisted()))
      await navigator.storage.persist()
  } catch (error) {
    console.warn('Persistent storage is not available', error)
  }
}

export function hydrateAppSettings(): void {
  if (!isBrowser()) {
    return
  }
  const raw = window.localStorage.getItem(APP_SETTINGS_STORAGE_KEY)
  if (!raw) {
    return
  }
  try {
    const parsed: Partial<AppSettingsSnapshot> = JSON.parse(raw)

    if (isCharacterDisplayOptions(parsed.characterDisplayOptions)) {
      characterDisplayOptions.value = parsed.characterDisplayOptions
    }
    if (typeof parsed.llmApiKey === 'string') {
      llmApiKey.value = parsed.llmApiKey
    }
  } catch (error) {
    console.error('Failed to hydrate app settings', error)
  }
}

hydrateAppSettings()
