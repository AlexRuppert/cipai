import { singleCharPinyinToCharMap } from './tts-tonemap'

const preferredVoiceNameSubstrings = ['Microsoft 晓晓 Online', 'Tingting']
let voicesLoaded = false
let selectedVoice: SpeechSynthesisVoice | null = null
function pickVoice(lang: string): SpeechSynthesisVoice | null {
  if (voicesLoaded) {
    return selectedVoice
  }
  const voices = window.speechSynthesis.getVoices()
  const filteredVoices = voices.filter((voice) => voice.lang === lang)
  if (filteredVoices.length > 0) {
    voicesLoaded = true
  }
  let voice = filteredVoices[0] ?? null

  const findResult =
    preferredVoiceNameSubstrings
      .map(
        (preferredSubstring) =>
          filteredVoices.find((candidateVoice) =>
            candidateVoice.name.includes(preferredSubstring),
          ) ?? null,
      )
      .find((candidateVoice) => candidateVoice !== null) ?? null

  if (findResult) {
    voice = findResult
  }
  selectedVoice = voice
  return voice
}
const LANG = 'zh-CN'
setTimeout(() => {
  pickVoice(LANG)
}, 1000) // Delay to allow voices to load

/** Browsers may load their voices late, so a missing one is looked for twice. */
export async function hasChineseVoice(): Promise<boolean> {
  if (!('speechSynthesis' in window)) return false
  if (pickVoice(LANG)) return true
  await new Promise((resolve) => setTimeout(resolve, 1000))
  return pickVoice(LANG) !== null
}

/** Told when something else is read, or nothing any more. */
let onInterrupted: (() => void) | null = null

function interrupt() {
  const tell = onInterrupted
  onInterrupted = null
  tell?.()
}

function utter(text: string, rate: number) {
  const voice = pickVoice(LANG)
  const utterance = new SpeechSynthesisUtterance(text)
  if (voice) utterance.voice = voice
  utterance.rate = rate
  utterance.lang = LANG
  window.speechSynthesis.cancel() // Cancel any ongoing speech
  window.speechSynthesis.speak(utterance)
  return utterance
}

/** Without pinyin, a single character is read as it is, not as another one that sounds alike. */
export function readAloud(text: string, pinyin?: string | null, rate = 1) {
  if (!('speechSynthesis' in window)) {
    console.warn('Text-to-speech is not supported in this browser.')
    return
  }
  interrupt()
  if (text.length === 1 && pinyin) {
    text = singleCharPinyinToCharMap[pinyin] ?? text
  }
  utter(text, rate)
}

/** Kept, because browsers forget the end of an utterance that nothing refers to. */
let current: SpeechSynthesisUtterance | null = null

/**
 * Reads one text after another: `onEnd` says when it is done, `onStop` that something else was read
 * instead or that it failed. Exactly one of them is called, unless `stopReading` is.
 */
export function speak(
  text: string,
  rate: number,
  { onEnd, onStop }: { onEnd: () => void; onStop: () => void },
) {
  if (!('speechSynthesis' in window)) return onStop()
  onInterrupted = null
  const utterance = utter(text, rate)
  current = utterance
  onInterrupted = onStop
  // Safari also reports the end of what was cancelled
  const isCurrent = () => current === utterance && onInterrupted === onStop
  utterance.onend = () => {
    if (!isCurrent()) return
    onInterrupted = null
    onEnd()
  }
  utterance.onerror = () => {
    if (isCurrent()) interrupt()
  }
}

export function stopReading() {
  onInterrupted = null
  if ('speechSynthesis' in window) window.speechSynthesis.cancel()
}
