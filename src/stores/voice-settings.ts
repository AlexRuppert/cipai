import { readVoiceSettings } from '@/lib/speech/voice-settings'
import type { VoiceSettings } from '@/lib/speech/voice-settings'
import { writable } from '@/lib/svelte.svelte'

const STORAGE_KEY = 'cipai.voice.v1'

/** On this device, also for the next user. */
export const voiceSettings = writable<VoiceSettings>(read())

function read(): VoiceSettings {
  try {
    return readVoiceSettings(
      JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null'),
    )
  } catch {
    return readVoiceSettings(null)
  }
}

export function updateVoiceSettings(changes: Partial<VoiceSettings>) {
  voiceSettings.value = { ...voiceSettings.value, ...changes }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(voiceSettings.value))
  } catch (error) {
    console.warn('The choice of voice could not be saved', error)
  }
}
