// What is heard in a round: a word or a sentence after the other, each with time to think.
import type { WalkingDto } from '@/server/api/walking/walking.schema'
import { ENGLISH_VOICE } from '../speech/natural/voices'

export interface Part {
  signs: string
  voice: string
  /** The silence after it in seconds, which can depend on how long it took to say it. */
  pause: (seconds: number) => number
}
export type Item = Part[]

const TO_REMEMBER = 4
const BEFORE_SENTENCE = 0.8
const BEFORE_NEXT = 1.5
/** A long sentence needs more time to think about. */
const toUnderstand = (seconds: number) => 1.5 + seconds

/** The word, its meaning in English, and the example sentence if there is one. */
export function wordItem({ signs }: WalkingDto.Word, voice: string): Item {
  const { word, meaning, sentence } = signs
  return [
    { signs: word, voice, pause: () => TO_REMEMBER },
    {
      signs: meaning,
      voice: ENGLISH_VOICE,
      pause: () => (sentence ? BEFORE_SENTENCE : BEFORE_NEXT),
    },
    ...(sentence ? [{ signs: sentence, voice, pause: () => BEFORE_NEXT }] : []),
  ]
}

/** The sentence and its translation. Without one, the sentence again. */
export const sentenceItem = (
  { signs }: WalkingDto.Sentence,
  voice: string,
): Item => [
  { signs: signs.text, voice, pause: toUnderstand },
  signs.translation
    ? {
        signs: signs.translation,
        voice: ENGLISH_VOICE,
        pause: () => BEFORE_NEXT,
      }
    : { signs: signs.text, voice, pause: () => BEFORE_NEXT },
]
