import { CONTRAST_IDS } from '@/lib/listening/contrasts'
import { t, type Static } from 'elysia'
import { oneOf } from '../schema'
import { TonesDto } from '../tones/tones.schema'

const word = TonesDto.output.words.items

/** Two words that differ in one sound only. */
const pair = t.Object({
  contrast: oneOf(CONTRAST_IDS as [string, ...string[]]),
  words: t.Tuple([word, word]),
})

export const ListeningDto = {
  output: { pairs: t.Array(pair) },
} as const
export namespace ListeningDto {
  export type Pair = Static<typeof pair>
}
