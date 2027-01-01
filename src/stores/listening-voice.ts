// Which voice the listening training has, apart from the rest of the app.
import { toaster } from '@/components/Toaster.svelte'
import {
  NATURAL_VOICES,
  nameOfVoice,
  type NaturalVoice,
} from '@/lib/speech/natural/voices'
import { openPlayer } from '@/lib/speech/natural/player'
import type { Reading } from '@/lib/speech/tts'
import {
  isNaturalIn,
  keptVoices,
  loadVoices,
  naturalVoice,
  setNatural,
} from './natural-voice'
import { updateVoiceSettings, voiceSettings } from './voice-settings'

export type NaturalChoice = NaturalVoice | 'mixed'
export type VoiceChoice = NaturalChoice | 'device'

export const nameOfChoice = (choice: VoiceChoice) =>
  choice === 'device'
    ? 'This device'
    : choice === 'mixed'
      ? 'Mixed'
      : nameOfVoice(choice)

/** What the user chose, also while the natural voice is not there. */
export const chosenNatural = (): NaturalChoice =>
  voiceSettings.value.listeningVoice ?? voiceSettings.value.naturalVoice

/** What is heard now. */
export const listeningVoice = (): VoiceChoice =>
  isNaturalIn('listening') ? chosenNatural() : 'device'

const neededFor = (choice: NaturalChoice) =>
  choice === 'mixed' ? NATURAL_VOICES : [choice]
const isHere = (choice: NaturalChoice) =>
  neededFor(choice).every((voice) => keptVoices.value.includes(voice))

/** `draw` is from 0 to 1 and belongs to a question, so that its mixed voice stays the same. */
export function toReading(
  word: { charText: string; pinyinText: string },
  draw: number,
  rate?: number,
): Reading {
  const { charText: text, pinyinText: pinyin } = word
  // a voice that is missing would fail without a connection
  const kept = neededFor(chosenNatural()).filter((voice) =>
    keptVoices.value.includes(voice),
  )
  return {
    text,
    // not as its pinyin: the device would read a single character as another one that sounds alike
    words: [{ text, pinyin }],
    place: 'listening',
    voice:
      kept[Math.floor(draw * kept.length)] ?? voiceSettings.value.naturalVoice,
    rate,
  }
}

/** For a voice that was chosen before the model was there. */
export async function loadListeningVoice() {
  const choice = listeningVoice()
  if (choice !== 'device' && !isHere(choice))
    await loadVoices(neededFor(choice))
}

/**
 * Calls `onReady` as soon as the chosen voice can read: at once if it is on the device, or Safari stays
 * silent. Call it directly in a tap. Without a connection, the choice before stays.
 */
export function chooseListeningVoice(
  choice: VoiceChoice,
  onReady: () => void = () => {},
) {
  if (choice === 'device') {
    setNatural('listening', false)
    return onReady()
  }
  const { listeningVoice: before, naturalIn } = voiceSettings.value
  updateVoiceSettings({ listeningVoice: choice })
  setNatural('listening', true)
  // without the model, only the choice is kept
  if (naturalVoice.value.files !== 'ready') return
  if (isHere(choice)) return onReady()
  openPlayer()
  void loadVoices(neededFor(choice)).then((isThere) => {
    if (chosenNatural() !== choice) return
    if (isThere) return onReady()
    updateVoiceSettings({ listeningVoice: before })
    setNatural('listening', naturalIn.listening)
    toaster.error({
      title: 'The voice could not be loaded',
      description: 'Check the connection and try again.',
    })
  })
}
