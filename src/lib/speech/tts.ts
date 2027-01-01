// The only way to read something aloud. Chooses between the voice of the device and the natural voice.
import {
  isNaturalIn,
  naturalVoiceChecked,
  noteFailure,
  offerNaturalVoice,
  willBeNatural,
} from '@/stores/natural-voice'
import { voiceSettings } from '@/stores/voice-settings'
import { writable } from '@/lib/svelte.svelte'
import type { ReadWord } from './natural/sentence-tones'
import { NeedsTap } from './natural/player'
import { toSpokenSigns } from './natural/signs'
import {
  prepareNatural,
  readNatural,
  stopNatural,
  type Speech,
} from './natural/voice'
import { singleCharPinyinToCharMap } from './tts-tonemap'
import type { NaturalVoice } from './natural/voices'
import { naturalVoiceIn, type Place } from './voice-settings'

const LANG = 'zh-CN'
const PREFERRED_VOICES = ['Microsoft 晓晓 Online', 'Tingting']

/** The Chinese voices of the device. Browsers may load them late. */
export const deviceVoices = (): SpeechSynthesisVoice[] =>
  'speechSynthesis' in window
    ? window.speechSynthesis.getVoices().filter(({ lang }) => lang === LANG)
    : []

function pickVoice(): SpeechSynthesisVoice | undefined {
  const voices = deviceVoices()
  return (
    voices.find(({ name }) => name === voiceSettings.value.deviceVoice) ??
    PREFERRED_VOICES.map((preferred) =>
      voices.find(({ name }) => name.includes(preferred)),
    ).find(Boolean) ??
    voices[0]
  )
}
// browsers begin to load them when they are asked for the first time
if (typeof window !== 'undefined') deviceVoices()

/** Browsers may load their voices late, so a missing one is looked for twice. */
export async function hasChineseVoice(place: Place): Promise<boolean> {
  if (await willBeNatural(place)) return true
  if (!('speechSynthesis' in window)) return false
  if (pickVoice()) return true
  await new Promise((resolve) => setTimeout(resolve, 1000))
  return pickVoice() !== undefined
}

export interface Reading {
  text: string
  place: Place
  /** Of a single word. Without it, the device decides how it is read. */
  pinyin?: string | null
  /** Those of a sentence, for the natural voice. */
  words?: ReadWord[]
  /** Another natural voice than the one of the place. */
  voice?: NaturalVoice
  rate?: number
}

/** The text that will be heard as soon as its sound is created, so that its button can show it. */
export const awaitedText = writable<string | null>(null)
/** A shorter wait is not worth showing. */
const SHOW_WAIT_MS = 200
/** The model or the connection may never answer. */
const MAX_WAIT_MS = 15_000

/** Told when something else is read, or nothing any more. */
let onInterrupted: (() => void) | null = null

function interrupt() {
  const tell = onInterrupted
  onInterrupted = null
  tell?.()
}

function silence() {
  stopNatural()
  awaitedText.value = null
  if ('speechSynthesis' in window) window.speechSynthesis.cancel()
}

/** Undefined if the voice of the device has to read it. */
function toSpeech({
  text,
  place,
  pinyin,
  words = pinyin ? [{ text, pinyin }] : undefined,
  voice = naturalVoiceIn(voiceSettings.value, place),
  rate = 1,
}: Reading): Speech | undefined {
  if (!words || !isNaturalIn(place)) return undefined
  const signs = toSpokenSigns(words)
  return signs ? { signs, voice, rate } : undefined
}

/** Kept, because browsers forget the end of an utterance that nothing refers to. */
let current: object | null = null

interface Handlers {
  /** With the time it was heard, in milliseconds. */
  onEnd: (spokenMs: number) => void
  onStop: () => void
}

function speakOnDevice(
  { text, pinyin, rate = 1 }: Reading,
  { onEnd, onStop }: Handlers,
) {
  if (!('speechSynthesis' in window)) {
    console.warn('Text-to-speech is not supported in this browser.')
    return onStop()
  }
  // a single character is read as another one that sounds like the pinyin
  if (text.length === 1 && pinyin)
    text = singleCharPinyinToCharMap[pinyin] ?? text
  const utterance = new SpeechSynthesisUtterance(text)
  const voice = pickVoice()
  if (voice) utterance.voice = voice
  utterance.rate = rate
  utterance.lang = LANG
  const began = performance.now()
  current = utterance
  onInterrupted = onStop
  // Safari also reports the end of what was cancelled
  const isCurrent = () => current === utterance && onInterrupted === onStop
  utterance.onend = () => {
    if (!isCurrent()) return
    onInterrupted = null
    onEnd(performance.now() - began)
  }
  utterance.onerror = () => {
    if (isCurrent()) interrupt()
  }
  window.speechSynthesis.speak(utterance)
}

async function speakNaturally(
  reading: Reading,
  speech: Speech,
  handlers: Handlers,
) {
  const { onEnd, onStop } = handlers
  const run = {}
  current = run
  onInterrupted = onStop
  const isCurrent = () => current === run && onInterrupted === onStop
  const showTimer = setTimeout(() => {
    if (isCurrent()) awaitedText.value = reading.text
  }, SHOW_WAIT_MS)
  let waitTimer: ReturnType<typeof setTimeout> | undefined
  let hasStarted = false
  const onStart = () => {
    hasStarted = true
    clearTimeout(waitTimer)
    clearTimeout(showTimer)
    if (isCurrent()) awaitedText.value = null
  }
  try {
    const spokenMs = await Promise.race([
      readNatural(speech, onStart),
      new Promise<never>((_, reject) => {
        waitTimer = setTimeout(
          () => reject(new Error('The natural voice does not answer')),
          MAX_WAIT_MS,
        )
      }),
    ])
    if (!isCurrent() || spokenMs === null) return
    onInterrupted = null
    onEnd(spokenMs)
  } catch (error) {
    if (!isCurrent()) return
    // the device could not read it either
    if (error instanceof NeedsTap) return interrupt()
    console.warn('The natural voice failed', error)
    noteFailure()
    silence()
    // what was heard in part is not read twice
    if (hasStarted) interrupt()
    else speakOnDevice(reading, handlers)
  } finally {
    clearTimeout(waitTimer)
    clearTimeout(showTimer)
  }
}

/**
 * Reads one text after another: `onEnd` says when it is done, `onStop` that something else was read
 * instead or that it failed. Exactly one of them is called, unless `stopReading` is. Call it directly in
 * a tap, or Safari stays silent.
 */
export function speak(reading: Reading, handlers: Handlers) {
  onInterrupted = null
  silence()
  const speech = toSpeech(reading)
  if (speech) return void speakNaturally(reading, speech, handlers)
  offerNaturalVoice(reading.place)
  speakOnDevice(reading, handlers)
}

/** Without pinyin, a single character is read as it is, not as another one that sounds alike. */
export function readAloud(reading: Reading) {
  interrupt()
  speak(reading, { onEnd: () => {}, onStop: () => {} })
}

/**
 * Creates the sounds that are probably needed next, in this order, so that nobody waits for them. Replaces
 * what was prepared before. Costs nothing where the device reads.
 */
export async function prepareReading(readings: Reading[]) {
  latest = readings
  // right after the start of the app, it is not yet known whether the natural voice is there
  await naturalVoiceChecked
  if (latest === readings)
    prepareNatural(readings.flatMap((reading) => toSpeech(reading) ?? []))
}
let latest: Reading[] = []

export function stopReading() {
  onInterrupted = null
  silence()
}
