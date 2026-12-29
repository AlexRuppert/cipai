import { toaster } from '@/components/Toaster.svelte'
import runtimeUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'
import {
  closeEngine,
  forgetCrashes,
  hasCrashed,
} from '@/lib/speech/natural/engine'
import {
  checkFiles,
  deleteFiles,
  deleteOldFiles,
  downloadFiles,
  readRuntime,
} from '@/lib/speech/natural/files'
import { deleteKept } from '@/lib/speech/natural/kept-sounds'
import type { NaturalVoice } from '@/lib/speech/natural/voices'
import {
  DEFAULT_PLACES,
  PLACES,
  usesNatural,
  type NaturalPlace,
  type Place,
} from '@/lib/speech/voice-settings'
import { writable } from '@/lib/svelte.svelte'
import { keepStorage } from './app'
import { openVoiceSettings } from './links'
import { updateVoiceSettings, voiceSettings } from './voice-settings'

/** The program that runs the model, which comes first. */
const RUNTIME_BYTES = 14_800_000
const MB = 1_000_000
/** The files and room for sounds. */
const NEEDED_BYTES = 260 * MB

interface NaturalVoiceState {
  /** `unknown` until the files were looked for. */
  files: 'unknown' | 'missing' | 'incomplete' | 'loading' | 'ready'
  /** Of the download, in MB. */
  doneMB: number
  totalMB: number
  /** It cannot be used although its files are there. */
  problem: 'crashed' | 'failed' | null
}

export const naturalVoice = writable<NaturalVoiceState>({
  files: 'unknown',
  doneMB: 0,
  totalMB: 190,
  problem: null,
})
const update = (changes: Partial<NaturalVoiceState>) =>
  (naturalVoice.value = { ...naturalVoice.value, ...changes })

const showProgress = ({ done, total }: { done: number; total: number }) =>
  update({
    doneMB: Math.floor((done && done + RUNTIME_BYTES) / MB),
    totalMB: Math.round((total + RUNTIME_BYTES) / MB),
  })

/** Whether the question about missing files is shown. */
export const isAskingForVoice = writable<boolean>(false)

async function lookForFiles() {
  try {
    void deleteOldFiles()
    const kept = await checkFiles(voiceSettings.value.naturalVoice)
    if (naturalVoice.value.files === 'loading') return
    showProgress(kept)
    if (kept.done) updateVoiceSettings({ hadFiles: true })
    update({
      files:
        kept.done === kept.total
          ? 'ready'
          : kept.done
            ? 'incomplete'
            : 'missing',
      problem: hasCrashed() ? 'crashed' : null,
    })
  } catch (error) {
    console.warn('The natural voice is not available', error)
    update({ files: 'missing' })
  }
}
export const naturalVoiceChecked = lookForFiles()

/** Whether the natural voice reads here, as far as it is known by now. */
export const isNaturalIn = (place: Place) =>
  place !== 'tones' &&
  voiceSettings.value.naturalIn[place] &&
  naturalVoice.value.files === 'ready' &&
  !naturalVoice.value.problem

export async function willBeNatural(place: Place) {
  await naturalVoiceChecked
  return isNaturalIn(place)
}

let download: AbortController | null = null

const becomesVisible = () =>
  new Promise<void>((resolve) => {
    const look = () => {
      if (document.visibilityState !== 'visible') return
      document.removeEventListener('visibilitychange', look)
      resolve()
    }
    document.addEventListener('visibilitychange', look)
    look()
  })

/** Goes on by itself when the user returns to the app: iOS cuts connections in the background. */
async function loadWhileVisible(voice: NaturalVoice, signal: AbortSignal) {
  for (;;) {
    let wasHidden = document.visibilityState === 'hidden'
    const look = () => (wasHidden ||= document.visibilityState === 'hidden')
    document.addEventListener('visibilitychange', look)
    // the screen would turn off, and that ends the download
    const lock = await navigator.wakeLock?.request('screen').catch(() => null)
    try {
      await readRuntime(new URL(runtimeUrl, location.href).href)
      return await downloadFiles(voice, showProgress, signal)
    } catch (error) {
      if (signal.aborted || !wasHidden) throw error
    } finally {
      document.removeEventListener('visibilitychange', look)
      void lock?.release()
    }
    await becomesVisible()
  }
}

async function hasRoom() {
  try {
    const { quota = Infinity, usage = 0 } = await navigator.storage.estimate()
    return quota - usage > NEEDED_BYTES
  } catch {
    return true
  }
}

/** Loads what is missing, and returns whether everything is there. */
export async function downloadNaturalVoice(): Promise<boolean> {
  if (download) return false
  const control = new AbortController()
  download = control
  const isFirst = naturalVoice.value.files !== 'ready'
  if (isFirst) update({ files: 'loading' })
  try {
    void keepStorage()
    // Nobody loads it to hear it nowhere. Before the download, so that Cipai asks if it is interrupted.
    if (!usesNatural(voiceSettings.value))
      updateVoiceSettings({ naturalIn: DEFAULT_PLACES })
    if (isFirst && !(await hasRoom()))
      throw new Error('This device has too little free space.')
    await loadWhileVisible(voiceSettings.value.naturalVoice, control.signal)
    updateVoiceSettings({ hadFiles: true })
    update({ files: 'ready' })
    if (!isFirst) return true
    // the settings show it themselves, and the message would cover the switches
    if (!location.hash.startsWith('#/settings'))
      toaster.success({
        title: 'The natural voice is ready',
        description: 'Choose in the settings where it reads.',
        action: { label: 'Settings', onClick: openVoiceSettings },
      })
    return true
  } catch (error) {
    if (isFirst) {
      update({ files: 'unknown' })
      await lookForFiles()
    }
    if (control.signal.aborted) return false
    console.warn('The natural voice could not be loaded', error)
    toaster.error({
      title: 'The voice is not complete',
      description:
        error instanceof TypeError
          ? 'The connection ended. What was loaded is kept.'
          : error instanceof Error
            ? error.message
            : undefined,
      action: { label: 'Continue', onClick: () => void downloadNaturalVoice() },
    })
    return false
  } finally {
    download = null
  }
}

export const pauseDownload = () => download?.abort()

export async function deleteNaturalVoice() {
  pauseDownload()
  closeEngine()
  await Promise.all([deleteFiles(), deleteKept()])
  forgetCrashes()
  updateVoiceSettings({ hadFiles: false })
  update({ files: 'missing', doneMB: 0, problem: null })
}

export const setNatural = (place: NaturalPlace, isOn: boolean) =>
  updateVoiceSettings({
    naturalIn: { ...voiceSettings.value.naturalIn, [place]: isOn },
  })

export const useDeviceEverywhere = () =>
  updateVoiceSettings({
    naturalIn: Object.fromEntries(
      PLACES.map((place) => [place, false]),
    ) as Record<NaturalPlace, boolean>,
  })

/** The voice itself is small. Without a connection, the one before stays. */
export async function chooseNaturalVoice(voice: NaturalVoice) {
  const before = voiceSettings.value.naturalVoice
  updateVoiceSettings({ naturalVoice: voice })
  if (naturalVoice.value.files !== 'ready') return
  if (!(await downloadNaturalVoice()))
    updateVoiceSettings({ naturalVoice: before })
}

let failures = 0
/** A second failure is not by chance. The voice is tried again after the next start of the app. */
export function noteFailure() {
  if (++failures >= 2) update({ problem: 'failed' })
}

export function tryAgain() {
  failures = 0
  forgetCrashes()
  update({ problem: null })
}

const isIos = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  // an iPad says that it is a Mac
  (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)

let isAsked = false
/** Call it when the voice of the device reads: it may be a surprise, or not good enough. */
export function offerNaturalVoice(place: Place) {
  if (place === 'tones' || isAsked) return
  const { files } = naturalVoice.value
  if (files !== 'missing' && files !== 'incomplete') return
  const { naturalIn, hadFiles, isHintShown } = voiceSettings.value
  if (hadFiles && naturalIn[place]) {
    isAsked = true
    isAskingForVoice.value = true
  } else if (!isHintShown && isIos()) {
    isAsked = true
    updateVoiceSettings({ isHintShown: true })
    toaster.info({
      title: 'A more natural voice',
      description: 'Cipai has one to download, better than the one you hear.',
      action: { label: 'Show', onClick: openVoiceSettings },
    })
  }
}
