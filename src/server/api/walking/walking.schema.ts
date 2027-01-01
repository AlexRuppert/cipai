import { MAX_ROUND, WORD_KINDS, WORD_REASONS } from '@/lib/walking/words'
import { t, type Static } from 'elysia'
import { oneOf } from '../schema'

const word = t.Object({
  id: t.Integer(),
  charText: t.String(),
  pinyinText: t.String(),
  meaning: t.String(),
  reason: oneOf(WORD_REASONS),
  /** What the natural voice reads. */
  signs: t.Object({
    word: t.String(),
    /** In English. */
    meaning: t.String(),
    sentence: t.Nullable(t.String()),
  }),
})

const sentence = t.Object({
  /** Where it starts in the text. */
  start: t.Integer(),
  text: t.String(),
  /** Null if AI did not explain it. */
  translation: t.Nullable(t.String()),
  signs: t.Object({
    text: t.String(),
    /** Null if there is none or the voice cannot say it. */
    translation: t.Nullable(t.String()),
  }),
})

const unprepared = t.Object({
  /** Of a saved text. */
  id: t.Integer(),
  /** All Chinese ones, and those without a translation. */
  sentences: t.Integer(),
  missing: t.Integer(),
})

export const WalkingDto = {
  input: {
    round: t.Object({
      kind: oneOf(WORD_KINDS),
      /** Of the round before, which come last. */
      last: t.Optional(t.Array(t.Integer(), { maxItems: MAX_ROUND })),
    }),
  },
  /** Enough for the longest round; a shorter one takes the first. */
  output: {
    round: t.Array(word),
    unprepared: t.Array(unprepared),
    text: t.Object({
      sentences: t.Array(sentence),
      /** Chinese sentences that the voice cannot read, such as those with Latin letters. */
      leftOut: t.Integer(),
    }),
  },
} as const
export namespace WalkingDto {
  export type Word = Static<typeof word>
  export type Sentence = Static<typeof sentence>
  export type Unprepared = Static<typeof unprepared>
  export type Text = Static<typeof WalkingDto.output.text>
  export type Query = Static<typeof WalkingDto.input.round>
}
