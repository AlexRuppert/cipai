import { ROUND_LENGTH } from '@/lib/tones/training'
import { t, type Static } from 'elysia'

const word = t.Object({
  id: t.Integer(),
  charText: t.String(),
  pinyinText: t.String(),
  definitions: t.Array(t.String()),
  /** In the library of the user. */
  isOwn: t.Boolean(),
})

export const TonesDto = {
  input: {
    /** The words of a round. */
    alike: t.Object({
      ids: t.ArrayQuery(t.Integer(), { minItems: 1, maxItems: ROUND_LENGTH }),
    }),
  },
  output: {
    words: t.Array(word),
    /** What the words of a round sound like in other tones. */
    alike: t.Object({
      /** Those with the same syllables, the most frequent first. */
      words: t.Array(word),
      /** Pinyin of all entries with the same syllables. */
      written: t.Array(t.String()),
      /** A character with a single reading for each syllable and tone that has one. */
      chars: t.Array(t.Object({ char: t.String(), pinyin: t.String() })),
    }),
  },
} as const

export namespace TonesDto {
  export type Word = Static<typeof word>
  export type Alike = Static<typeof TonesDto.output.alike>
}
