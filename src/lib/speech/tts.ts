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

/** Without pinyin, a single character is read as it is, not as another one that sounds alike. */
export function readAloud(text: string, pinyin?: string | null, rate = 1) {
  if (!('speechSynthesis' in window)) {
    console.warn('Text-to-speech is not supported in this browser.')
    return
  }
  let voice = pickVoice(LANG)

  const synth = window.speechSynthesis

  if (text.length === 1 && pinyin) {
    text = singleCharPinyinToCharMap[pinyin] ?? text
  }
  const utterance = new SpeechSynthesisUtterance(text)

  if (voice) {
    utterance.voice = voice
  }

  utterance.rate = rate
  utterance.lang = LANG
  synth.cancel() // Cancel any ongoing speech
  synth.speak(utterance)
}

export function stopReading() {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel()
}
